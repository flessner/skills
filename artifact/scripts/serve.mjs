#!/usr/bin/env node
// Serves folders of artifacts under the viewer's bar.
//
//   node serve.mjs [--host] --port <port> <folder>...
//
// It answers on the port given, on localhost and on the machine's Tailscale
// address, and with --host on every address. While the port is in use, it
// waits for it. A folder may not exist yet.
// Each folder in them is an artifact, and a name in more than one is the
// artifact in the first. Its page shows the first it has of index.mp4, as a
// video, and index.html or index.md, in a frame below the bar; a folder with
// none of them shows its files, which every artifact has a page for.
// Built-in modules only, Node 22.2 or newer (for zlib.crc32).

import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { pipeline, Readable } from "node:stream";
import zlib from "node:zlib";

if (typeof zlib.crc32 !== "function") {
  fail(`The viewer needs Node 22.2 or newer, this is Node ${process.versions.node}.`);
}

const USAGE = "Usage: node serve.mjs [--host] --port <port> <folder>...";

// --host opens the viewer to every device on the network.
let exposed = false;
let port;
const args = [];
for (let i = 2; i < process.argv.length; i++) {
  const arg = process.argv[i];
  if (arg === "--host") exposed = true;
  else if (arg === "--port") port = Number(process.argv[++i]);
  // A mistyped option would otherwise be served as a folder.
  else if (arg.startsWith("-")) fail(USAGE);
  else args.push(arg);
}
// An empty folder, such as an unset variable in quotes, would serve the
// current directory.
if (!args.length || args.includes("") || port === undefined) fail(USAGE);
if (!Number.isInteger(port) || port < 1 || port > 65535) fail("--port takes a port number from 1 to 65535.");

// The folders, in the order given. One that does not exist yet is served
// from the moment it does. Together they are what the bar shows at its left.
const dirs = [...new Set(args.map((arg) => path.resolve(arg)))];
const served = dirs.map(shown).join(", ");
const SANDBOX = "allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads";
const TEXT = "text/plain; charset=utf-8";
const BINARY = "application/octet-stream";
// A text file larger than this is not shown on its page, only opened.
const SOURCE_LIMIT = 2 * 1024 * 1024;

// Common file types. Markdown and other text formats are shown as plain text.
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
  mp4: "video/mp4",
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
  search: '<path d="m21 21-4.34-4.34" /><circle cx="11" cy="11" r="8" />',
  x: '<path d="M18 6 6 18" /><path d="m6 6 12 12" />',
  check: '<path d="M20 6 9 17l-5-5" />',
  chevronRight: '<path d="m9 18 6-6-6-6" />',
  chevronDown: '<path d="m6 9 6 6 6-6" />',
  chevronLeft: '<path d="m15 18-6-6 6-6" />',
  sun: '<circle cx="12" cy="12" r="4" /><path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" />',
  moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />',
  open: '<path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />',
  box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" />',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />',
  file: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" /><path d="M14 2v5a1 1 0 0 0 1 1h5" />',
  fileText: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" /><path d="M14 2v5a1 1 0 0 0 1 1h5" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" />',
  fileCode: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" /><path d="M14 2v5a1 1 0 0 0 1 1h5" /><path d="M10 12.5 8 15l2 2.5" /><path d="m14 12.5 2 2.5-2 2.5" />',
  grid: '<rect width="7" height="7" x="3" y="3" rx="1" /><rect width="7" height="7" x="14" y="3" rx="1" /><rect width="7" height="7" x="14" y="14" rx="1" /><rect width="7" height="7" x="3" y="14" rx="1" />',
  list: '<path d="M3 5h.01" /><path d="M3 12h.01" /><path d="M3 19h.01" /><path d="M8 5h13" /><path d="M8 12h13" /><path d="M8 19h13" />',
  unlink: '<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13" /><path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11" /><path d="M17 20v2" /><path d="M2 7h2" /><path d="M20 17h2" /><path d="M7 2v2" />',
};

// The viewer's own version, which the pages it makes of markdown change with.
const VERSION = createHash("sha256").update(fs.readFileSync(import.meta.filename)).digest("base64url").slice(0, 8);
// Renders markdown in the page that a .md file comes back as.
const MARKED = { src: "https://cdn.jsdelivr.net/npm/marked@18.4.0/lib/marked.umd.js", integrity: "sha384-q0Ed2cIgG59L08dbSZaVh5GSCi24H034ZHkNOQP6BLSNbmwkJR1wgtdzhmCWOcQy" };
// The viewer's typefaces. Without them, such as offline, it falls back to
// the system's.
const FONTS = "https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&family=Inter:wght@400;500;600&display=swap";
// Added by a script, so that a page does not wait for them to show.
const FONTS_SCRIPT = `document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "${FONTS}" }));`;

// Runs before the page paints, so the saved choices apply without a flash.
const HEAD_SCRIPT = `try {
  const theme = localStorage.getItem("artifact-theme");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
  if (localStorage.getItem("artifact-view") === "list") document.documentElement.dataset.view = "list";
} catch {}
${FONTS_SCRIPT}`;

