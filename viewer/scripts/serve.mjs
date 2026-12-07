#!/usr/bin/env node
// Serves a folder of pieces under the viewer's bar.
//
//   node serve.mjs [--host] [--password <password>] --port <port> <folder>
//
// It answers on the port given, on localhost and on the machine's Tailscale
// address, and with --host on every address. A port that is in use ends the
// start. The folder may not exist yet.
// Each folder in it is a piece. A piece, and each folder in it, opens on the
// first it has of index.mp4, index.html and index.md, and otherwise shows what
// it holds. Every file in a piece has a page of its own, which shows it as the
// browser can.
// With --password, every page asks for it once, and the browser that gives it
// stays logged in for 90 days. The cookie is signed with the password, so
// changing it logs everyone out.
// Built-in modules only, Node 22.2 or newer (for zlib.crc32).

import { execFileSync } from "node:child_process";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { pipeline, Readable } from "node:stream";
import zlib from "node:zlib";

if (typeof zlib.crc32 !== "function") {
  fail(`The viewer needs Node 22.2 or newer, this is Node ${process.versions.node}.`);
}

const USAGE = "Usage: node serve.mjs [--host] [--password <password>] --port <port> <folder>";

// --host opens the viewer to every device on the network.
let exposed = false;
let port;
let password;
const args = [];
for (let i = 2; i < process.argv.length; i++) {
  const arg = process.argv[i];
  if (arg === "--host") exposed = true;
  else if (arg === "--port") port = Number(process.argv[++i]);
  else if (arg === "--password") password = process.argv[++i] ?? "";
  // A mistyped option would otherwise be served as a folder, and a mistyped
  // --password without one.
  else if (arg.startsWith("-")) fail(USAGE);
  else args.push(arg);
}
// An empty folder, such as an unset variable in quotes, would serve the
// current directory, and an empty password would let anyone in.
if (args.length !== 1 || args[0] === "" || port === undefined) fail(USAGE);
if (!Number.isInteger(port) || port < 1 || port > 65535) fail("--port takes a port number from 1 to 65535.");
if (password === "") fail("--password takes a password that is not empty.");
const SESSION_SECONDS = 90 * 24 * 60 * 60;
// Browsers share cookies between the ports of a host, so each viewer has its
// own name for its cookie.
const COOKIE = `viewer-${port}`;

// The folder, which is served from the moment it exists.
const dir = path.resolve(args[0]);
const folder = path.basename(dir);
const SANDBOX = "allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads";
const TEXT = "text/plain; charset=utf-8";
// A folder opens on the first of these it has.
const INDEX = ["index.mp4", "index.html", "index.md"];
// A text file larger than this, or with more lines, is offered as a download
// instead.
const TEXT_LIMIT = 2 * 1024 * 1024;
const TEXT_LINES = 50_000;

// Common file types. Markdown and other text formats are served as plain text.
const TYPES = {
  html: "text/html; charset=utf-8",
  htm: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  json: "application/json; charset=utf-8",
  map: "application/json; charset=utf-8",
  webmanifest: "application/manifest+json; charset=utf-8",
  xml: "application/xml; charset=utf-8",
  txt: TEXT,
  md: TEXT,
  markdown: TEXT,
  csv: TEXT,
  tsv: TEXT,
  yaml: TEXT,
  yml: TEXT,
  toml: TEXT,
  log: TEXT,
  srt: TEXT,
  vtt: "text/vtt; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  ico: "image/x-icon",
  bmp: "image/bmp",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  otf: "font/otf",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  flac: "audio/flac",
  mp4: "video/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  pdf: "application/pdf",
  wasm: "application/wasm",
  zip: "application/zip",
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
};

// Lucide icons, under the ISC License:
//
// Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.
//
// Permission to use, copy, modify, and/or distribute this software for any
// purpose with or without fee is hereby granted, provided that the above
// copyright notice and this permission notice appear in all copies.
//
// THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
// WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
// MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
// ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
// WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
// ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
// OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
const ICONS = {
  check: '<path d="M20 6 9 17l-5-5" />',
  chevron: '<path d="m6 9 6 6 6-6" />',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" />',
  search: '<circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />',
  more: '<circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" />',
  house: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" />',
  text: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" />',
  code: '<path d="M10 12.5 8 15l2 2.5" /><path d="m14 12.5 2 2.5-2 2.5" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z" />',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />',
  film: '<rect width="18" height="18" x="3" y="3" rx="2" /><path d="M7 3v18" /><path d="M3 7.5h4" /><path d="M3 12h18" /><path d="M3 16.5h4" /><path d="M17 3v18" /><path d="M17 7.5h4" /><path d="M17 16.5h4" />',
  music: '<path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />',
  type: '<polyline points="4 7 4 4 20 4 20 7" /><line x1="9" x2="15" y1="20" y2="20" /><line x1="12" x2="12" y1="4" y2="20" />',
  globe: '<circle cx="12" cy="12" r="10" /><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" /><path d="M2 12h20" />',
};
// The icon for each kind of file, as kindOf names them.
const KIND_ICONS = { page: "globe", markdown: "text", text: "code", pdf: "text", image: "image", video: "film", audio: "music", font: "type", file: "file", folder: "folder" };

// The viewer's own version, which the pages it makes of markdown change with.
const VERSION = createHash("sha256").update(fs.readFileSync(import.meta.filename)).digest("base64url").slice(0, 8);
// Renders markdown in the page that a .md file comes back as.
const MARKED = { src: "https://cdn.jsdelivr.net/npm/marked@18.4.0/lib/marked.umd.js", integrity: "sha384-q0Ed2cIgG59L08dbSZaVh5GSCi24H034ZHkNOQP6BLSNbmwkJR1wgtdzhmCWOcQy" };

// Runs before the page paints, so the saved choices apply without a flash.
const HEAD_SCRIPT = `try {
  const theme = localStorage.getItem("viewer-theme");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
  if (localStorage.getItem("viewer-view") === "list") document.documentElement.dataset.view = "list";
} catch {}`;

