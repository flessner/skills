#!/usr/bin/env node
// Serves folders of artifacts under the viewer's toolbar.
//
//   node serve.mjs [--host] [--password <password>] --port <port> <folder>...
//
// It answers on the port given, on localhost and on the machine's Tailscale
// address, and with --host on every address. While the port is in use, it
// waits for it. A folder may not exist yet.
// Each folder in them is an artifact, and a name in more than one is the
// artifact in the first. Its page shows the first it has of index.mp4, as a
// video, and index.html or index.md, in a frame below the toolbar; a folder
// with none of them shows its files.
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

const USAGE = "Usage: node serve.mjs [--host] [--password <password>] --port <port> <folder>...";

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
if (!args.length || args.includes("") || port === undefined) fail(USAGE);
if (!Number.isInteger(port) || port < 1 || port > 65535) fail("--port takes a port number from 1 to 65535.");
if (password === "") fail("--password takes a password that is not empty.");
const SESSION_SECONDS = 90 * 24 * 60 * 60;
// Browsers share cookies between the ports of a host, so each viewer has its
// own name for its cookie.
const COOKIE = `artifact-${port}`;

// The folders, in the order given. One that does not exist yet is served
// from the moment it does.
const dirs = [...new Set(args.map((arg) => path.resolve(arg)))];
const served = dirs.map(shown).join(", ");
// The project, for the toolbar: the first git repository that holds one of
// the folders, as org/folder (the last two parts of its path), or else the
// first folder.
const project = dirs.map(repository).find(Boolean);
const folder = path.basename(project ?? dirs[0]);
const repo = project ? `${path.basename(path.dirname(project))}/${folder}` : shown(dirs[0]);
const SANDBOX = "allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads";
const TEXT = "text/plain; charset=utf-8";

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
  check: '<path d="M20 6 9 17l-5-5" />',
  chevron: '<path d="m6 9 6 6 6-6" />',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" />',
  search: '<circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />',
  more: '<circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" />',
  house: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />',
  shapes: '<path d="M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z" /><rect x="3" y="14" width="7" height="7" rx="1" /><circle cx="17.5" cy="17.5" r="3.5" />',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" />',
  fileText: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" />',
  fileCode: '<path d="M10 12.5 8 15l2 2.5" /><path d="m14 12.5 2 2.5-2 2.5" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z" />',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />',
};

// The viewer's own version, which the pages it makes of markdown change with.
const VERSION = createHash("sha256").update(fs.readFileSync(import.meta.filename)).digest("base64url").slice(0, 8);
// Renders markdown in the page that a .md file comes back as.
const MARKED = { src: "https://cdn.jsdelivr.net/npm/marked@18.4.0/lib/marked.umd.js", integrity: "sha384-q0Ed2cIgG59L08dbSZaVh5GSCi24H034ZHkNOQP6BLSNbmwkJR1wgtdzhmCWOcQy" };

// Runs before the page paints, so the saved choices apply without a flash.
const HEAD_SCRIPT = `try {
  const theme = localStorage.getItem("artifact-theme");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
  if (localStorage.getItem("artifact-files") === "list") document.documentElement.dataset.files = "list";
  if (localStorage.getItem("artifact-view") === "list") document.documentElement.dataset.view = "list";
} catch {}`;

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

// Choices: theme and files in the ⋯ menu, gallery or list on the homepage.
// Each is saved in this browser; the defaults are saved as nothing.
const root = document.documentElement;
const choices = document.querySelectorAll("button[name][value]");
const defaults = { theme: "auto", files: "tree", view: "grid" };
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
      if (fallback) localStorage.removeItem("artifact-" + name);
      else localStorage.setItem("artifact-" + name, value);
    } catch {}
    check();
  });
}

// Menus open 6px below the bar, lined up with the button that opened them.
let opener = null;
addEventListener("click", (event) => {
  opener = event.target.closest("[popovertarget]") || opener;
}, true);
for (const menu of document.querySelectorAll(".menu")) {
  menu.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "open" || !opener) return;
    const box = opener.getBoundingClientRect();
    const right = box.left + box.width / 2 > innerWidth / 2;
    menu.style.top = document.querySelector(".bar").getBoundingClientRect().bottom + 6 + "px";
    menu.style.left = right ? "auto" : Math.max(8, box.left) + "px";
    menu.style.right = right ? Math.max(8, innerWidth - box.right) + "px" : "auto";
  });
}