const PAGE_SCRIPT = `addEventListener("blur", () => {
  for (const menu of document.querySelectorAll("[popover]")) menu.hidePopover();
});

// The frame shares this page's origin, so its clicks are seen here: a link
// that leaves the artifact opens in a new tab instead of inside the frame.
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

// Choices: the theme in its menu, gallery or list on the homepage. Each is
// saved in this browser; the defaults are saved as nothing.
const root = document.documentElement;
const choices = document.querySelectorAll("button[name][value]");
const defaults = { theme: "auto", view: "grid" };
const check = () => {
  for (const choice of choices) {
    const current = root.dataset[choice.name] || defaults[choice.name];
    choice.setAttribute(choice.hasAttribute("role") ? "aria-checked" : "aria-pressed", String(choice.value === current));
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
      if (fallback) localStorage.removeItem("artifact-" + name);
      else localStorage.setItem("artifact-" + name, value);
    } catch {}
    check();
  });
}

// A menu opens 6px below the button that opens it, lined up with it, and is
// no taller than the room under it.
for (const menu of document.querySelectorAll("[popover]")) {
  menu.addEventListener("beforetoggle", (event) => {
    const opener = document.querySelector('[popovertarget="' + menu.id + '"]');
    if (event.newState !== "open" || !opener) return;
    const box = opener.getBoundingClientRect();
    const right = box.left + box.width / 2 > innerWidth / 2;
    menu.style.top = box.bottom + 6 + "px";
    menu.style.setProperty("--room", innerHeight - box.bottom - 14 + "px");
    menu.style.left = right ? "auto" : Math.max(8, box.left) + "px";
    menu.style.right = right ? Math.max(8, innerWidth - box.right) + "px" : "auto";
  });
}

// Each preview on the homepage draws its artifact at 1280 by 800 and scales
// it to cover its frame, so no edge of the frame is left bare.
const fit = new ResizeObserver((entries) => {
  for (const entry of entries) {
    entry.target.style.setProperty("--scale", Math.max(entry.contentRect.width / 1280, entry.contentRect.height / 800));
  }
});
for (const thumb of document.querySelectorAll(".thumb")) fit.observe(thumb);

// A filter narrows what is listed to the names that hold every word typed.
const matcher = (text) => {
  const terms = text.trim().toLowerCase().split(/\\s+/);
  return (name) => terms.every((term) => name.toLowerCase().includes(term));
};
const typing = (event) => event.target.closest("input, textarea, select, [contenteditable]");
const finds = (event) => event.key === "/" || (event.key === "k" && (event.ctrlKey || event.metaKey));

// The filter on the homepage narrows the gallery and the list as you type.
// / or Ctrl K goes to it, Enter opens the first match, Escape clears it.
const filter = document.querySelector(".bar .filter");
if (filter) {
  const input = filter.querySelector("input");
  const clear = filter.querySelector("button");
  const works = [...document.querySelectorAll(".work")];
  const found = document.querySelector(".found");
  const none = document.querySelector(".no-match");
  const apply = () => {
    const match = matcher(input.value);
    for (const work of works) work.hidden = !match(work.dataset.name);
    const any = works.some((work) => !work.hidden);
    clear.hidden = !input.value;
    found.hidden = !any;
    none.hidden = any;
    none.querySelector(".query").textContent = input.value.trim();
  };
  const reset = () => {
    input.value = "";
    apply();
    input.focus();
  };
  input.addEventListener("input", apply);
  // A browser may bring back what was typed, such as on the way back here.
  addEventListener("pageshow", apply);
  clear.addEventListener("click", reset);
  none.querySelector("button").addEventListener("click", reset);
  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (event.key === "Escape" && input.value) reset();
    const first = works.find((work) => !work.hidden);
    if (event.key === "Enter" && first) location.href = first.querySelector("a").href;
  });
  addEventListener("keydown", (event) => {
    if (typing(event) || !finds(event)) return;
    event.preventDefault();
    input.focus();
  });
  // A click anywhere on a row of the list opens it, in a new tab with Ctrl
  // or Cmd as on its link. A click that ends a selection is left alone.
  for (const row of document.querySelectorAll(".table tbody tr")) {
    row.addEventListener("click", (event) => {
      if (event.target.closest("a") || String(getSelection())) return;
      const { href } = row.querySelector("a");
      if (event.ctrlKey || event.metaKey) open(href, "_blank");
      else location.href = href;
    });
  }
}

// The switcher on an artifact: its name opens every artifact under a filter.
// / or Ctrl K opens it, Up and Down move, Enter opens the one marked.
const group = document.querySelector("#group");
if (group) {
  const input = group.querySelector("input");
  const options = [...group.querySelectorAll(".option")];
  const none = group.querySelector(".combo-empty");
  let marked = null;
  const mark = (option, scroll = true) => {
    marked?.removeAttribute("data-marked");
    marked = option ?? null;
    marked?.setAttribute("data-marked", "");
    if (scroll) marked?.scrollIntoView({ block: "nearest" });
  };
  const shown = () => options.filter((option) => !option.hidden);
  const apply = () => {
    const match = matcher(input.value);
    for (const option of options) option.hidden = !match(option.dataset.name);
    none.hidden = shown().length > 0;
    mark((!input.value && shown().find((option) => option.hasAttribute("aria-current"))) || shown()[0]);
  };
  group.addEventListener("toggle", (event) => {
    if (event.newState !== "open") return;
    input.value = "";
    apply();
    input.focus();
  });
  input.addEventListener("input", apply);
  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    const list = shown();
    const at = list.indexOf(marked);
    if (event.key === "ArrowDown") mark(list[Math.min(at + 1, list.length - 1)]);
    else if (event.key === "ArrowUp") mark(list[Math.max(at - 1, 0)]);
    else if (event.key === "Enter" && marked) location.href = marked.href;
    else return;
    event.preventDefault();
  });
  group.addEventListener("pointermove", (event) => {
    const option = event.target.closest(".option");
    if (option && option !== marked) mark(option, false);
  });
  addEventListener("keydown", (event) => {
    if (typing(event) || !finds(event)) return;
    event.preventDefault();
    group.showPopover();
  });
}

// Under Files, the file that is chosen is in view in the list.
document.querySelector(".files [aria-current]")?.scrollIntoView({ block: "nearest" });

// Copies the file shown under Files, each line with the ending it has. A
// plain-HTTP address has no clipboard of the modern kind, so there the text
// is handed to a copy of a selection.
const copy = document.querySelector("[data-copy]");
let copied;
copy?.addEventListener("click", async () => {
  const endings = { crlf: "\\r\\n", cr: "\\r", none: "" };
  const text = [...document.querySelectorAll(".src .line")].map((line) => line.textContent + (endings[line.dataset.ending] ?? "\\n")).join("");
  let done = false;
  try {
    if (navigator.clipboard && isSecureContext) {
      await navigator.clipboard.writeText(text);
      done = true;
    }
  } catch {}
  if (!done) {
    const area = document.createElement("textarea");
    area.value = text;
    area.className = "offscreen";
    document.body.append(area);
    area.select();
    // A textarea would turn every ending into a line feed.
    const hand = (event) => {
      event.clipboardData.setData("text/plain", text);
      event.preventDefault();
    };
    document.addEventListener("copy", hand);
    try {
      done = document.execCommand("copy");
    } catch {}
    document.removeEventListener("copy", hand);
    area.remove();
    copy.focus();
  }
  if (!done) return;
  copy.dataset.copied = "";
  clearTimeout(copied);
  copied = setTimeout(() => delete copy.dataset.copied, 1500);
});`;

// Chromium prerenders the page behind a link in the switcher or on the
// homepage while it is hovered. Other browsers ignore this.
const SPECULATION = JSON.stringify({
  prerender: [{ where: { selector_matches: "#group a:not([aria-current]), .work a" }, eagerness: "moderate" }],
});