const PAGE_SCRIPT = `// A click into the page in the frame closes the open menu.
addEventListener("blur", () => {
  for (const menu of document.querySelectorAll(".menu:popover-open")) menu.hidePopover();
});

// The frame shares this page's origin, so its clicks are seen here: a link
// that leaves the piece opens in a new tab instead of inside the frame.
// A frame gone to another site can't be watched, and a link that is not a web
// address, such as mailto:, or that downloads, is left as it is. Until the
// frame has loaded, a link opens inside it.
const page = document.querySelector("iframe.page");
const watch = () => {
  try {
    const inner = page.contentWindow;
    inner.addEventListener("click", (event) => {
      const link = event.target.closest?.("a[href]");
      if (!link || link.hasAttribute("target") || link.hasAttribute("download")) return;
      let url;
      try {
        url = new URL(link.getAttribute("href"), inner.document.baseURI);
      } catch {
        return;
      }
      if (!/^https?:$/.test(url.protocol)) return;
      const base = inner.location.pathname.split("/", 3).join("/") + "/";
      if (url.host !== inner.location.host || url.protocol !== inner.location.protocol || !url.pathname.startsWith(base)) {
        link.setAttribute("target", "_blank");
      }
    }, true);
  } catch {}
};
page?.addEventListener("load", watch);
// It may have loaded before this script ran.
if (page?.contentDocument?.readyState === "complete" && page.contentWindow.location.href !== "about:blank") watch();

// Choices in the ⋯ menu: the theme, and grid or list where a folder's
// contents show. Each is saved in this browser; the defaults are saved as
// nothing.
const root = document.documentElement;
const choices = document.querySelectorAll("button[name][value]");
const defaults = { theme: "auto", view: "grid" };
const check = () => {
  for (const choice of choices) {
    const current = root.dataset[choice.name] || defaults[choice.name];
    choice.setAttribute("aria-checked", String(choice.value === current));
  }
};
check();
for (const choice of choices) {
  choice.addEventListener("click", () => {
    const { name, value } = choice;
    const fallback = value === defaults[name];
    if (fallback) delete root.dataset[name];
    else root.dataset[name] = value;
    try {
      if (fallback) localStorage.removeItem("viewer-" + name);
      else localStorage.setItem("viewer-" + name, value);
    } catch {}
    check();
  });
}

// Menus open 6px below the bar, lined up with the button that opened them,
// with the focus on the item that is checked, else the first. The arrow keys
// move through them.
for (const menu of document.querySelectorAll(".menu")) {
  const opener = document.querySelector('[popovertarget="' + menu.id + '"]');
  menu.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "open") return;
    const box = opener.getBoundingClientRect();
    const right = box.left + box.width / 2 > innerWidth / 2;
    menu.style.top = document.querySelector(".bar").getBoundingClientRect().bottom + 6 + "px";
    menu.style.left = right ? "auto" : Math.max(8, box.left) + "px";
    menu.style.right = right ? Math.max(8, innerWidth - box.right) + "px" : "auto";
  });
  const items = () => [...menu.querySelectorAll("a, button")];
  menu.addEventListener("toggle", (event) => {
    if (event.newState === "open") (menu.querySelector('[aria-current], [aria-checked="true"]') || items()[0])?.focus();
  });
  menu.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const all = items();
    const at = all.indexOf(document.activeElement);
    all[(at + (event.key === "ArrowDown" ? 1 : -1) + all.length) % all.length].focus();
  });
}

// Each page in a tile draws at 1280 by 800 and scales down to the tile.
const fit = new ResizeObserver((entries) => {
  for (const entry of entries) entry.target.style.setProperty("--scale", entry.contentRect.width / 1280);
});
for (const frame of document.querySelectorAll(".frame")) fit.observe(frame);

// Search on the homepage narrows the pieces by name as you type. / or Ctrl K
// goes to it, Enter opens the first match, and Escape clears it.
const find = document.querySelector(".find input");
if (find) {
  const entries = [...document.querySelectorAll(".entry")];
  const none = document.querySelector(".no-match");
  const apply = () => {
    const query = find.value.trim().toLowerCase();
    for (const entry of entries) entry.hidden = !entry.dataset.name.toLowerCase().includes(query);
    if (!none) return;
    none.hidden = entries.some((entry) => !entry.hidden);
    none.querySelector("q").textContent = find.value.trim();
  };
  find.addEventListener("input", apply);
  find.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      find.value = "";
      apply();
    }
    const first = entries.find((entry) => !entry.hidden);
    if (event.key === "Enter" && first) location.href = first.querySelector("a").href;
  });
  none?.querySelector("button").addEventListener("click", () => {
    find.value = "";
    apply();
    find.focus();
  });
  addEventListener("keydown", (event) => {
    if (event.target.closest("input, textarea, select, [contenteditable]")) return;
    if (event.key === "/" || (event.key === "k" && (event.ctrlKey || event.metaKey))) {
      event.preventDefault();
      find.focus();
    }
  });
  // A step back to the homepage keeps what was searched.
  addEventListener("pageshow", apply);
}

// The password form says what is missing before it is sent, and is sent once.
const form = document.querySelector(".login form");
form?.addEventListener("submit", (event) => {
  const input = form.querySelector("input[type=password]");
  const button = form.querySelector("button");
  const error = form.querySelector(".err");
  if (button.getAttribute("aria-busy") === "true") return event.preventDefault();
  if (!input.value) {
    event.preventDefault();
    error.textContent = "Type the password to log in.";
    input.setAttribute("aria-invalid", "true");
    return input.focus();
  }
  button.textContent = "Checking";
  button.setAttribute("aria-busy", "true");
});
form?.querySelector("input[type=password]").addEventListener("input", (event) => {
  form.querySelector(".err").textContent = "";
  event.target.removeAttribute("aria-invalid");
});`;

// Chromium prerenders the page behind a link in the pieces menu or a tile
// while it is hovered. Other browsers ignore this.
const SPECULATION = JSON.stringify({
  prerender: [{ where: { selector_matches: "#pieces a:not([aria-current]), a.placard" }, eagerness: "moderate" }],
});

const PALETTE = `--bg: light-dark(#ffffff, #141414); --sunk: light-dark(#f5f5f3, #0e0e0e); --raise: light-dark(#ffffff, #1e1e1e);
  --text: light-dark(#151515, #ededed); --muted: light-dark(#616166, #a2a2a7); --line: light-dark(#d6d6d0, #363636);
  --strong-line: light-dark(#b2b2ab, #555555); --hover: light-dark(rgb(0 0 0 / .05), rgb(255 255 255 / .07));
  --press: light-dark(rgb(0 0 0 / .09), rgb(255 255 255 / .11)); --accent: light-dark(#2563eb, #6ea2ff);
  --danger: light-dark(#b91c1c, #f87171);`;