// Each preview on the homepage draws its artifact at 1280 by 800 and scales
// it down to the frame.
const fit = new ResizeObserver((entries) => {
  for (const entry of entries) entry.target.style.setProperty("--scale", entry.contentRect.width / 1280);
});
for (const frame of document.querySelectorAll(".frame")) fit.observe(frame);

// The filter on the homepage narrows the gallery by name as you type. The
// search button, / or Ctrl K opens it, Enter opens the first match, Escape
// clears and closes it.
const find = document.querySelector(".find");
if (find) {
  const input = find.querySelector("input");
  const button = find.querySelector("button");
  const works = [...document.querySelectorAll(".work")];
  const none = document.querySelector(".no-match");
  const apply = () => {
    const query = input.value.trim().toLowerCase();
    for (const work of works) work.hidden = !work.dataset.name.toLowerCase().includes(query);
    none.hidden = works.some((work) => !work.hidden);
  };
  const open = () => {
    find.dataset.open = "";
    input.focus();
  };
  const close = () => {
    input.value = "";
    apply();
    delete find.dataset.open;
  };
  // Keeps the focus in the field, so a click on the button closes it.
  button.addEventListener("pointerdown", (event) => event.preventDefault());
  button.addEventListener("click", () => ("open" in find.dataset ? close() : open()));
  input.addEventListener("input", apply);
  input.addEventListener("blur", () => {
    if (!input.value) delete find.dataset.open;
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      close();
      button.focus();
    }
    const first = works.find((work) => !work.hidden);
    if (event.key === "Enter" && first) location.href = first.querySelector("a").href;
  });
  addEventListener("keydown", (event) => {
    if (event.target.closest("input, textarea, select, [contenteditable]")) return;
    if (event.key === "/" || (event.key === "k" && (event.ctrlKey || event.metaKey))) {
      event.preventDefault();
      open();
    }
  });
}`;

// Chromium prerenders the page behind a link in the title menu or on the
// homepage while it is hovered. Other browsers ignore this.
const SPECULATION = JSON.stringify({
  prerender: [{ where: { selector_matches: "#group a:not([aria-current]), .placard a" }, eagerness: "moderate" }],
});

const CSS = `:root { color-scheme: light dark;
  --wall: light-dark(#ffffff, #141414); --tint: light-dark(#f5f5f5, #1c1c1c); --text: light-dark(#141414, #f0f0f0);
  --muted: light-dark(#636363, #a8a8a8); --line: light-dark(#c2c2c2, #454545); --hover: light-dark(#e9e9e9, #282828);
  --menu: light-dark(#ffffff, #1f1f1f); --accent: light-dark(#2563eb, #60a5fa);
  --bar: var(--tint); --page: var(--tint); }
:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"] { color-scheme: dark; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
html, body { margin: 0; height: 100%; }
body { display: flex; flex-direction: column; background: var(--page); color: var(--text); font: 13px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
svg { flex: none; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
a:focus-visible, button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.bar { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 12px; height: 40px; padding: 0 8px;
  background: var(--bar); border-bottom: 1px solid var(--line); }
.bar .group { display: flex; align-items: center; gap: 2px; min-width: 0; }
.bar .end { flex: none; }
.button { all: unset; display: flex; flex: none; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 6px;
  color: var(--muted); cursor: pointer; }
a.button:hover, button.button:hover, body:has(#more:popover-open) [popovertarget="more"] { background: var(--hover); color: var(--text); }
.button.labelled { gap: 6px; width: auto; padding: 0 8px 0 6px; font-size: 13px; }
.here { cursor: default; }
.crumb { padding: 0 8px; overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.title { all: unset; display: flex; align-items: center; gap: 6px; min-width: 0; height: 28px; padding: 0 6px 0 8px; border-radius: 6px;
  font-weight: 500; cursor: pointer; }
.title span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.title svg { color: var(--muted); }
.title:hover, body:has(#group:popover-open) .title { background: var(--hover); }
body:has(#group:popover-open) .title svg { transform: rotate(180deg); }
.find { display: flex; align-items: center; gap: 4px; }
.find input { display: none; width: min(240px, 40vw); height: 28px; margin: 0; padding: 0 8px; border: 1px solid var(--line); border-radius: 6px;
  background: var(--wall); color: var(--text); font: inherit; outline: none; appearance: none; }
.find[data-open] input { display: block; }
.find input:focus { border-color: var(--muted); }
.find input::placeholder { color: var(--muted); opacity: 1; }
.menu { position: fixed; inset: auto; margin: 0; padding: 4px; min-width: 180px; max-height: calc(100vh - 64px); overflow: auto;
  border: 1px solid var(--line); border-radius: 8px; background: var(--menu); color: var(--text);
  box-shadow: 0 8px 24px light-dark(rgb(0 0 0 / .08), rgb(0 0 0 / .4)); }
.menu p { margin: 6px 8px 4px; font-size: 12px; color: var(--muted); }
.menu p:not(:first-child) { margin: 6px -4px 4px; padding: 10px 12px 0; border-top: 1px solid var(--line); }
.menu a, .menu button { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 8px; width: 100%; height: 28px; padding: 0 8px;
  border-radius: 5px; cursor: pointer; }
.menu a:hover, .menu button:hover, .menu a:focus-visible, .menu button:focus-visible { background: var(--hover); outline: none; }
.menu span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.menu svg { visibility: hidden; }
.menu [aria-current] svg, .menu [aria-checked="true"] svg { visibility: visible; }
#group { max-width: min(360px, calc(100vw - 16px)); }
main { flex: 1; min-height: 0; }
.stage { display: flex; }
.page { flex: 1; width: 100%; border: 0; background: Canvas; }
.video { flex: 1; width: 100%; min-width: 0; min-height: 0; background: #000; object-fit: contain; }
.login { display: grid; place-items: center; padding: 20px; }
.login form { display: flex; flex-direction: column; gap: 8px; width: min(280px, 100%); }
.login input { height: 32px; margin: 0; padding: 0 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--wall); color: var(--text);
  font: inherit; outline: none; appearance: none; }
.login input:focus { border-color: var(--muted); }
.login button { all: unset; height: 32px; border-radius: 6px; background: var(--text); color: var(--wall); font-weight: 500; text-align: center; cursor: pointer; }
.login button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.login p { margin: 0; color: var(--muted); font-size: 12px; }
.wall { overflow: auto; padding: 20px; }
.works { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr)); gap: 20px 16px; max-width: 1440px; margin: 0 auto;
  padding: 0; list-style: none; }
.work { position: relative; min-width: 0; }
.frame { position: relative; aspect-ratio: 16 / 10; overflow: hidden; border: 1px solid var(--line); background: var(--wall); }
.work:has(a:focus-visible) .frame { outline: 2px solid var(--accent); outline-offset: 2px; }
.frame iframe { position: absolute; top: 0; left: 0; width: 1280px; height: 800px; border: 0; transform-origin: 0 0; scale: var(--scale, .2);
  pointer-events: none; background: Canvas; }
.frame video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; background: #000; }
.frame .shapes { position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); }
.placard { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-top: 8px; }
.placard a { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); text-decoration: none; font-weight: 500; }
.work:hover .placard a, .placard a:focus-visible { color: var(--text); }
.work:hover .frame { border-color: var(--muted); }
.placard a:focus-visible { outline: none; }
.placard a::after { content: ""; position: absolute; inset: 0; }
.meta { flex: none; color: var(--muted); font-size: 12px; }
:root[data-view="list"] .works { display: block; max-width: 880px; }
:root[data-view="list"] .work { display: flex; align-items: center; gap: 16px; padding: 8px; border-bottom: 1px solid var(--line); }
:root[data-view="list"] .work:first-child { border-top: 1px solid var(--line); }
:root[data-view="list"] .work:hover { background: var(--hover); }
:root[data-view="list"] .frame { flex: none; width: 96px; }
:root[data-view="list"] .placard { flex: 1; margin: 0; }
.wall .empty { max-width: 1440px; margin: 0 auto; color: var(--muted); }
:root[data-view="list"] .wall .empty { max-width: 880px; }
.files { overflow: auto; color: var(--text); }
.files > div { max-width: 760px; margin: 0 auto; padding: 32px 16px 64px; }
.files h1 { margin: 0 8px 16px; font-size: 20px; font-weight: 500; line-height: 1.25; overflow-wrap: anywhere; }
:root[data-files="list"] .files .tree, :root:not([data-files="list"]) .files .list { display: none; }
.files ul { margin: 0; padding: 0; list-style: none; }
.files ul ul { position: relative; padding-left: 22px; }
.files ul ul::before { content: ""; position: absolute; top: 0; bottom: 6px; left: 15.5px; width: 1px; background: var(--line); }
.files .row { display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; align-items: center; gap: 10px; height: 32px; padding: 0 8px;
  border-radius: 4px; color: inherit; text-decoration: none; }
.files a:hover { background: var(--hover); }
.files .row svg { color: var(--muted); }
.files .list .row { grid-template-columns: minmax(0, 1fr) auto; }
.files .dir { color: var(--muted); }
.files .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.files .size { color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
.files .total { display: flex; justify-content: space-between; margin: 6px 0 0; padding: 10px 8px 0; border-top: 1px solid var(--line);
  font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
@media (max-width: 640px) {
  .wall { padding: 12px; }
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

// /                the homepage, a wall of the artifacts with previews
// /{name}          an artifact under the toolbar
// /{name}/_/{path} the artifact's files
// /{name}.zip      the artifact as a zip
// /login           with --password, the form that asks for it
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
    return notFound(req, res);
  }
  const artifact = locate(first);
  if (!artifact) return notFound(req, res);
  if (segments.length === 2 && second === "") return redirect(req, res, target.slice(0, -1));
  if (second === "_") return file(req, res, artifact, rest);
  notFound(req, res);
}

function home(req, res) {
  const all = artifacts();
  const works = all
    .map((artifact) => {
      const { name } = artifact;
      const index = indexOf(artifact);
      const count = flatten(contents(artifact)).length;
      // Previews only run scripts: no dialogs, popups or downloads on the homepage.
      const preview = !index
        ? `<span class="shapes">${icon("shapes", 24)}</span>`
        : index === "index.mp4"
          ? `<video src="${fileUrl(name, index)}#t=0.1" muted playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video>`
          : `<iframe src="${fileUrl(name, index)}" sandbox="allow-same-origin allow-scripts" loading="lazy" tabindex="-1" aria-hidden="true"></iframe>`;
      return `<li class="work" data-name="${escapeHtml(name)}"><div class="frame">${preview}</div><div class="placard"><a href="${artifactUrl(name)}">${escapeHtml(name)}</a><span class="meta">${count} ${count === 1 ? "file" : "files"}</span></div></li>`;
    })
    .join("");
  const wall = all.length
    ? `<ul class="works">${works}</ul><p class="empty no-match" hidden>No artifacts match.</p>`
    : `<p class="empty">No artifacts yet. Each folder in ${escapeHtml(served)} appears here.</p>`;
  const find = all.length
    ? `<div class="find"><input placeholder="Filter artifacts" aria-label="Filter artifacts" autocomplete="off" spellcheck="false"><button class="button" type="button" aria-label="Filter artifacts" title="Filter artifacts  /">${icon("search")}</button></div>`
    : "";
  sendPage(req, res, {
    title: repo,
    bar: `<div class="group" title="${escapeHtml(repo)}"><span class="button here">${icon("folder")}</span><span class="crumb">${escapeHtml(folder)}</span></div><div class="group end">${find}${moreButton()}</div>`,
    menus: moreMenu({ view: true }),
    main: `<main class="wall">${wall}</main>`,
  });
}

function show(req, res, artifact) {
  const { name } = artifact;
  const index = indexOf(artifact);
  const members = artifacts()
    .map(({ name: other }) => `<a href="${artifactUrl(other)}"${other === name ? ' aria-current="true"' : ""}><span>${escapeHtml(other)}</span>${icon("check", 14)}</a>`)
    .join("");
  const main = !index
    ? fileView(artifact)
    : index === "index.mp4"
      ? `<main class="stage"><video class="video" src="${fileUrl(name, index)}" controls playsinline preload="metadata"></video></main>`
      : `<main class="stage"><iframe class="page" src="${fileUrl(name, index)}" title="${escapeHtml(name)}" sandbox="${SANDBOX}" allow="fullscreen; clipboard-write"></iframe></main>`;
  sendPage(req, res, {
    title: name,
    bar: `<div class="group"><a class="button" href="/" aria-label="All artifacts in ${escapeHtml(folder)}" title="${escapeHtml(repo)}">${icon("house")}</a><button class="title" type="button" popovertarget="group" title="Artifacts in ${escapeHtml(repo)}"><span>${escapeHtml(name)}</span>${icon("chevron", 14)}</button></div><div class="group end"><a class="button labelled" href="${artifactUrl(name)}.zip" download title="Download the artifact as a zip">${icon("download")}<span>Download</span></a>${moreButton()}</div>`,
    menus: `<div id="group" class="menu" popover>${members}</div>${moreMenu({ files: !index })}`,
    main,
  });
}

// What an artifact's page shows: the first file it has of these, or null for
// its files.
function indexOf(artifact) {
  return ["index.mp4", "index.html", "index.md"].find((name) => resolve(artifact, [name])?.stat.isFile()) ?? null;
}

function fileView(artifact) {
  const { name } = artifact;
  const nodes = contents(artifact);
  const files = flatten(nodes);
  const total = files.reduce((sum, file) => sum + file.size, 0);
  const link = (file, inner) =>
    `<a class="row" href="${fileUrl(name, file.path)}" target="_blank" rel="noopener">${inner}<span class="size">${formatSize(file.size)}</span></a>`;
  const tree = (level) =>
    level
      .map((node) =>
        node.children
          ? `<li><span class="row">${icon("folder")}<span class="name">${escapeHtml(node.name)}</span></span><ul>${tree(node.children)}</ul></li>`
          : `<li>${link(node, `${icon(fileIcon(node.name))}<span class="name">${escapeHtml(node.name)}</span>`)}</li>`,
      )
      .join("");
  const list = files
    .map((file) => {
      const slash = file.path.lastIndexOf("/");
      const dir = slash < 0 ? "" : `<span class="dir">${escapeHtml(file.path.slice(0, slash + 1))}</span>`;
      return `<li>${link(file, `<span class="name">${dir}${escapeHtml(file.name)}</span>`)}</li>`;
    })
    .join("");
  const count = `${files.length} ${files.length === 1 ? "file" : "files"}`;
  return `<main class="files"><div><h1>${escapeHtml(name)}</h1><ul class="tree">${tree(nodes)}</ul><ul class="list">${list}</ul><p class="total"><span>${count}</span><span>${formatSize(total)}</span></p></div></main>`;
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
    "Content-Security-Policy": `sandbox ${SANDBOX}`,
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

// Markdown as a page. Raw HTML in it renders too, as it would in an
// artifact's own page.
function markdownPage(text) {
  const source = JSON.stringify(text).replace(/</g, "\\u003c");
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>:root { color-scheme: light dark; } body { margin: 0; background: Canvas; font: 16px/1.6 system-ui, sans-serif; }
main { max-width: 68ch; margin: 0 auto; padding: 32px 24px 64px; } h1, h2, h3 { line-height: 1.25; } img { max-width: 100%; }
blockquote { margin: 0; padding-left: 1em; border-left: 3px solid color-mix(in srgb, CanvasText 25%, transparent); }
pre { overflow: auto; } table { border-collapse: collapse; } td, th { padding: 4px 8px; border: 1px solid color-mix(in srgb, CanvasText 20%, transparent); }</style>
<script src="${MARKED.src}" integrity="${MARKED.integrity}" crossorigin="anonymous"></script>
</head><body><main></main>
<script>const main = document.querySelector("main");
if (typeof marked === "undefined") main.append(Object.assign(document.createElement("pre"), { textContent: ${source} }));
else main.innerHTML = marked.parse(${source});</script>
</body></html>`;
}

// The artifact's folder as a zip, built for each request and sent file by
// file. Entries are stored uncompressed under {name}/, with UTF-8 names.
function download(req, res, artifact) {
  const { name } = artifact;
  const files = flatten(contents(artifact)).map((file) => ({ ...file, entry: Buffer.from(`${name}/${file.path}`) }));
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

// The files of a folder, folders first, each sorted by name. Hidden files are
// left out, and so are symlinks, except those to a file inside base, which
// the file route serves too. Symlinked folders are skipped, so there are no
// cycles, and so are folders with no files left in them.
function walk(dir, base, prefix = "") {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true }).filter((entry) => !entry.name.startsWith("."));
  } catch {
    return [];
  }
  const sorted = (filter) => entries.filter(filter).sort((a, b) => byName(a.name, b.name));
  const folders = sorted((entry) => entry.isDirectory())
    .map((entry) => ({ name: entry.name, children: walk(path.join(dir, entry.name), base, `${prefix}${entry.name}/`) }))
    .filter((folder) => folder.children.length);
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
  return [...folders, ...files];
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

function flatten(nodes) {
  return nodes.flatMap((node) => (node.children ? flatten(node.children) : [node]));
}

function artifactUrl(name) {
  return `/${encodeURIComponent(name)}`;
}

function fileUrl(name, filePath) {
  return `/${encodeURIComponent(name)}/_/${filePath.split("/").map(encodeURIComponent).join("/")}`;
}

function typeOf(file) {
  return TYPES[path.extname(file).slice(1).toLowerCase()] ?? "application/octet-stream";
}

function fileIcon(name) {
  const type = typeOf(name);
  if (type.startsWith("image/")) return "image";
  if (type === TEXT) return "fileText";
  if (/^text\/|json|xml|javascript/.test(type)) return "fileCode";
  return "file";
}

// Login --------------------------------------------------------------------

// The form, which goes on to next once the password is right. A wrong one is
// answered after a second, which slows guessing it.
function loginPage(req, res, next, status = 200, wrong = false) {
  if (status === 200 && verify(cookie(req))) return redirect(req, res, "/");
  sendPage(req, res, {
    title: "Password",
    status,
    form: true,
    bar: `<div class="group"><span class="button here">${icon("lock")}</span><span class="crumb">Password</span></div>`,
    main: `<main class="login"><form method="post" action="/login"><input type="hidden" name="next" value="${escapeHtml(next)}"><input type="password" name="password" placeholder="Password" aria-label="Password" autocomplete="current-password" required autofocus>${wrong ? "<p>That password is wrong.</p>" : ""}<button type="submit">Open</button></form></main>`,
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
    const digest = (text) => createHash("sha256").update(text).digest();
    if (!timingSafeEqual(digest(form.get("password") ?? ""), digest(password))) {
      return setTimeout(() => loginPage(req, res, next, 401, true), 1000);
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
  const [expiry, given] = token.split(".");
  if (!/^\d+$/.test(expiry ?? "") || Number(expiry) < Date.now() / 1000 || !given) return false;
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

function sendPage(req, res, { title, bar, menus = "", main, status = 200, form = false }) {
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
<header class="bar">${bar}</header>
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
    "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'; media-src 'self'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action ${form ? "'self'" : "'none'"}`,
  }, html);
}

function moreButton() {
  return `<button class="button" type="button" popovertarget="more" aria-label="More" title="More">${icon("more")}</button>`;
}

// The ⋯ menu: View on the homepage, Files on a file view, Theme everywhere.
function moreMenu({ view = false, files = false } = {}) {
  const choice = (name, value, label) =>
    `<button type="button" role="menuitemradio" name="${name}" value="${value}"><span>${label}</span>${icon("check", 14)}</button>`;
  const views = view ? `<p>View</p>${choice("view", "grid", "Gallery")}${choice("view", "list", "List")}` : "";
  const fileViews = files ? `<p>Files</p>${choice("files", "tree", "Tree")}${choice("files", "list", "List")}` : "";
  return `<div id="more" class="menu" role="menu" popover>${views}${fileViews}<p>Theme</p>${choice("theme", "auto", "Auto")}${choice("theme", "light", "Light")}${choice("theme", "dark", "Dark")}</div>`;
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

// The git repository that holds the folder, or null.
function repository(dir) {
  for (let at = dir; ; at = path.dirname(at)) {
    if (fs.existsSync(path.join(at, ".git"))) return at;
    if (at === path.dirname(at)) return null;
  }
}

function shown(p) {
  const home = os.homedir();
  return p === home || p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