// shadcn/ui's Luma style: neutral, Inter, Lucide, round controls on calm
// surfaces. Light and dark are the two values of each colour.
const CSS = `:root { color-scheme: light dark;
  --background: light-dark(oklch(1 0 0), oklch(0.145 0 0)); --foreground: light-dark(oklch(0.145 0 0), oklch(0.985 0 0));
  --card: light-dark(oklch(1 0 0), oklch(0.205 0 0)); --muted: light-dark(oklch(0.97 0 0), oklch(0.269 0 0));
  --muted-foreground: light-dark(oklch(0.556 0 0), oklch(0.708 0 0)); --border: light-dark(oklch(0.922 0 0), oklch(1 0 0 / 10%));
  --input: light-dark(oklch(0.922 0 0), oklch(1 0 0 / 15%)); --ring: light-dark(oklch(0.708 0 0), oklch(0.556 0 0));
  --input-fill: color-mix(in oklab, var(--input) 50%, transparent); --ring-soft: color-mix(in oklab, var(--ring) 30%, transparent);
  --ghost-hover: light-dark(var(--muted), color-mix(in oklab, var(--muted) 50%, transparent));
  --outline-fill: light-dark(var(--background), transparent);
  --outline-hover: light-dark(var(--muted), color-mix(in oklab, var(--input) 30%, transparent));
  --hairline: light-dark(color-mix(in oklab, var(--foreground) 5%, transparent), color-mix(in oklab, var(--foreground) 10%, transparent));
  --picture: light-dark(var(--muted), color-mix(in oklab, var(--muted) 45%, var(--background)));
  --shadow-md: 0 4px 6px -1px rgb(0 0 0 / .1), 0 2px 4px -2px rgb(0 0 0 / .1);
  --shadow-lg: 0 10px 15px -3px rgb(0 0 0 / .1), 0 4px 6px -4px rgb(0 0 0 / .1);
  --sans: "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  --mono: "Geist Mono", ui-monospace, "SF Mono", Menlo, monospace;
  --round: 26px; --surface: 16px; }
:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"] { color-scheme: dark; }
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }
html, body { margin: 0; height: 100%; }
/* A folder's name is shown letter for letter: without calt off, Inter draws the x between two digits as a multiplication sign. */
body { display: flex; flex-direction: column; background: var(--background); color: var(--foreground); font: 400 14px/20px var(--sans);
  font-feature-settings: "calt" 0; -webkit-font-smoothing: antialiased; -webkit-tap-highlight-color: transparent; }
h1, h2, p, ol, ul { margin: 0; }
ol, ul { padding: 0; list-style: none; }
button, input { font: inherit; color: inherit; }
a { color: inherit; text-decoration: none; }
svg { flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.mono { font-family: var(--mono); font-size: 13px; letter-spacing: -.01em; }
.num { font-variant-numeric: tabular-nums; }
.offscreen { position: fixed; top: 0; left: 0; opacity: 0; pointer-events: none; }
* { scrollbar-width: thin; scrollbar-color: color-mix(in oklab, var(--foreground) 18%, transparent) transparent; }
/* Whatever can be clicked shows the pointer. */
a[href], button, .table tbody tr { cursor: pointer; }

.btn { all: unset; box-sizing: border-box; display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 6px; height: 36px; padding: 0 12px;
  border: 1px solid transparent; border-radius: var(--round); font-weight: 500; white-space: nowrap; -webkit-user-select: none; user-select: none; cursor: pointer;
  transition: background-color .15s, border-color .15s, box-shadow .15s; }
.btn:focus-visible, .toggle:focus-visible, .switcher:focus-visible { border-color: var(--ring); box-shadow: 0 0 0 3px var(--ring-soft); }
.btn:active { translate: 0 1px; }
.btn-outline { border-color: var(--border); background: var(--outline-fill); }
.btn-outline:hover { background: var(--outline-hover); }
.btn-ghost:hover, body:has(#theme:popover-open) [popovertarget="theme"] { background: var(--ghost-hover); }
.btn-icon { width: 36px; padding: 0; }
.btn-sm { height: 32px; }
.btn-sm.btn-icon { width: 32px; }
.btn-xs { height: 24px; border-radius: 14px; }
.btn-xs.btn-icon { width: 24px; }

.input-group { display: flex; align-items: center; height: 36px; min-width: 0; border: 1px solid transparent; border-radius: var(--round);
  background: var(--input-fill); transition: border-color .15s, box-shadow .15s; }
.input-group:has(input:focus-visible) { border-color: var(--ring); box-shadow: 0 0 0 3px var(--ring-soft); }
.input-group > svg { margin-left: 12px; color: var(--muted-foreground); }
.input-group input { flex: 1; min-width: 0; height: 100%; margin: 0; padding: 0 8px; border: 0; outline: 0; background: transparent; appearance: none; }
.input-group input::placeholder { color: var(--muted-foreground); opacity: 1; }
.input-group .btn { margin-right: 6px; color: var(--muted-foreground); }

.toggle-group { display: inline-flex; flex: none; }
.toggle { all: unset; box-sizing: border-box; position: relative; display: inline-flex; align-items: center; justify-content: center; height: 36px; min-width: 42px;
  padding: 0 12px; border: 1px solid var(--input); cursor: pointer; transition: background-color .15s, box-shadow .15s; }
.toggle + .toggle { border-left-width: 0; }
.toggle:first-child { border-radius: 22px 0 0 22px; }
.toggle:last-child { border-radius: 0 22px 22px 0; }
.toggle:hover:not([aria-disabled="true"]), .toggle:is([aria-pressed="true"], [aria-current="page"]) { background: var(--muted); }
.toggle:not([aria-pressed="true"], [aria-current="page"]) svg { color: var(--muted-foreground); }
.toggle[aria-disabled="true"] { cursor: not-allowed; }
.toggle[aria-disabled="true"] svg { opacity: .5; }
.toggle:focus-visible { z-index: 1; }
.toggle + .toggle:focus-visible { margin-left: -1px; border-left-width: 1px; }

/* What floats: the theme's menu and the switcher. */
.menu, .combo { position: fixed; inset: auto; margin: 0; padding: 0; border: 0; max-width: calc(100vw - 16px); border-radius: 22px; background: var(--card);
  color: var(--foreground); box-shadow: 0 0 0 1px var(--hairline), var(--shadow-lg); }
.menu:popover-open, .combo:popover-open { animation: pop .1s ease-out; }
@keyframes pop { from { opacity: 0; scale: .95; } }
.menu { min-width: 160px; padding: 6px; }
.menu button { all: unset; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 36px;
  padding: 8px 12px; border-radius: 18px; font-weight: 500; cursor: pointer; }
.menu button:hover, .menu button:focus-visible { background: var(--muted); }
.menu button:not([aria-checked="true"]) svg { visibility: hidden; }
.combo { width: 360px; max-height: min(456px, var(--room, 100vh)); overflow: hidden; }
.combo:popover-open { display: flex; flex-direction: column; }
.combo .input-group { flex: none; height: 32px; margin: 6px 6px 0; }
.combo-list { flex: 1; min-height: 0; overflow: hidden auto; padding: 6px; scroll-padding: 6px; scrollbar-width: none; }
.combo-empty { padding: 24px 12px; color: var(--muted-foreground); text-align: center; }
.option { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 36px; padding: 8px 12px; border-radius: 18px;
  font-weight: 500; white-space: nowrap; scroll-margin: 6px; outline: none; }
.option span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.option[data-marked], .option:focus-visible { background: var(--muted); }
.option:not([aria-current]) svg { visibility: hidden; }

/* A control that is only an icon says its name on hover and focus. */
@media (hover: hover) {
  [data-tip]:is(:hover, :focus-visible)::after { content: attr(data-tip); position: absolute; top: calc(100% + 8px); left: 50%; translate: -50% 0; z-index: 5;
    padding: 6px 12px; border-radius: 14px; background: var(--foreground); color: var(--background); font: 400 12px/16px var(--sans); white-space: nowrap;
    pointer-events: none; animation: pop .1s .4s ease-out backwards; }
  :is(.bar-end, .file-actions) > :last-child[data-tip]::after { left: auto; right: 0; translate: none; }
}
[data-tip] { position: relative; }

.empty { display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: center; gap: 16px; min-width: 0; padding: 48px;
  border: 1px dashed var(--border); border-radius: 18px; text-align: center; text-wrap: balance; }
.empty div { display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 14px; background: var(--muted); }
.empty h1 { font-size: 18px; font-weight: 500; letter-spacing: -.025em; line-height: 28px; }
.empty p { max-width: 384px; margin-top: -8px; color: var(--muted-foreground); line-height: 1.625; }
.empty p .mono { color: var(--foreground); overflow-wrap: anywhere; }
main > .empty { margin: 8px 16px 16px; }
.file .empty { border: 0; }

/* The one bar, on every page: the directory at its left, a selector and the theme at its right. */
.bar { display: flex; flex: none; align-items: center; gap: 16px; height: 56px; padding: 0 16px; }
.crumbs { display: flex; flex: 1; align-items: center; gap: 8px; min-width: 0; color: var(--muted-foreground); white-space: nowrap; }
.crumbs li { display: flex; align-items: center; min-width: 0; }
/* The directory gives way before the name does, and is cut at its start, so that its end stays readable. */
.crumbs li:first-child:not(:last-child) { flex: 0 4 auto; min-width: 9ch; }
.crumbs li[aria-hidden] { flex: none; }
.crumbs li:last-child:not(:first-child) { flex: 0 1 auto; min-width: 96px; }
.directory { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; direction: rtl; text-align: left;
  border-radius: 8px; outline: none; color: var(--foreground); }
a.directory { color: var(--muted-foreground); transition: color .15s; }
a.directory:hover, a.directory:focus-visible { color: var(--foreground); }
a.directory:focus-visible { box-shadow: 0 0 0 3px var(--ring-soft); }
.switcher { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; min-width: 0; height: 32px; margin: 0 -4px; padding: 0 10px;
  border: 1px solid transparent; border-radius: var(--round); color: var(--foreground); font-weight: 500; cursor: pointer;
  transition: background-color .15s, border-color .15s, box-shadow .15s; }
.switcher span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.switcher svg { color: var(--muted-foreground); }
.switcher:hover, body:has(#group:popover-open) .switcher { background: var(--ghost-hover); }
.bar-end { display: flex; flex: none; align-items: center; gap: 8px; }
.bar .filter { width: 256px; }
.mode .moon { display: none; }
:root[data-theme="dark"] .mode .sun { display: none; }
:root[data-theme="dark"] .mode .moon { display: block; }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .mode .sun { display: none; }
  :root:not([data-theme="light"]) .mode .moon { display: block; }
}

main { display: flex; flex: 1; flex-direction: column; min-height: 0; min-width: 0; }
.home { overflow-y: auto; padding: 8px 16px 72px; }
.gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr)); gap: 16px; }
:root[data-view="list"] .gallery, :root:not([data-view="list"]) .table-wrap { display: none; }
.card { position: relative; display: flex; flex-direction: column; min-width: 0; overflow: hidden; border-radius: 12px; background: var(--card);
  box-shadow: 0 0 0 1px var(--hairline), var(--shadow-md); transition: box-shadow .15s; }
.card:hover { box-shadow: 0 0 0 1px color-mix(in oklab, var(--foreground) 20%, transparent), var(--shadow-md); }
.card:has(a:focus-visible) { box-shadow: 0 0 0 1px var(--ring), 0 0 0 4px var(--ring-soft), var(--shadow-md); }
.thumb { position: relative; display: grid; place-items: center; flex: none; aspect-ratio: 16 / 10; overflow: hidden; border-bottom: 1px solid var(--hairline);
  background: var(--muted); color: var(--muted-foreground); }
.thumb iframe { position: absolute; top: 0; left: 0; width: 1280px; height: 800px; border: 0; background: Canvas; transform-origin: 0 0; scale: var(--scale, .25);
  pointer-events: none; }
.thumb video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; background: #000; pointer-events: none; }
.card-body { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 10px 16px; }
.card-body a { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; outline: none; }
.card-body a::after { content: ""; position: absolute; inset: 0; }
.card-body span { flex: none; color: var(--muted-foreground); }
.table-wrap { border: 1px solid var(--border); border-radius: var(--surface); overflow: hidden; }
.table { width: 100%; border-collapse: collapse; table-layout: fixed; }
.table th { height: 40px; padding: 0 16px; border-bottom: 1px solid var(--border); font-weight: 500; text-align: left; }
.table td { height: 40px; padding: 0 16px; border-bottom: 1px solid var(--border); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  color: var(--muted-foreground); }
.table tbody tr:last-child td { border-bottom: 0; }
.table tbody tr { transition: background-color .15s; }
.table tbody tr:hover { background: color-mix(in oklab, var(--muted) 50%, transparent); }
.table tbody tr:has(a:focus-visible) { background: var(--muted); box-shadow: inset 0 0 0 1px var(--ring); }
.table :is(th, td):nth-child(n + 2) { text-align: right; }
.table col:nth-child(2) { width: 88px; }
.table col:nth-child(3) { width: 120px; }
.table td a { color: var(--foreground); font-weight: 500; outline: none; }

.stage { flex-direction: row; }
.page { flex: 1; width: 100%; border: 0; background: Canvas; }
.video { flex: 1; width: 100%; min-width: 0; min-height: 0; background: #000; object-fit: contain; }

/* Files: the paths and the file chosen from them, as one card, since the bar has no line to set them against. */
.code { display: flex; flex: 1; min-height: 0; margin: 0 12px 12px; overflow: hidden; border-radius: var(--surface); background: var(--card);
  box-shadow: 0 0 0 1px var(--hairline), var(--shadow-md); }
.files { display: flex; flex: none; flex-direction: column; width: 304px; min-height: 0; border-right: 1px solid var(--border); }
.files h2 { flex: none; padding: 16px 20px; font-size: 14px; font-weight: 500; }
.files ul { flex: 1; min-height: 0; overflow-y: auto; padding: 0 8px 8px; }
.files li a { display: flex; align-items: center; gap: 8px; height: 32px; margin-bottom: 2px; padding: 0 12px; border-radius: 14px; white-space: nowrap; outline: none; }
.files li a:hover, .files li a[aria-current] { background: var(--muted); }
.files li a:focus-visible { box-shadow: 0 0 0 2px var(--ring-soft), inset 0 0 0 1px var(--ring); }
.files li span:first-child { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.files li span:last-child, .files .dir, .file-head .dir { color: var(--muted-foreground); }
.files > p { display: flex; flex: none; justify-content: space-between; padding: 14px 20px; border-top: 1px solid var(--border); color: var(--muted-foreground); }
.file { display: flex; flex: 1; flex-direction: column; min-width: 0; min-height: 0; }
.file-head { display: flex; flex: none; align-items: center; gap: 12px; height: 52px; padding: 0 12px 0 20px; border-bottom: 1px solid var(--border); }
.file-head .path { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.file-head .size { flex: 1; color: var(--muted-foreground); white-space: nowrap; }
.file-head .back { display: none; }
.file-actions { display: flex; flex: none; gap: 2px; }
[data-copy] .done, [data-copy][data-copied] .copy { display: none; }
[data-copy][data-copied] .done { display: block; }
.file-body { display: flex; flex: 1; flex-direction: column; min-height: 0; overflow: auto; }
.src { flex: none; min-width: max-content; margin: 0; padding: 14px 0 28px; counter-reset: line; font: 13px/1.65 var(--mono); tab-size: 2; }
.src .line { display: block; padding-right: 24px; white-space: pre; }
/* The numbers' column is a whole number of tab stops wide, so a line's first tab is as wide as the rest. */
.src .line::before { counter-increment: line; content: counter(line); position: sticky; left: 0; display: inline-block; width: 6ch; margin-right: 2ch;
  padding-right: 1ch; background: var(--card); color: var(--muted-foreground); text-align: right; user-select: none; font-variant-numeric: tabular-nums; }
/* A chequered ground, so a mark drawn for a dark ground shows as well as one drawn for a light one. */
.picture { display: flex; flex: 1; align-items: center; justify-content: center; min-height: 0; padding: 24px; background: var(--picture); }
.picture img { flex: none; max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 10px; box-shadow: 0 0 0 1px var(--hairline);
  background: repeating-conic-gradient(color-mix(in oklab, var(--foreground) 8%, var(--background)) 0% 25%, var(--background) 0% 50%) 0 0 / 16px 16px; }
.picture img.vector { width: 480px; }

@media (max-width: 767px) {
  .input-group input { font-size: 16px; }
  /* The bar in two rows: the directory, the selector and the theme, and under them the filter or the artifact's name. */
  .bar { flex-wrap: wrap; gap: 8px; height: auto; padding: 10px 12px; }
  .crumbs, .crumbs li, .bar-end { display: contents; }
  .crumbs svg { display: none; }
  .directory { flex: 1 1 0; line-height: 36px; }
  .bar-end > * { order: 1; }
  .switcher { order: 2; flex: 1 0 100%; justify-content: space-between; height: 36px; margin: 0; padding: 0 12px; background: var(--input-fill); }
  .switcher svg { display: block; }
  .bar .filter { order: 2; flex: 1 0 100%; width: auto; }
  .home { padding: 8px 12px 72px; }
  main > .empty { margin: 8px 12px 12px; padding: 32px 20px; }
  .table col:nth-child(2) { width: 64px; }
  .table col:nth-child(3) { width: 104px; }
  .table :is(th, td) { padding: 0 12px; }
  /* Files: the paths are the page, and a file is a page of its own, with the way back. */
  .code { margin: 0 8px 8px; }
  .code[data-shows="paths"] .file, .code[data-shows="file"] .files { display: none; }
  .files { width: auto; flex: 1; border-right: 0; }
  .files li a { height: 40px; }
  .file-head { gap: 4px; padding: 0 8px; }
  .file-head .back { display: inline-flex; }
  .file-head .size { display: none; }
  .file-head .path { flex: 1; }
  .file-actions .btn { width: 36px; height: 36px; }
  .src .line::before { width: 4ch; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .001s !important; transition-duration: .001s !important; }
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

// While the port is in use, usually by the viewer of another session, tries
// again every second, and serves from here once it is free.
let waiting = false;
async function start() {
  try {
    await listen();
  } catch (error) {
    if (error.code !== "EADDRINUSE") fail(`Can't listen on port ${port}: ${error.message}`);
    if (!waiting) console.log(`Port ${port} is in use. This session waits for it, then serves ${served} at:\n${links()}`);
    waiting = true;
    return setTimeout(start, 1000);
  }
  console.log(waiting ? `\nPort ${port} is free, serving from here now.` : `Serving ${served} at:\n${links()}`);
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
      return { ips, name: self.DNSName.replace(/\.$/, "") || ips.find((ip) => !ip.includes(":")) || `[${ips[0]}]` };
    } catch {}
  }
  return null;
}