const CSS = `:root { color-scheme: light dark; ${PALETTE}
  --shadow: light-dark(0 12px 32px rgb(0 0 0 / .12), 0 12px 32px rgb(0 0 0 / .55)); }
:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"] { color-scheme: dark; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
html, body { margin: 0; height: 100%; }
body { display: flex; flex-direction: column; overflow: hidden; background: var(--bg); color: var(--text);
  font: 13px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
svg { flex: none; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
button, input { font: inherit; color: inherit; }
a { color: inherit; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }

.bar { flex: none; display: flex; align-items: center; gap: 12px; height: 40px; padding: 0 8px; background: var(--bg); border-bottom: 1px solid var(--line); }
.crumbs { display: flex; flex: 1; align-items: center; gap: 2px; min-width: 0; }
.crumbs .sep { flex: none; padding: 0 1px; color: var(--strong-line); user-select: none; }
.end { display: flex; flex: none; align-items: center; gap: 2px; }
.btn, .crumb { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 28px; height: 28px;
  padding: 0 8px; border-radius: 6px; color: var(--muted); cursor: pointer; white-space: nowrap; }
.btn:hover, .crumb:hover, :is(.btn, .crumb)[aria-expanded="true"] { background: var(--hover); color: var(--text); }
.btn:active, .crumb:active { background: var(--press); }
.btn:focus-visible, .crumb:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.btn.icon { padding: 0; }
.crumb { min-width: 0; }
.crumb span { overflow: hidden; text-overflow: ellipsis; }
.crumb[aria-current="page"] { color: var(--text); font-weight: 500; }
span.crumb { cursor: default; }
span.crumb:hover { background: none; }
.crumb.title { padding: 0 6px 0 8px; color: var(--text); font-weight: 500; }
.crumb.title svg { color: var(--muted); }
.crumb.title[aria-expanded="true"] svg { transform: rotate(180deg); }
.here { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 28px; height: 28px; color: var(--muted); }
.place { overflow: hidden; padding: 0 8px; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.find { position: relative; display: flex; align-items: center; }
.find svg { position: absolute; left: 9px; color: var(--muted); pointer-events: none; }
.find input { width: min(240px, 40vw); height: 28px; margin: 0; padding: 0 9px 0 30px; border: 1px solid var(--strong-line); border-radius: 6px;
  background: var(--bg); outline: none; }
.find input:hover { border-color: var(--muted); }
.find input:focus-visible { border-color: var(--accent); outline: 1px solid var(--accent); outline-offset: 0; }
.find input::placeholder { color: var(--muted); opacity: 1; }

.menu { position: fixed; inset: auto; margin: 0; padding: 5px; min-width: 190px; max-height: min(520px, calc(100vh - 60px)); overflow: auto;
  border: 1px solid var(--line); border-radius: 9px; background: var(--raise); color: var(--text); box-shadow: var(--shadow); }
#pieces { max-width: min(360px, calc(100vw - 16px)); }
.menu p { margin: 5px 8px 3px; font-size: 12px; color: var(--muted); }
.menu hr { margin: 5px -5px; border: 0; border-top: 1px solid var(--line); }
.menu a, .menu button { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 8px; width: 100%; height: 28px; padding: 0 8px;
  border-radius: 5px; cursor: pointer; }
.menu a:hover, .menu button:hover, .menu a:focus-visible, .menu button:focus-visible { background: var(--hover); outline: none; }
.menu a:active, .menu button:active { background: var(--press); }
.menu span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.menu svg { visibility: hidden; }
.menu [aria-current] svg, .menu [aria-checked="true"] svg { visibility: visible; }

main { flex: 1; min-height: 0; }
.stage { position: relative; display: flex; }
.stage > iframe { flex: 1; width: 100%; height: 100%; border: 0; background: #fff; }
.stage.dark { background: #000; color-scheme: dark; }
.stage video { width: 100%; height: 100%; min-width: 0; object-fit: contain; background: #000; }
.stage.pic { align-items: center; justify-content: center; padding: 24px; background-color: var(--sunk);
  background-image: conic-gradient(var(--hover) 25%, transparent 0 50%, var(--hover) 0 75%, transparent 0); background-size: 20px 20px; }
.stage.pic img { max-width: 100%; max-height: 100%; object-fit: contain; }
.scroll { flex: 1; overflow: auto; }
.code { margin: 0; padding: 18px 0 80px; font: 13px/1.6 ui-monospace, "SF Mono", Menlo, monospace; counter-reset: line; tab-size: 2; }
.code span { display: block; padding: 0 24px 0 0; white-space: pre; }
.code span::before { content: counter(line); counter-increment: line; display: inline-block; width: 60px; padding-right: 20px; text-align: right;
  color: var(--muted); user-select: none; }
.sample { display: flex; flex-direction: column; gap: 12px; padding: 52px 44px; font-family: sample, system-ui; overflow-wrap: anywhere; }
.sample .meta { color: var(--muted); font: 13px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
.sample .xl { font-size: 104px; line-height: 1; }
.sample .l { font-size: 38px; line-height: 1.15; }
.sample .m { max-width: 60ch; font-size: 18px; }
.centre { display: flex; flex-direction: column; align-items: center; gap: 12px; max-width: 460px; margin: auto; padding: 24px; text-align: center; }
.centre > svg { margin-bottom: 4px; color: var(--muted); }
.centre h1 { margin: 0; font-size: 18px; font-weight: 600; overflow-wrap: anywhere; }
.centre p { margin: 0; color: var(--muted); font-size: 14px; }
.centre audio { width: min(440px, 80vw); margin-top: 6px; }
.primary { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 34px; margin-top: 6px;
  padding: 0 15px; border-radius: 7px; background: var(--text); color: var(--bg); font-weight: 600; cursor: pointer; }
.primary:hover { opacity: .86; }
.primary:active { opacity: .72; }
.primary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.primary[aria-busy="true"] { opacity: .6; cursor: progress; }

.sheet { overflow: auto; padding: 20px 20px 64px; }
.entries { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr)); gap: 22px 16px; max-width: 1440px; margin: 0 auto;
  padding: 0; list-style: none; }
.entry { position: relative; min-width: 0; }
.frame { position: relative; aspect-ratio: 16 / 10; overflow: hidden; border: 1px solid var(--line); background: var(--sunk); }
.frame.dark { background: #000; }
.entry:hover .frame { border-color: var(--strong-line); }
.entry:has(a:focus-visible) .frame { outline: 2px solid var(--accent); outline-offset: 2px; }
.frame iframe { position: absolute; top: 0; left: 0; width: 1280px; height: 800px; border: 0; transform-origin: 0 0; scale: var(--scale, .2);
  pointer-events: none; background: #fff; }
.frame video, .frame img { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.frame video { object-fit: contain; background: #000; }
.frame img { object-fit: cover; }
.frame .glyph { position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); }
.frame .excerpt { position: absolute; inset: 0; margin: 0; padding: 14px 16px; overflow: hidden; color: var(--muted); font: 11px/1.5 system-ui, sans-serif;
  white-space: pre-wrap; mask-image: linear-gradient(#000 55%, transparent); }
.placard { display: flex; align-items: baseline; gap: 10px; margin-top: 8px; text-decoration: none; }
.placard:focus-visible { outline: none; }
.placard::after { content: ""; position: absolute; inset: 0; }
.placard svg, .placard .when { display: none; }
.placard .name { flex: 1; min-width: 0; overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.placard .meta, .placard .when { flex: none; color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; }
:root[data-view="list"] .entries { display: block; max-width: 1040px; }
:root[data-view="list"] .entry + .entry { border-top: 1px solid var(--line); }
:root[data-view="list"] .entry:has(.placard:hover) + .entry, :root[data-view="list"] .entry:has(+ .entry .placard:hover) { border-color: transparent; }
:root[data-view="list"] .frame { display: none; }
:root[data-view="list"] .placard { display: grid; grid-template-columns: 18px minmax(0, 1fr) 100px 110px; align-items: center; gap: 12px; min-height: 40px;
  margin: 0; padding: 0 10px; border-radius: 6px; }
:root[data-view="list"] .placard:hover { background: var(--hover); }
:root[data-view="list"] .placard:active { background: var(--press); }
:root[data-view="list"] .placard:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
:root[data-view="list"] .placard svg, :root[data-view="list"] .placard .when { display: block; }
:root[data-view="list"] .placard svg { color: var(--muted); }
:root[data-view="list"] .placard .name { font-weight: 400; }
:root[data-view="list"] .placard .meta, :root[data-view="list"] .placard .when { text-align: right; }
.empty { max-width: 1440px; margin: 0 auto; padding: 12px 0; color: var(--muted); font-size: 14px; }
:root[data-view="list"] .empty { max-width: 1040px; }
.empty b { display: block; margin-bottom: 4px; color: var(--text); font-size: 15px; font-weight: 600; overflow-wrap: anywhere; }
.empty .btn { margin-top: 12px; border: 1px solid var(--strong-line); color: var(--text); padding: 0 12px; }

.login { display: grid; place-items: center; padding: 24px; background: var(--sunk); }
.login form { display: flex; flex-direction: column; gap: 8px; width: min(320px, 100%); }
.login h1 { margin: 0 0 14px; font-size: 21px; font-weight: 600; letter-spacing: -.01em; overflow-wrap: anywhere; }
.login label { color: var(--muted); }
.login input { height: 38px; margin: 0; padding: 0 11px; border: 1px solid var(--strong-line); border-radius: 7px; background: var(--bg); font-size: 14px;
  outline: none; }
.login input:focus-visible { border-color: var(--accent); outline: 1px solid var(--accent); outline-offset: 0; }
.login input[aria-invalid="true"] { border-color: var(--danger); }
.login .err { min-height: 19px; margin: 0; color: var(--danger); }
.login .primary { height: 38px; margin-top: 2px; }

@media (max-width: 720px) {
  .btn.label { padding: 0; }
  .btn.label span { display: none; }
  .sheet { padding: 14px 10px 64px; }
  :root[data-view="list"] .placard { grid-template-columns: 18px minmax(0, 1fr) auto; }
  :root[data-view="list"] .placard .meta { display: none; }
}
`;