// Routes -------------------------------------------------------------------

// /                       the homepage: every artifact, as a gallery or a list
// /{name}                 an artifact under the bar
// /{name}/files/{path}    its files, with one of them shown
// /{name}/_/{path}        the files themselves
// /{name}.zip             the artifact as a zip
function route(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return send(req, res, 405, { "Content-Type": TEXT, Allow: "GET, HEAD" }, "Method not allowed.");
  }
  const target = req.url.split("?", 1)[0];
  if (!target.startsWith("/")) return notFound(req, res);
  let segments;
  try {
    segments = target.slice(1).split("/").map(decodeURIComponent);
  } catch {
    return notFound(req, res);
  }
  const [first, second, ...rest] = segments;

  if (segments.length === 1 && first === "") return home(req, res);
  if (segments.length === 1) {
    const artifact = locate(first);
    if (artifact) return show(req, res, artifact);
    const zipped = first.endsWith(".zip") && locate(first.slice(0, -4));
    if (zipped) return download(req, res, zipped);
    return missing(req, res, first);
  }
  const artifact = locate(first);
  if (!artifact) return first !== "" && second !== "_" ? missing(req, res, first) : notFound(req, res);
  if (segments.at(-1) === "" && second !== "_") return redirect(req, res, target.slice(0, -1));
  if (second === "_") return file(req, res, artifact, rest);
  if (second === "files") return files(req, res, artifact, rest);
  notFound(req, res);
}

function home(req, res) {
  const all = artifacts().map((artifact) => {
    const found = contents(artifact);
    return { ...artifact, index: indexOf(artifact), count: found.length, size: found.reduce((sum, one) => sum + one.size, 0) };
  });
  if (!all.length) {
    return sendPage(req, res, {
      title: served,
      bar: bar(),
      main: `<main>${empty("folder", "No artifacts yet", `Each folder in <span class="mono">${escapeHtml(served)}</span> appears here.`)}</main>`,
    });
  }
  // Every preview is on the homepage at once, so each shows its page still:
  // without its scripts, and, by ?preview, without its videos and frames.
  const preview = ({ name, index }) =>
    !index
      ? icon("folder", 24)
      : index === "index.mp4"
        ? `<video src="${fileUrl(name, index)}#t=0.1" muted playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video>`
        : `<iframe src="${fileUrl(name, index)}?preview" sandbox="allow-same-origin" loading="lazy" tabindex="-1" aria-hidden="true"></iframe>`;
  const cards = all
    .map(
      (artifact) =>
        `<li class="work card" data-name="${escapeHtml(artifact.name)}"><div class="thumb">${preview(artifact)}</div><div class="card-body"><a href="${artifactUrl(artifact.name)}">${escapeHtml(artifact.name)}</a><span class="mono num">${formatSize(artifact.size)}</span></div></li>`,
    )
    .join("");
  const rows = all
    .map(
      ({ name, count, size }) =>
        `<tr class="work" data-name="${escapeHtml(name)}"><td><a href="${artifactUrl(name)}">${escapeHtml(name)}</a></td><td class="num">${count}</td><td class="mono num">${formatSize(size)}</td></tr>`,
    )
    .join("");
  const filter = `<div class="input-group filter">${icon("search")}<input placeholder="Filter artifacts" aria-label="Filter artifacts" autocomplete="off" spellcheck="false" enterkeyhint="go"><button class="btn btn-ghost btn-xs btn-icon" type="button" aria-label="Clear filter" hidden>${icon("x", 14)}</button></div>`;
  const view = `<div class="toggle-group" role="group" aria-label="View"><button class="toggle" type="button" name="view" value="grid" aria-label="Gallery" data-tip="Gallery">${icon("grid")}</button><button class="toggle" type="button" name="view" value="list" aria-label="List" data-tip="List">${icon("list")}</button></div>`;
  const unmatched = `<div class="empty no-match" hidden><div>${icon("search", 20)}</div><h1>No artifacts match</h1><p>No artifact has “<span class="query"></span>” in its name.</p><button class="btn btn-outline" type="button">Clear filter</button></div>`;
  sendPage(req, res, {
    title: served,
    bar: bar({ tools: filter + view }),
    main: `<main class="home"><div class="found"><ul class="gallery">${cards}</ul><div class="table-wrap"><table class="table"><colgroup><col><col><col></colgroup><thead><tr><th>Name</th><th>Files</th><th>Size</th></tr></thead><tbody>${rows}</tbody></table></div></div>${unmatched}</main>`,
  });
}