// The viewer is reachable from this machine and, when it is on a tailnet,
// from the user's other devices on it. Each address gets its own server,
// because a server listens on one. With --host there is one server on every
// interface, which is what listening without a host means.
const tailnet = tailscale();
const hosts = exposed ? [undefined] : ["127.0.0.1", ...(tailnet?.ips ?? [])];
const servers = hosts.map(() =>
  http.createServer({ noDelay: true }, (req, res) => {
    try {
      route(req, res);
    } catch (error) {
      console.error(error);
      if (res.headersSent) res.destroy();
      else send(req, res, 500, { "Content-Type": TEXT }, "Something went wrong.");
    }
  }),
);

start();

// Startup ------------------------------------------------------------------

// A port in use is usually a viewer that another session started, which
// already serves.
async function start() {
  try {
    await listen();
  } catch (error) {
    if (error.code === "EADDRINUSE") fail(`Port ${port} is in use, probably by a viewer that is already running.`);
    fail(`Can't listen on port ${port}: ${error.message}`);
  }
  console.log(`Serving ${shown(dir)} at:\n${links()}`);
}

// Listens on every host, or on none: a port that is taken on one of them is
// given up on the others too.
async function listen() {
  try {
    for (const [i, host] of hosts.entries()) await listenOn(servers[i], host);
  } catch (error) {
    for (const server of servers) if (server.listening) await new Promise((done) => server.close(done));
    throw error;
  }
}

function listenOn(server, host) {
  return new Promise((resolve, reject) => {
    const onError = (error) => {
      server.off("listening", onListening);
      reject(error);
    };
    const onListening = () => {
      server.off("error", onError);
      resolve();
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port, host);
  });
}

// In the order to give them in: the tailnet link, which also opens on the
// user's other devices, then localhost.
function links() {
  const network = Object.values(os.networkInterfaces())
    .flat()
    .filter((address) => address.family === "IPv4" && !address.internal && !tailnet?.ips.includes(address.address))
    .map((address) => address.address);
  const hosts = [...(tailnet ? [tailnet.name] : []), "localhost", ...(exposed ? network : [])];
  return hosts.map((host) => `- http://${host}:${port}/`).join("\n");
}

// This machine's addresses on its tailnet, as Tailscale itself reports them,
// with its name there; null when it is on none.
function tailscale() {
  // The macOS app keeps its command inside the app, off the PATH.
  for (const command of ["tailscale", "/Applications/Tailscale.app/Contents/MacOS/Tailscale"]) {
    try {
      const status = execFileSync(command, ["status", "--json"], { encoding: "utf8", timeout: 2000, stdio: ["ignore", "pipe", "ignore"] });
      const self = JSON.parse(status).Self;
      const local = Object.values(os.networkInterfaces()).flat().map((address) => address.address);
      const ips = self.TailscaleIPs.filter((ip) => local.includes(ip));
      if (!ips.length) return null;
      // Without a name, the IPv4 address: it needs no brackets in a link.
      return { ips, name: (self.DNSName ?? "").replace(/\.$/, "") || ips.find((ip) => !ip.includes(":")) || `[${ips[0]}]` };
    } catch {}
  }
  return null;
}

// Routes -------------------------------------------------------------------

// /                  the homepage: the folder's pieces, newest first
// /{piece}           the piece under the bar
// /{piece}/{path}    a folder or file of the piece under the bar
// /{piece}/_/{path}  the piece's files as they are
// /{piece}.zip       the piece as a zip
// /login             with --password, the form that asks for it
// With --password, every route but /login needs the cookie it sets. The
// frame shares the viewer's origin, so its own requests carry it too.
function route(req, res) {
  const target = req.url.split("?", 1)[0];
  if (password && target === "/login") {
    if (req.method === "POST") return login(req, res);
    if (req.method === "GET" || req.method === "HEAD") return loginPage(req, res, "/");
    return send(req, res, 405, { "Content-Type": TEXT, Allow: "GET, HEAD, POST" }, "Method not allowed.");
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    return send(req, res, 405, { "Content-Type": TEXT, Allow: "GET, HEAD" }, "Method not allowed.");
  }
  if (password && !verify(cookie(req))) return loginPage(req, res, req.url, 401);
  if (!target.startsWith("/")) return notFound(req, res);
  // The files route is told apart before decoding, so a folder named _ at
  // the top of a piece, whose page links write it as %5F, keeps its page.
  const raw = target.slice(1).split("/");
  let segments;
  try {
    segments = raw.map(decodeURIComponent);
  } catch {
    return notFound(req, res);
  }
  const [first, , ...rest] = segments;

  if (segments.length === 1 && first === "") return home(req, res);
  const piece = locate(first);
  if (segments.length === 1) {
    if (piece) return show(req, res, piece, []);
    const zipped = first.endsWith(".zip") && locate(first.slice(0, -4));
    if (zipped) return download(req, res, zipped);
    return notFound(req, res);
  }
  if (!piece) return notFound(req, res);
  if (raw[1] === "_") return file(req, res, piece, rest);
  // A page has no trailing slash, as the files in a frame are under /_/.
  if (segments.at(-1) === "") return redirect(req, res, target.replace(/\/+$/, ""));
  show(req, res, piece, segments.slice(1));
}

function home(req, res) {
  const all = pieces();
  const entries = all.map((piece) => entry(piece, { name: piece.name, children: contents(piece), mtime: piece.mtime }, pageUrl(piece.name, [])));
  const main = all.length
    ? `<ul class="entries">${entries.join("")}</ul><div class="empty no-match" hidden><b>No piece matches <q></q></b>Pieces are found by their folder's name.<br><button class="btn" type="button">Show all pieces</button></div>`
    : `<div class="empty"><b>Nothing in ${escapeHtml(shown(dir))} yet</b>Each folder put there shows up here.</div>`;
  sendPage(req, res, {
    title: folder,
    bar: `<div class="crumbs" title="${escapeHtml(shown(dir))}"><span class="here">${icon("folder")}</span><span class="place">${escapeHtml(folder)}</span></div><div class="end"><label class="find">${icon("search", 15)}<input type="search" placeholder="Search" aria-label="Search pieces" autocomplete="off" spellcheck="false"></label>${moreButton()}</div>`,
    menus: moreMenu(true),
    main: `<main class="sheet">${main}</main>`,
  });
}