// An artifact's page: what its index shows, or its files when it has none.
function show(req, res, artifact) {
  const { name } = artifact;
  const index = indexOf(artifact);
  if (!index) return files(req, res, artifact, []);
  const main =
    index === "index.mp4"
      ? `<main class="stage"><video class="video" src="${fileUrl(name, index)}" controls playsinline preload="metadata"></video></main>`
      : `<main class="stage"><iframe class="page" src="${fileUrl(name, index)}" title="${escapeHtml(name)}" sandbox="${SANDBOX}" allow="fullscreen; clipboard-write"></iframe></main>`;
  sendPage(req, res, { title: name, bar: artifactBar(artifact, "preview"), menus: switcher(name), main });
}

// What an artifact's page shows: the first file it has of these, or null for
// its files.
function indexOf(artifact) {
  return ["index.mp4", "index.html", "index.md"].find((name) => resolve(artifact, [name])?.stat.isFile()) ?? null;
}

// An artifact's files as a list of paths, beside the one that is chosen:
// the path asked for, or else the index, a readme or the first of them. On a
// phone the list comes alone until a file is chosen.
function files(req, res, artifact, segments) {
  const { name } = artifact;
  // Only what the file route can serve: not a name with a backslash in it.
  const all = contents(artifact).filter((one) => one.path.split("/").every(isSegment));
  const asked = segments.length ? segments.join("/") : null;
  const wanted = asked ?? indexOf(artifact) ?? all.find((one) => /^readme\.(md|txt)$/i.test(one.path))?.path ?? all.find((one) => !one.path.includes("/"))?.path ?? all[0]?.path;
  // A path is held to the file route's rules, and the file is opened by them.
  const listed = segments.every(isSegment) ? all.find((one) => one.path === wanted) : undefined;
  const target = listed && resolve(artifact, listed.path.split("/"));
  const chosen = target?.stat.isFile() ? listed : undefined;
  const page = { title: name, bar: artifactBar(artifact, "files"), menus: switcher(name), status: (all.length || asked) && !chosen ? 404 : 200 };
  if (!all.length) {
    return sendPage(req, res, { ...page, main: `<main>${empty("folder", "No files", `<span class="mono">${escapeHtml(name)}</span> has nothing in it yet.`)}</main>` });
  }
  const split = (filePath) => {
    const slash = filePath.lastIndexOf("/") + 1;
    return `${slash ? `<span class="dir">${escapeHtml(filePath.slice(0, slash))}</span>` : ""}${escapeHtml(filePath.slice(slash))}`;
  };
  const paths = all
    .map(
      (one) =>
        `<li><a href="${filesUrl(name, one.path)}" title="${escapeHtml(one.path)}"${one === chosen ? ' aria-current="true"' : ""}><span class="mono">${split(one.path)}</span><span class="mono num">${formatSize(one.size)}</span></a></li>`,
    )
    .join("");
  const total = all.reduce((sum, one) => sum + one.size, 0);
  const back = `<a class="btn btn-ghost btn-sm back" href="${filesUrl(name)}">${icon("chevronLeft")}Files</a>`;
  const open = (label) => `href="${fileUrl(name, chosen.path)}" target="_blank" rel="noopener" aria-label="${label}"`;
  let head;
  let body;
  if (!chosen) {
    head = `${back}<span class="path mono">${split(wanted)}</span>`;
    body = empty("unlink", "No file at this path", `<span class="mono">${escapeHtml(wanted)}</span> is not in ${escapeHtml(name)}. Choose a file from the list.`);
  } else {
    const type = typeOf(target.real);
    const size = target.stat.size;
    const source = sourceOf(target.real, type, size);
    const copy = source === null ? "" : `<button class="btn btn-ghost btn-sm btn-icon" type="button" data-copy aria-label="Copy file" data-tip="Copy file">${icon("copy", 16, "copy")}${icon("check", 16, "done")}</button>`;
    head = `${back}<span class="path mono">${split(chosen.path)}</span><span class="size mono num">${formatSize(size)}</span><div class="file-actions">${copy}<a class="btn btn-ghost btn-sm btn-icon" ${open("Open file in new tab")} data-tip="Open file in new tab">${icon("open")}</a></div>`;
    if (type.startsWith("image/")) {
      body = `<div class="picture"><img src="${fileUrl(name, chosen.path)}" alt="${escapeHtml(chosen.name)}"${type === TYPES.svg ? ' class="vector"' : ""}></div>`;
    } else if (source !== null) {
      // Each line is shown without its ending and names the one it has
      // where that is not a line feed, so that Copy gives the file back as it
      // is. A file that ends in one has no line after it.
      const parts = source.split(/(\r\n?|\n)/);
      const named = { "\r\n": "crlf", "\r": "cr" };
      let lines = "";
      for (let i = 0; i < parts.length; i += 2) {
        const ending = parts[i + 1];
        if (i && ending === undefined && parts[i] === "") break;
        lines += `<span class="line"${ending === "\n" ? "" : ` data-ending="${named[ending] ?? "none"}"`}>${escapeHtml(parts[i])}</span>`;
      }
      body = `<pre class="src">${lines}</pre>`;
    } else {
      const why = isText(type) && size > SOURCE_LIMIT ? "It is too large to show here." : chosen.path === indexOf(artifact) ? "It plays under Preview." : "It has no source to show.";
      body = empty(fileIcon(target.real), escapeHtml(chosen.name), `${formatSize(size)}. ${why}`, `<a class="btn btn-outline" ${open("Open in new tab")}>${icon("open")}Open in new tab</a>`);
    }
  }
  const count = `${all.length} ${all.length === 1 ? "file" : "files"}`;
  sendPage(req, res, {
    ...page,
    main: `<main><div class="code" data-shows="${asked ? "file" : "paths"}"><aside class="files" aria-label="Files"><h2>Files</h2><ul>${paths}</ul><p><span>${count}</span><span class="mono num">${formatSize(total)}</span></p></aside><section class="file" aria-label="File"><div class="file-head">${head}</div><div class="file-body">${body}</div></section></div></main>`,
  });
}

// A name that is no artifact: said on a page to a browser that opens it, and
// plainly to anything else, such as a browser asking for a favicon.
function missing(req, res, name) {
  if (!/\btext\/html\b/i.test(req.headers.accept ?? "")) return notFound(req, res);
  sendPage(req, res, {
    title: "Not found",
    status: 404,
    bar: bar({ link: true }),
    main: `<main>${empty("unlink", "No artifact at this address", `<span class="mono">${escapeHtml(name)}</span> is not a folder in ${escapeHtml(served)}. It may have been renamed or deleted.`)}</main>`,
  });
}

// Serves a file of the artifact as it is, sandboxed like the frame, except
// markdown that a browser opens as a page, which comes back as a page that
// renders it. A folder serves its index.html.
function file(req, res, artifact, segments) {
  const isFolder = segments.at(-1) === "";
  if (isFolder) segments = segments.slice(0, -1);
  const target = resolve(artifact, segments);
  if (!target) return notFound(req, res);
  if (target.stat.isDirectory()) {
    if (!isFolder) return redirect(req, res, `${req.url.split("?", 1)[0]}/`);
    const index = resolve(artifact, [...segments, "index.html"]);
    return index?.stat.isFile() ? serveFile(req, res, index) : notFound(req, res);
  }
  if (isFolder || !target.stat.isFile()) return notFound(req, res);
  serveFile(req, res, target);
}