// A piece, or a folder or file in it at segments. A folder shows its index,
// or else what it holds.
function show(req, res, piece, segments) {
  const { name } = piece;
  const target = resolve(piece, segments);
  const list = pieces()
    .map(({ name: other }) => `<a href="${pageUrl(other, [])}"${other === name ? ' aria-current="page"' : ""}><span>${escapeHtml(other)}</span>${icon("check", 14)}</a>`)
    .join("");
  // Below the piece, the path runs down to the folder or file shown. An index
  // file is never named.
  const crumbs = [
    `<button class="crumb title" type="button" popovertarget="pieces" aria-haspopup="menu" title="Pieces in ${escapeHtml(folder)}"><span>${escapeHtml(name)}</span>${icon("chevron", 14)}</button>`,
    ...segments.map((segment, i) =>
      i === segments.length - 1
        ? `<span class="crumb" aria-current="page"><span>${escapeHtml(segment)}</span></span>`
        : `<a class="crumb" href="${pageUrl(name, segments.slice(0, i + 1))}"><span>${escapeHtml(segment)}</span></a>`,
    ),
  ].join('<span class="sep">/</span>');
  let main;
  let listing = false;
  let status = 200;
  if (!target || !(target.stat.isDirectory() || target.stat.isFile())) {
    status = 404;
    main = `<main class="stage"><div class="centre"><h1>${escapeHtml(segments.at(-1) ?? name)} isn't in ${escapeHtml(folder)}</h1><p>It may have been moved or deleted.</p><a class="primary" href="${pageUrl(name, [])}">Open ${escapeHtml(name)}</a></div></main>`;
  } else if (target.stat.isFile()) {
    main = stage(piece, segments, target);
  } else {
    const index = indexOf(piece, segments);
    if (index) main = stage(piece, [...segments, index.name], index);
    else {
      listing = true;
      const nodes = walk(target.real, piece.base, segments.map((segment) => segment + "/").join(""));
      main = nodes.length
        ? `<main class="sheet"><ul class="entries">${nodes.map((node) => entry(piece, node, pageUrl(name, [...segments, node.name]))).join("")}</ul></main>`
        : `<main class="stage"><div class="centre"><h1>Nothing in ${escapeHtml(segments.at(-1) ?? name)} yet</h1><p>Files put in this folder show up here.</p></div></main>`;
    }
  }
  sendPage(req, res, {
    title: [name, ...segments].join("/"),
    status,
    bar: `<div class="crumbs"><a class="btn icon" href="/" aria-label="All pieces in ${escapeHtml(folder)}" title="${escapeHtml(shown(dir))}">${icon("house")}</a>${crumbs}</div><div class="end"><a class="btn label" href="${pageUrl(name, [])}.zip" download title="Download ${escapeHtml(name)} as a zip">${icon("download")}<span>Download</span></a>${moreButton()}</div>`,
    menus: `<div id="pieces" class="menu" popover role="menu" aria-label="Pieces">${list}</div>${moreMenu(listing)}`,
    main,
  });
}

// A file of the piece, as large as the page allows, shown as the browser can.
function stage(piece, segments, { real, stat }) {
  const url = fileUrl(piece.name, segments);
  const fileName = escapeHtml(segments.at(-1));
  switch (kindOf(real)) {
    case "page":
      return `<main class="stage"><iframe class="page" src="${url}" title="${fileName}" sandbox="${SANDBOX}" allow="fullscreen; clipboard-write; autoplay"></iframe></main>`;
    case "markdown":
      if (stat.size <= TEXT_LIMIT) return `<main class="stage"><iframe class="page" src="${url}" title="${fileName}"></iframe></main>`;
      break;
    case "pdf":
      return `<main class="stage"><iframe src="${url}" title="${fileName}"></iframe></main>`;
    case "video":
      return `<main class="stage dark"><video src="${url}" controls playsinline preload="metadata"></video></main>`;
    case "image":
      return `<main class="stage pic"><img src="${url}" alt="${fileName}"></main>`;
    case "audio":
      return `<main class="stage"><div class="centre">${icon("music", 40)}<h1>${fileName}</h1><p>${formatSize(stat.size)}</p><audio src="${url}" controls preload="metadata"></audio></div></main>`;
    case "font":
      return `<main class="stage"><style>@font-face { font-family: sample; src: url("${url}"); }</style><div class="scroll"><div class="sample"><span class="meta">${fileName}, ${formatSize(stat.size)}</span><span class="xl">Aa Gg 0123</span><span class="l">The quick brown fox jumps over the lazy dog</span><span class="m">ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 ?!&amp;@ äöü éè ß</span></div></div></main>`;
    case "text":
      if (stat.size <= TEXT_LIMIT) {
        let text;
        try {
          text = fs.readFileSync(real, "utf8");
        } catch {
          // Not readable: offered as a download, which says so.
          break;
        }
        const lines = text.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");
        if (lines.length > TEXT_LINES) break;
        return `<main class="stage"><div class="scroll"><pre class="code">${lines.map((line) => `<span>${escapeHtml(line) || " "}</span>`).join("")}</pre></div></main>`;
      }
  }
  return `<main class="stage"><div class="centre">${icon("file", 40)}<h1>${fileName}</h1><p>${formatSize(stat.size)}. The browser can't show this file here.</p><a class="primary" href="${url}" download>${icon("download")}Download ${fileName}</a></div></main>`;
}

// One folder or file in a grid or list: a tile of what it opens on, with its
// name, its number of files or its size, and when it last changed.
function entry(piece, node, href) {
  const shown = node.children ? indexNode(node) : node;
  const kind = node.children ? (shown ? kindOf(shown.name) : "folder") : kindOf(node.name);
  const files = node.children ? flatten(node.children) : [];
  const meta = node.children ? count(files.length, "file") : formatSize(node.size);
  // A loop, as a folder can hold more files than a call takes arguments.
  let changed = node.children ? (node.mtime ?? 0) : node.mtime.getTime();
  for (const file of files) changed = Math.max(changed, file.mtime.getTime());
  const dark = kindOf(shown?.name ?? "") === "video" ? " dark" : "";
  return `<li class="entry" data-name="${escapeHtml(node.name)}"><div class="frame${dark}">${preview(piece, node)}</div><a class="placard" href="${href}">${icon(KIND_ICONS[kind])}<span class="name">${escapeHtml(node.name)}</span><span class="meta">${meta}</span><span class="when">${ago(changed)}</span></a></li>`;
}

// A folder or file, small: a folder by its index, else its first picture,
// and a file by its kind. A page in a tile runs its scripts, as on its own
// page, but is given no dialogs, popups or downloads.
function preview(piece, node) {
  if (node.children) {
    const index = indexNode(node);
    if (index) return preview(piece, index);
    const picture = flatten(node.children).find((file) => kindOf(file.name) === "image");
    if (picture) return `<img src="${fileUrl(piece.name, picture.path.split("/"))}" loading="lazy" alt="">`;
    return `<span class="glyph">${icon("folder", 28)}</span>`;
  }
  const url = fileUrl(piece.name, node.path.split("/"));
  switch (kindOf(node.name)) {
    case "page":
      return `<iframe src="${url}" sandbox="allow-same-origin allow-scripts" loading="lazy" tabindex="-1" aria-hidden="true"></iframe>`;
    case "video":
      return `<video src="${url}#t=0.1" muted playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video>`;
    case "image":
      return `<img src="${url}" loading="lazy" alt="">`;
    case "markdown":
    case "text":
      return `<pre class="excerpt">${escapeHtml(excerpt(node.full))}</pre>`;
  }
  return `<span class="glyph">${icon(KIND_ICONS[kindOf(node.name)], 28)}</span>`;
}

// The start of a text file, for its tile.
function excerpt(file) {
  try {
    const handle = fs.openSync(file, "r");
    try {
      const buffer = Buffer.alloc(900);
      return buffer.toString("utf8", 0, fs.readSync(handle, buffer, 0, buffer.length, 0)).replace(/\uFFFD$/, "");
    } finally {
      fs.closeSync(handle);
    }
  } catch {
    return "";
  }
}

// What a folder of the piece opens on: the first file it has of INDEX, as
// resolve gives it with its name, or null for what it holds.
function indexOf(piece, segments) {
  for (const name of INDEX) {
    const file = resolve(piece, [...segments, name]);
    if (file?.stat.isFile()) return { ...file, name };
  }
  return null;
}

// The same, for a folder that walk gave.
function indexNode(node) {
  return INDEX.map((name) => node.children.find((child) => !child.children && child.name === name)).find(Boolean) ?? null;
}

// Serves a file of the piece as it is, sandboxed like the frame, except
// markdown that a browser opens as a page, which comes back as a page that
// renders it, and a PDF, which a browser shows only outside a sandbox. A
// folder serves its index.html.
function file(req, res, piece, segments) {
  const isFolder = segments.at(-1) === "";
  if (isFolder) segments = segments.slice(0, -1);
  const target = resolve(piece, segments);
  if (!target) return notFound(req, res);
  if (target.stat.isDirectory()) {
    if (!isFolder) return redirect(req, res, `${req.url.split("?", 1)[0]}/`);
    const index = resolve(piece, [...segments, "index.html"]);
    return index?.stat.isFile() ? serveFile(req, res, index) : notFound(req, res);
  }
  if (isFolder || !target.stat.isFile()) return notFound(req, res);
  serveFile(req, res, target);
}

function serveFile(req, res, { real, stat }) {
  // A browser opening a page asks for HTML, and a fetch asks for anything, so
  // a piece that fetches its own markdown still gets it raw.
  const markdown = kindOf(real) === "markdown";
  const rendered = markdown && stat.size <= TEXT_LIMIT && /\btext\/html\b/i.test(req.headers.accept ?? "");
  const headers = {
    "Content-Type": rendered ? TYPES.html : typeOf(real),
    "Cache-Control": "private, no-cache",
    "X-Content-Type-Options": "nosniff",
    ETag: `"${stat.size}-${Math.trunc(stat.mtimeMs)}${rendered ? `-page-${VERSION}` : ""}"`,
  };
  headers["Content-Security-Policy"] = kindOf(real) === "pdf" ? "frame-ancestors 'self'" : `sandbox ${SANDBOX}; frame-ancestors 'self'`;
  if (markdown) headers.Vary = "Accept";
  if (req.headers["if-none-match"] === headers.ETag) {
    res.writeHead(304, headers);
    return res.end();
  }
  if (rendered) {
    let text;
    try {
      text = fs.readFileSync(real, "utf8");
    } catch {
      return notFound(req, res);
    }
    return send(req, res, 200, headers, markdownPage(text));
  }
  stream(req, res, real, stat.size, headers);
}