function serveFile(req, res, { real, stat }) {
  // A browser opening a page asks for HTML, and a fetch asks for anything, so
  // an artifact that fetches its own markdown still gets it raw.
  const markdown = /\.(md|markdown)$/i.test(real);
  const rendered = markdown && /\btext\/html\b/i.test(req.headers.accept ?? "");
  const headers = {
    "Content-Type": rendered ? TYPES.html : typeOf(real),
    "Content-Security-Policy": `sandbox ${SANDBOX}${req.url.endsWith("?preview") ? "; media-src 'none'; frame-src 'none'" : ""}`,
    "Cache-Control": "private, no-cache",
    "X-Content-Type-Options": "nosniff",
    ETag: `"${stat.size}-${Math.trunc(stat.mtimeMs)}${rendered ? `-page-${VERSION}` : ""}"`,
  };
  if (markdown) headers.Vary = "Accept";
  if (req.headers["if-none-match"] === headers.ETag) {
    res.writeHead(304, headers);
    return res.end();
  }
  if (rendered) return send(req, res, 200, headers, markdownPage(fs.readFileSync(real, "utf8")));
  stream(req, res, real, stat.size, headers);
}

// Markdown as a page, in the viewer's type and theme. Raw HTML in it renders
// too, as it would in an artifact's own page.
function markdownPage(text) {
  const source = JSON.stringify(text).replace(/</g, "\\u003c");
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<script>
// The frame shares the viewer's origin, and so the theme chosen in it.
const themed = () => {
  let theme = null;
  try { theme = localStorage.getItem("artifact-theme"); } catch {}
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
};
themed();
addEventListener("storage", themed);
${FONTS_SCRIPT}
</script>
<style>:root { color-scheme: light dark; --muted: light-dark(oklch(0.97 0 0), oklch(0.269 0 0)); --quiet: light-dark(oklch(0.556 0 0), oklch(0.708 0 0));
  --border: light-dark(oklch(0.922 0 0), oklch(1 0 0 / 10%)); }
:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"] { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; background: light-dark(oklch(1 0 0), oklch(0.145 0 0)); color: light-dark(oklch(0.145 0 0), oklch(0.985 0 0));
  font: 400 14px/1.7 "Inter", ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
main { max-width: 72ch; margin: 0 auto; padding: 40px 24px 80px; overflow-wrap: break-word; }
h1, h2, h3, h4 { margin: 1.8em 0 .5em; font-weight: 600; line-height: 1.3; letter-spacing: -.015em; text-wrap: balance; }
h1 { margin-top: 0; font-size: 24px; } h2 { font-size: 17px; } h3 { font-size: 15px; } h4 { font-size: 14px; }
p, ul, ol, blockquote, pre, table { margin: 0 0 1em; }
ul, ol { padding-left: 1.4em; } li { margin: .2em 0; } li::marker { color: var(--quiet); }
a { color: inherit; font-weight: 500; text-decoration: underline; text-underline-offset: 3px; }
img { max-width: 100%; border-radius: 14px; }
hr { height: 1px; margin: 2em 0; border: 0; background: var(--border); }
blockquote { padding-left: 1em; border-left: 2px solid var(--border); color: var(--quiet); }
code { padding: .15em .4em; border-radius: 6px; background: var(--muted); font: 500 .88em "Geist Mono", ui-monospace, "SF Mono", Menlo, monospace; }
pre { padding: 14px 16px; overflow: auto; border-radius: 18px; background: var(--muted); line-height: 1.6; } pre code { padding: 0; background: none; font-weight: 400; }
table { display: block; width: max-content; max-width: 100%; overflow-x: auto; border-collapse: collapse; font-size: 13px; }
th, td { padding: 6px 12px; border-bottom: 1px solid var(--border); } th { font-weight: 500; white-space: nowrap; } th:not([align]) { text-align: left; }
tr:last-child td { border-bottom: 0; }</style>
<script src="${MARKED.src}" integrity="${MARKED.integrity}" crossorigin="anonymous"></script>
</head><body><main><noscript><pre>${escapeHtml(text)}</pre></noscript></main>
<script>const main = document.querySelector("main");
if (typeof marked === "undefined") main.append(Object.assign(document.createElement("pre"), { textContent: ${source} }));
else main.innerHTML = marked.parse(${source});</script>
</body></html>`;
}

// The artifact's folder as a zip, built for each request and sent file by
// file. Entries are stored uncompressed under {name}/, with UTF-8 names.
function download(req, res, artifact) {
  const { name } = artifact;
  const files = contents(artifact).map((file) => ({ ...file, entry: Buffer.from(`${name}/${file.path}`) }));
  // Without ZIP64, a zip holds at most 65535 entries and 4 GiB.
  const size = files.reduce((sum, file) => sum + 30 + 16 + 46 + 2 * file.entry.length + file.size, 22);
  if (files.length > 0xffff || size > 0xffffffff) {
    return send(req, res, 413, { "Content-Type": TEXT }, "This artifact is too large to zip.");
  }
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  const utf8 = encodeURIComponent(name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  res.writeHead(200, {
    "Content-Type": "application/zip",
    "Content-Disposition": `attachment; filename="${ascii}.zip"; filename*=UTF-8''${utf8}.zip`,
    "Cache-Control": "private, no-cache",
  });
  if (req.method === "HEAD") return res.end();
  pipeline(Readable.from(zip(name, files)), res, () => {});
}

// Each file is streamed, as an artifact's videos can be larger than memory,
// so its checksum and size are only known after it: they follow it in a data
// descriptor (flag bit 3), and the central directory repeats them.
async function* zip(name, files) {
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

// Artifacts and their files ------------------------------------------------

// An artifact is a folder directly in one of the served folders, newest
// first, and a name in more than one is the artifact in the first. Hidden
// folders and symlinks are not artifacts. Each is { name, dir, base, mtime }:
// its folder, and the real path of the served folder that holds it.
function artifacts() {
  const found = new Map();
  for (const dir of dirs) {
    let entries, real;
    try {
      real = fs.realpathSync(dir);
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || !isArtifactName(entry.name) || found.has(entry.name)) continue;
      const folder = path.join(dir, entry.name);
      try {
        found.set(entry.name, { name: entry.name, dir: folder, base: real, mtime: fs.statSync(folder).mtimeMs });
      } catch {
        // Deleted since the folder was read.
      }
    }
  }
  return [...found.values()].sort((a, b) => b.mtime - a.mtime || byName(a.name, b.name));
}

function locate(name) {
  return artifacts().find((artifact) => artifact.name === name) ?? null;
}

function isArtifactName(name) {
  return isSegment(name) && !name.startsWith(".");
}

// A path segment from a URL must be a plain name: not empty, not . or .., and
// without slashes, backslashes or NUL. Together this rules out absolute paths.
function isSegment(segment) {
  return segment !== "" && segment !== "." && segment !== ".." && !/[/\\\0]/.test(segment);
}

// Maps segments to a path in the artifact's folder. Hidden files and folders are
// not served, as they are not listed. Symlinks are allowed only if they
// resolve to somewhere inside the served folder that holds the artifact.
function resolve(artifact, segments) {
  if (!segments.every((segment) => isSegment(segment) && !segment.startsWith("."))) return null;
  try {
    const real = fs.realpathSync(path.join(artifact.dir, ...segments));
    if (!within(real, artifact.base)) return null;
    return { real, stat: fs.statSync(real) };
  } catch {
    return null;
  }
}

// The artifact's files, as walk gives them.
function contents(artifact) {
  return walk(artifact.dir, artifact.base);
}

// The files of a folder and of the folders in it, those in folders first,
// each sorted by name. Hidden files are left out, and so are symlinks, except
// those to a file inside base, which the file route serves too. Symlinked
// folders are skipped, so there are no cycles.
function walk(dir, base, prefix = "") {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true }).filter((entry) => !entry.name.startsWith("."));
  } catch {
    return [];
  }
  const sorted = (filter) => entries.filter(filter).sort((a, b) => byName(a.name, b.name));
  const inFolders = sorted((entry) => entry.isDirectory()).flatMap((entry) => walk(path.join(dir, entry.name), base, `${prefix}${entry.name}/`));
  const isFile = (entry) => entry.isFile() || (entry.isSymbolicLink() && linksToFile(path.join(dir, entry.name), base));
  const files = sorted(isFile).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    try {
      const stat = fs.statSync(full);
      return [{ name: entry.name, path: prefix + entry.name, full, size: stat.size, mtime: stat.mtime }];
    } catch {
      // Deleted since the folder was read, or not readable.
      return [];
    }
  });
  return [...inFolders, ...files];
}

// Where a symlink leads is held to what its name would be: inside base, and
// not hidden.
function within(real, base) {
  return real.startsWith(base + path.sep) && path.relative(base, real).split(path.sep).every((segment) => !segment.startsWith("."));
}

function linksToFile(link, base) {
  try {
    const real = fs.realpathSync(link);
    return within(real, base) && fs.statSync(real).isFile();
  } catch {
    return false;
  }
}

function artifactUrl(name) {
  return `/${encodeURIComponent(name)}`;
}

function fileUrl(name, filePath) {
  return `/${encodeURIComponent(name)}/_/${filePath.split("/").map(encodeURIComponent).join("/")}`;
}

function filesUrl(name, filePath = "") {
  return `/${encodeURIComponent(name)}/files${filePath && "/"}${filePath.split("/").map(encodeURIComponent).join("/")}`;
}

// A file's type by its extension, and for one that is not listed, the type
// of anything.
function typeOf(file) {
  const extension = path.extname(file).slice(1).toLowerCase();
  return Object.hasOwn(TYPES, extension) ? TYPES[extension] : BINARY;
}

// Whether a file of this type is text. An SVG is shown as the image it is.
function isText(type) {
  return !type.startsWith("image/") && (type === TEXT || /^text\/|json|xml|javascript/.test(type));
}

// A file's source: its text when its type is text, and when its type is not
// listed, such as a Makefile's or a script's, its text when it reads as text.
// Null for anything else, and for a file too large to show.
function sourceOf(file, type, size) {
  const known = isText(type);
  if (size > SOURCE_LIMIT || !(known || type === BINARY)) return null;
  try {
    const text = new TextDecoder("utf-8", { fatal: !known }).decode(fs.readFileSync(file));
    return known || !text.includes("\0") ? text : null;
  } catch {
    return null;
  }
}

function fileIcon(name) {
  const type = typeOf(name);
  if (type === TEXT) return "fileText";
  return isText(type) ? "fileCode" : "file";
}

// Markup -------------------------------------------------------------------

function sendPage(req, res, { title, bar, menus = "", main, status = 200 }) {
  const nonce = randomBytes(16).toString("base64");
  const choice = (value, label) => `<button type="button" role="menuitemradio" name="theme" value="${value}">${label}${icon("check")}</button>`;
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
${bar}
<div id="theme" class="menu" role="menu" aria-label="Theme" popover>${choice("auto", "Auto")}${choice("light", "Light")}${choice("dark", "Dark")}</div>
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
    "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self'; frame-src 'self'; media-src 'self'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'`,
  }, html);
}