// Markdown as a page, in the viewer's colours and its theme, which it follows
// when the theme changes. Raw HTML in it renders too, as it would in a page.
function markdownPage(text) {
  const source = JSON.stringify(text).replace(/</g, "\\u003c");
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<script>const theme = () => { try { const value = localStorage.getItem("viewer-theme"); document.documentElement.style.colorScheme = value === "light" || value === "dark" ? value : ""; } catch {} };
theme(); addEventListener("storage", theme);</script>
<style>:root { color-scheme: light dark; ${PALETTE} }
body { margin: 0; background: var(--bg); color: var(--text); font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
main { max-width: 72ch; margin: 0 auto; padding: 44px 28px 96px; }
h1 { margin: 0 0 18px; font-size: 28px; line-height: 1.2; letter-spacing: -.01em; } h2 { margin: 36px 0 10px; font-size: 20px; line-height: 1.25; }
h3 { margin: 26px 0 8px; font-size: 16.5px; line-height: 1.3; } a { color: var(--accent); } img { max-width: 100%; }
table { display: block; margin: 16px 0; overflow-x: auto; border-collapse: collapse; font-size: 14px; line-height: 1.45; }
td, th { padding: 6px 9px; border: 1px solid var(--line); text-align: left; vertical-align: top; } th { background: var(--sunk); font-weight: 600; }
code { padding: 1px 4px; border-radius: 4px; background: var(--sunk); font: 13.5px/1.4 ui-monospace, "SF Mono", Menlo, monospace; }
pre { padding: 12px 14px; overflow: auto; border-radius: 8px; background: var(--sunk); } pre code { padding: 0; background: none; }
blockquote { margin: 16px 0; padding: 2px 18px; border-left: 3px solid var(--line); color: var(--muted); }
hr { border: 0; border-top: 1px solid var(--line); }</style>
<script src="${MARKED.src}" integrity="${MARKED.integrity}" crossorigin="anonymous"></script>
</head><body><main></main>
<script>const main = document.querySelector("main");
const source = ${source};
if (typeof marked === "undefined") main.append(Object.assign(document.createElement("pre"), { textContent: source }));
else main.innerHTML = marked.parse(source);</script>
</body></html>`;
}

// The piece's folder as a zip, built for each request and sent file by file.
// Entries are stored uncompressed under {name}/, with UTF-8 names.
function download(req, res, piece) {
  const { name } = piece;
  const files = flatten(contents(piece)).map((file) => ({ ...file, entry: Buffer.from(`${name}/${file.path}`) }));
  // Without ZIP64, a zip holds at most 65535 entries and 4 GiB.
  const size = files.reduce((sum, file) => sum + 30 + 16 + 46 + 2 * file.entry.length + file.size, 22);
  if (files.length > 0xffff || size > 0xffffffff) {
    return send(req, res, 413, { "Content-Type": TEXT }, "This piece is too large to zip.");
  }
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  const utf8 = encodeURIComponent(name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  res.writeHead(200, {
    "Content-Type": "application/zip",
    "Content-Disposition": `attachment; filename="${ascii}.zip"; filename*=UTF-8''${utf8}.zip`,
    "Cache-Control": "private, no-cache",
  });
  if (req.method === "HEAD") return res.end();
  pipeline(Readable.from(zip(files)), res, () => {});
}

// Each file is streamed, as a piece's videos can be larger than memory, so
// its checksum and size are only known after it: they follow it in a data
// descriptor (flag bit 3), and the central directory repeats them.
async function* zip(files) {
  const central = [];
  let offset = 0;
  for (const file of files) {
    const { entry } = file;
    const [time, date] = dosTime(file.mtime);

    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0); // local file header
    header.writeUInt16LE(20, 4); // version needed: 2.0
    header.writeUInt16LE(0x0808, 6); // flags: UTF-8 name, data descriptor
    header.writeUInt16LE(0, 8); // method: stored
    header.writeUInt16LE(time, 10);
    header.writeUInt16LE(date, 12);
    // Checksum and sizes stay 0 here, as the data descriptor holds them.
    header.writeUInt16LE(entry.length, 26);
    header.writeUInt16LE(0, 28); // extra field length
    yield header;
    yield entry;

    let crc = 0;
    let size = 0;
    for await (const chunk of fs.createReadStream(file.full)) {
      crc = zlib.crc32(chunk, crc);
      size += chunk.length;
      yield chunk;
    }

    const descriptor = Buffer.alloc(16);
    descriptor.writeUInt32LE(0x08074b50, 0); // data descriptor
    descriptor.writeUInt32LE(crc, 4);
    descriptor.writeUInt32LE(size, 8); // compressed size
    descriptor.writeUInt32LE(size, 12); // size
    yield descriptor;

    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50, 0); // central directory header
    record.writeUInt16LE(0x0314, 4); // made by: Unix, 2.0
    record.writeUInt16LE(20, 6);
    record.writeUInt16LE(0x0808, 8);
    record.writeUInt16LE(0, 10);
    record.writeUInt16LE(time, 12);
    record.writeUInt16LE(date, 14);
    record.writeUInt32LE(crc, 16);
    record.writeUInt32LE(size, 20);
    record.writeUInt32LE(size, 24);
    record.writeUInt16LE(entry.length, 28);
    // Extra field, comment, disk number and internal attributes stay 0.
    record.writeUInt32LE((0o100644 << 16) >>> 0, 38); // external attributes: a regular file, rw-r--r--
    record.writeUInt32LE(offset, 42);
    central.push(record, entry);

    offset += header.length + entry.length + size + descriptor.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); // end of central directory
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  yield Buffer.concat([directory, end]);
}

// Sends the file, or the part of it a Range header asks for, which a video
// needs to seek and Safari needs to play at all. pipeline closes the file
// when the client goes away mid-download.
function stream(req, res, file, size, headers) {
  headers = { ...headers, "Accept-Ranges": "bytes" };
  // A range of a file that changed since, by If-Range, or that makes no sense,
  // gets the whole file.
  const current = !req.headers["if-range"] || req.headers["if-range"] === headers.ETag;
  const range = req.method === "GET" && current ? /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "") : null;
  let start = 0;
  let end = size - 1;
  const suffix = range && range[1] === "" && range[2] !== "";
  const valid = range && (suffix || (range[1] !== "" && (range[2] === "" || Number(range[2]) >= Number(range[1]))));
  if (valid) {
    if (suffix) start = Math.max(0, size - Number(range[2]));
    else {
      start = Number(range[1]);
      if (range[2]) end = Math.min(Number(range[2]), size - 1);
    }
    if (start >= size || (suffix && Number(range[2]) === 0)) {
      res.writeHead(416, { ...headers, "Content-Range": `bytes */${size}`, "Content-Length": 0 });
      return res.end();
    }
    res.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
  } else {
    res.writeHead(200, { ...headers, "Content-Length": size });
  }
  if (req.method === "HEAD" || size === 0) return res.end();
  pipeline(fs.createReadStream(file, { start, end }), res, () => {});
}

// Pieces and their files ---------------------------------------------------

// A piece is a folder directly in the served folder, newest first. Hidden
// folders and symlinks are not pieces. Each is { name, dir, base, mtime }:
// its folder, and the real path of the served folder.
function pieces() {
  let entries, base;
  try {
    base = fs.realpathSync(dir);
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isDirectory() && isSegment(entry.name) && !entry.name.startsWith("."))
    .flatMap((entry) => {
      const folder = path.join(dir, entry.name);
      try {
        return [{ name: entry.name, dir: folder, base, mtime: fs.statSync(folder).mtimeMs }];
      } catch {
        // Deleted since the folder was read.
        return [];
      }
    })
    .sort((a, b) => b.mtime - a.mtime || byName(a.name, b.name));
}

function locate(name) {
  if (!isSegment(name) || name.startsWith(".")) return null;
  const folder = path.join(dir, name);
  try {
    const stat = fs.lstatSync(folder);
    return stat.isDirectory() ? { name, dir: folder, base: fs.realpathSync(dir), mtime: stat.mtimeMs } : null;
  } catch {
    return null;
  }
}

// A path segment from a URL must be a plain name: not empty, not . or .., and
// without slashes, backslashes or NUL. Together this rules out absolute paths.
function isSegment(segment) {
  return segment !== "" && segment !== "." && segment !== ".." && !/[/\\\0]/.test(segment);
}

// Maps segments to a path in the piece's folder. Hidden files and folders are
// not served, as they are not listed. Symlinks are allowed only if they
// resolve to somewhere inside the served folder.
function resolve(piece, segments) {
  if (!segments.every((segment) => isSegment(segment) && !segment.startsWith("."))) return null;
  try {
    const real = fs.realpathSync(path.join(piece.dir, ...segments));
    if (!within(real, piece.base)) return null;
    return { real, stat: fs.statSync(real) };
  } catch {
    return null;
  }
}

// The piece's files, as walk gives them.
function contents(piece) {
  return walk(piece.dir, piece.base);
}

// The files of a folder, folders first, each sorted by name. Hidden files,
// and names a URL can't reach, such as one with a backslash, are left out, and so are symlinks, except those to a file inside base, which
// the file route serves too. Symlinked folders are skipped, so there are no
// cycles, and so are folders with no files left in them. A file's path is
// from the piece's folder.
function walk(folder, base, prefix = "") {
  let entries;
  try {
    entries = fs.readdirSync(folder, { withFileTypes: true }).filter((entry) => isSegment(entry.name) && !entry.name.startsWith("."));
  } catch {
    return [];
  }
  const sorted = (filter) => entries.filter(filter).sort((a, b) => byName(a.name, b.name));
  const folders = sorted((entry) => entry.isDirectory()).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    const children = walk(full, base, `${prefix}${entry.name}/`);
    try {
      return children.length ? [{ name: entry.name, children, mtime: fs.statSync(full).mtimeMs }] : [];
    } catch {
      return [];
    }
  });
  const isFile = (entry) => entry.isFile() || (entry.isSymbolicLink() && linksToFile(path.join(folder, entry.name), base));
  const files = sorted(isFile).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    try {
      const stat = fs.statSync(full);
      return [{ name: entry.name, path: prefix + entry.name, full, size: stat.size, mtime: stat.mtime }];
    } catch {
      // Deleted since the folder was read, or not readable.
      return [];
    }
  });
  return [...folders, ...files];
}

// Where a symlink leads is held to what its name would be: inside base, and
// not hidden.
function within(real, base) {
  return real.startsWith(base.endsWith(path.sep) ? base : base + path.sep) && path.relative(base, real).split(path.sep).every((segment) => !segment.startsWith("."));
}

function linksToFile(link, base) {
  try {
    const real = fs.realpathSync(link);
    return within(real, base) && fs.statSync(real).isFile();
  } catch {
    return false;
  }
}

function flatten(nodes) {
  return nodes.flatMap((node) => (node.children ? flatten(node.children) : [node]));
}

// The page of a piece, or of a folder or file in it. A first segment of _
// is written as %5F, as /{piece}/_/ is the files route.
function pageUrl(name, segments) {
  return [name, ...segments].map((segment, i) => `/${i === 1 && segment === "_" ? "%5F" : encodeURIComponent(segment)}`).join("");
}

// A file of a piece, as it is.
function fileUrl(name, segments) {
  return `/${encodeURIComponent(name)}/_/${segments.map(encodeURIComponent).join("/")}`;
}

function typeOf(file) {
  const extension = path.extname(file).slice(1).toLowerCase();
  return Object.hasOwn(TYPES, extension) ? TYPES[extension] : "application/octet-stream";
}

// How a file is shown: page, markdown, text, pdf, image, video, audio, font,
// or else file, which is only offered as a download.
function kindOf(file) {
  const extension = path.extname(file).slice(1).toLowerCase();
  if (extension === "html" || extension === "htm") return "page";
  if (extension === "md" || extension === "markdown") return "markdown";
  if (extension === "pdf") return "pdf";
  const type = typeOf(file);
  const [major] = type.split("/");
  if (["image", "video", "audio", "font"].includes(major)) return major;
  if (major === "text" || /json|xml|javascript/.test(type)) return "text";
  return "file";
}

// Login --------------------------------------------------------------------

// The form, which goes on to next once the password is right. A wrong one is
// answered after a second, and after 10 wrong ones in a minute, from anyone,
// no password is checked until the minute has passed, which keeps guesses
// made in parallel slow too.
const failures = [];
const FAILURES_PER_MINUTE = 10;

function loginPage(req, res, next, status = 200, error = "") {
  // A long address would outgrow the form's 4 KB once encoded.
  if (next.length > 1024) next = "/";
  if (status === 200 && verify(cookie(req))) return redirect(req, res, "/");
  const host = (req.headers.host ?? "").replace(/:\d+$/, "") || "Viewer";
  sendPage(req, res, {
    title: "Log in",
    status,
    form: true,
    main: `<main class="login"><form method="post" action="/login" novalidate><h1>${escapeHtml(host)}</h1><input type="hidden" name="next" value="${escapeHtml(next)}"><label for="password">Password</label><input id="password" type="password" name="password" autocomplete="current-password" autofocus aria-describedby="password-error"${error ? ' aria-invalid="true"' : ""}><p class="err" id="password-error" role="alert">${error}</p><button class="primary" type="submit">Log in</button></form></main>`,
  });
}

function login(req, res) {
  const chunks = [];
  let length = 0;
  req.on("data", (chunk) => {
    length += chunk.length;
    if (length > 4096) req.destroy();
    else chunks.push(chunk);
  });
  req.on("end", () => {
    const form = new URLSearchParams(Buffer.concat(chunks).toString());
    // Only a path on this viewer: not //host or /\host, which browsers take
    // for another site, and nothing but printable ASCII, as browsers drop tabs
    // and newlines from a URL and Node refuses them in a header.
    const next = /^\/(?![/\\])[\x21-\x7e]*$/.test(form.get("next") ?? "") ? form.get("next") : "/";
    while (failures.length && failures[0] < Date.now() - 60_000) failures.shift();
    if (failures.length >= FAILURES_PER_MINUTE) {
      return loginPage(req, res, next, 429, "Too many wrong passwords. Wait a minute, then try again.");
    }
    const digest = (text) => createHash("sha256").update(text).digest();
    if (!timingSafeEqual(digest(form.get("password") ?? ""), digest(password))) {
      failures.push(Date.now());
      return setTimeout(() => loginPage(req, res, next, 401, "That password is wrong. Try again."), 1000);
    }
    // Lax, as only the viewer's own pages need it, and Secure over HTTPS,
    // where a browser would otherwise drop it on a plain-HTTP address.
    const expiry = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
    const secure = req.socket.encrypted || req.headers["x-forwarded-proto"] === "https";
    res.writeHead(303, {
      Location: next,
      "Set-Cookie": `${COOKIE}=${expiry}.${signature(expiry)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_SECONDS}${secure ? "; Secure" : ""}`,
      "Cache-Control": "no-store",
      "Content-Length": 0,
    });
    res.end();
  });
}

// The cookie is {expiry}.{signature}, the signature an HMAC over its expiry
// with the password as the key.
function verify(token) {
  const parts = token.split(".");
  const [expiry, given] = parts;
  if (parts.length !== 2 || !/^\d+$/.test(expiry) || Number(expiry) < Date.now() / 1000 || !given) return false;
  const expected = Buffer.from(signature(expiry));
  const actual = Buffer.from(given);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function signature(expiry) {
  return createHmac("sha256", password).update(`session.${expiry}`).digest("base64url");
}

function cookie(req) {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === COOKIE) return value.join("=");
  }
  return "";
}

// Markup -------------------------------------------------------------------

function sendPage(req, res, { title, bar = "", menus = "", main, status = 200, form = false }) {
  const nonce = randomBytes(16).toString("base64");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<script nonce="${nonce}">${HEAD_SCRIPT}</script>
<style>
${CSS}</style>
</head>
<body>
${bar ? `<header class="bar">${bar}</header>` : ""}
${menus}
${main}
<script nonce="${nonce}">${PAGE_SCRIPT}</script>
<script type="speculationrules" nonce="${nonce}">${SPECULATION}</script>
</body>
</html>
`;
  send(req, res, status, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "private, no-cache",
    "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; font-src 'self'; frame-src 'self'; media-src 'self'; script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'self'; form-action ${form ? "'self'" : "'none'"}`,
  }, html);
}

function moreButton() {
  return `<button class="btn icon" type="button" popovertarget="more" aria-haspopup="menu" aria-label="Options" title="Options">${icon("more")}</button>`;
}

// The ⋯ menu: View where a folder's contents show, Theme everywhere.
function moreMenu(withView) {
  const choice = (name, value, label) =>
    `<button type="button" role="menuitemradio" name="${name}" value="${value}"><span>${label}</span>${icon("check", 14)}</button>`;
  const view = withView ? `<p>View</p>${choice("view", "grid", "Grid")}${choice("view", "list", "List")}<hr>` : "";
  return `<div id="more" class="menu" role="menu" aria-label="Options" popover>${view}<p>Theme</p>${choice("theme", "auto", "Auto")}${choice("theme", "light", "Light")}${choice("theme", "dark", "Dark")}</div>`;
}

function icon(name, size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
}

// Helpers ------------------------------------------------------------------

function send(req, res, status, headers, body) {
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(body);
  res.writeHead(status, { ...headers, "Content-Length": buffer.length });
  res.end(req.method === "HEAD" ? undefined : buffer);
}

function notFound(req, res) {
  send(req, res, 404, { "Content-Type": TEXT, "Cache-Control": "private, no-cache" }, "Not found.");
}

// Temporary and uncached, since a folder can become a file and back. The
// query string is kept.
function redirect(req, res, location) {
  const query = req.url.indexOf("?");
  res.writeHead(302, {
    Location: (location || "/") + (query < 0 ? "" : req.url.slice(query)),
    "Cache-Control": "private, no-cache",
    "Content-Length": 0,
  });
  res.end();
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

function byName(a, b) {
  return a.localeCompare(b, "en", { numeric: true });
}

function count(n, one) {
  return `${n} ${n === 1 ? one : one + "s"}`;
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(1)} ${units[unit]}`;
}

function ago(time) {
  const minutes = Math.max(0, (Date.now() - time) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${Math.round(minutes)} min ago`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.round(hours)} h ago`;
  const days = hours / 24;
  return days < 2 ? "yesterday" : `${Math.round(days)} days ago`;
}

// Zip stores times as MS-DOS date and time, local time, from 1980 on.
function dosTime(date) {
  const year = Math.min(Math.max(date.getFullYear(), 1980), 2107);
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  return [time, ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()];
}

function shown(p) {
  const home = os.homedir();
  return p === home || p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