// The one bar, on every page. At its left the served folders, which lead
// home from any other page, then what the page adds; at its right the
// page's own controls and the theme.
function bar({ link = false, crumb = "", tools = "" } = {}) {
  const path = `title="${escapeHtml(served)}"><bdi>${escapeHtml(served)}</bdi>`;
  const directory = link ? `<a class="directory mono" href="/" ${path}</a>` : `<span class="directory mono" ${path}</span>`;
  const rest = crumb ? `<li aria-hidden="true">${icon("chevronRight", 14)}</li><li>${crumb}</li>` : "";
  const theme = `<button class="btn btn-ghost btn-icon mode" type="button" popovertarget="theme" aria-label="Theme" data-tip="Theme">${icon("sun", 16, "sun")}${icon("moon", 16, "moon")}</button>`;
  return `<header class="bar"><ol class="crumbs" aria-label="Breadcrumb"><li>${directory}</li>${rest}</ol><div class="bar-end">${tools}${theme}</div></header>`;
}

// An artifact's bar: its name, which opens the switcher, and the choice
// between its preview and its files. Without an index there is no preview.
function artifactBar(artifact, tab) {
  const name = escapeHtml(artifact.name);
  const current = (which) => (which === tab ? ' aria-current="page"' : "");
  const crumb = `<button class="switcher" type="button" popovertarget="group" aria-label="${name}, switch artifact"><span>${name}</span>${icon("chevronDown")}</button>`;
  const preview = indexOf(artifact)
    ? `<a class="toggle" href="${artifactUrl(artifact.name)}"${current("preview")} aria-label="Preview" data-tip="Preview">${icon("box")}</a>`
    : `<span class="toggle" tabindex="0" role="link" aria-disabled="true" aria-label="Preview" data-tip="No index file to preview">${icon("box")}</span>`;
  const files = `<a class="toggle" href="${filesUrl(artifact.name)}"${current("files")} aria-label="Files" data-tip="Files">${icon("folder")}</a>`;
  return bar({ link: true, crumb, tools: `<div class="toggle-group" role="group" aria-label="Show">${preview}${files}</div>` });
}

// Every artifact under a filter, with the one in view marked.
function switcher(current) {
  const options = artifacts()
    .map(({ name }) => `<a class="option" href="${artifactUrl(name)}" data-name="${escapeHtml(name)}"${name === current ? ' aria-current="true"' : ""}><span>${escapeHtml(name)}</span>${icon("check")}</a>`)
    .join("");
  return `<div id="group" class="combo" aria-label="Artifacts" popover><div class="input-group">${icon("search")}<input placeholder="Filter artifacts" aria-label="Filter artifacts" autocomplete="off" spellcheck="false"></div><div class="combo-list">${options}</div><p class="combo-empty" hidden>No artifacts match.</p></div>`;
}

// A page or a pane with nothing to show, which says what belongs there. The
// title and the text are HTML.
function empty(name, title, text, actions = "") {
  return `<div class="empty"><div>${icon(name, 20)}</div><h1>${title}</h1><p>${text}</p>${actions}</div>`;
}

function icon(name, size = 16, className = "") {
  return `<svg${className ? ` class="${className}"` : ""} width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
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
    Location: location + (query < 0 ? "" : req.url.slice(query)),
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

// Zip stores times as MS-DOS date and time, local time, from 1980 on.
function dosTime(date) {
  const year = Math.max(date.getFullYear(), 1980);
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
