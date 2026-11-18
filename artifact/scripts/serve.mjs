#!/usr/bin/env node
// Serves folders of artifacts under the viewer's toolbar.
//
//   node serve.mjs [--host] <folder>...
//
// It answers on localhost and on the machine's Tailscale address, and with
// --host on every address. A folder may not exist yet.
// Each folder in them is an artifact, and a name in more than one is the
// artifact in the first. Its index.html is shown in a sandboxed frame below
// the toolbar; a folder without one shows its files.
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

// --host opens the viewer to every device on the network.
const exposed = process.argv.includes("--host");
const args = process.argv.slice(2).filter((arg) => arg !== "--host");
if (!args.length) fail("Usage: node serve.mjs [--host] <folder>...");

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
// Answered at /_/id, so a second run can tell the server for these folders
// from any other program on the port.
// --host is part of it: a viewer open to the network is another viewer.
const key = [...dirs, ...(exposed ? ["--host"] : [])].join("\n");
const id = createHash("sha256").update(key).digest("hex");

// Ports 20000–20999 sit below where Linux picks ports for outgoing
// connections (32768) and clear of common dev-tool ports.
const PORTS = 1000;
const FIRST_PORT = 20000;
const HOME_PORT = FIRST_PORT + (zlib.crc32(key) % PORTS);

const SANDBOX = "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads";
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
};

// Appended to HTML that the frame loads: links that leave the artifact open
// in a new tab instead of inside the frame.
const FRAME_SCRIPT = `addEventListener("click", (event) => {
  const link = event.target instanceof Element && event.target.closest("a[href]");
  if (!link || link.hasAttribute("target")) return;
  const url = new URL(link.getAttribute("href"), document.baseURI);
  if (url.protocol === "javascript:") return;
  const base = location.pathname.split("/", 3).join("/") + "/";
  if (url.host !== location.host || url.protocol !== location.protocol || !url.pathname.startsWith(base)) {
    link.setAttribute("target", "_blank");
  }
}, true);`;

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
.wall { overflow: auto; padding: 20px; }
.works { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr)); gap: 20px 16px; max-width: 1440px; margin: 0 auto;
  padding: 0; list-style: none; }
.work { position: relative; min-width: 0; }
.frame { position: relative; aspect-ratio: 16 / 10; overflow: hidden; border: 1px solid var(--line); background: var(--wall); }
.work:has(a:focus-visible) .frame { outline: 2px solid var(--accent); outline-offset: 2px; }
.frame iframe { position: absolute; top: 0; left: 0; width: 1280px; height: 800px; border: 0; transform-origin: 0 0; scale: var(--scale, .2);
  pointer-events: none; background: Canvas; }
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

// Starts on this folder's own port. When that port is taken by the viewer
// for the same folder, in another session, waits for it instead; when it is
// taken by anything else, moves on to the next port.
async function start() {
  for (let i = 0; i < PORTS; i++) {
    const port = FIRST_PORT + ((HOME_PORT - FIRST_PORT + i) % PORTS);
    try {
      await listen(port);
    } catch (error) {
      if (error.code !== "EADDRINUSE") fail(`Can't listen on port ${port}: ${error.message}`);
      if (await occupant(port)) return standby(port);
      continue;
    }
    console.log(`Serving ${served} at:\n${links(port)}`);
    return;
  }
  fail(`Every port from ${FIRST_PORT} to ${FIRST_PORT + PORTS - 1} is in use.`);
}

function standby(port) {
  console.log(`Another session is serving ${served} at:\n${links(port)}\nThis session takes over when it ends.`);
  const retry = async () => {
    try {
      await listen(port);
      console.log("\nThe other session ended, serving from here now.");
    } catch (error) {
      if (error.code !== "EADDRINUSE") fail(`Can't listen on port ${port}: ${error.message}`);
      if (await occupant(port)) setTimeout(retry, 1000);
      // Another program took the port in between: look for one again.
      else start();
    }
  };
  setTimeout(retry, 1000);
}

// Listens on every host, or on none: a port that is taken on one of them is
// given up on the others too.
async function listen(port) {
  try {
    for (const [i, host] of hosts.entries()) await listenOn(servers[i], port, host);
  } catch (error) {
    for (const server of servers) if (server.listening) await new Promise((done) => server.close(done));
    throw error;
  }
}

function listenOn(server, port, host) {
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

// Asks the program on the port whether it is the viewer for this folder.
async function occupant(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/_/id`, { signal: AbortSignal.timeout(1000) });
    return response.ok && (await response.text()) === id;
  } catch {
    return false;
  }
}

// The tailnet link comes first: it is the one that also opens on the user's
// other devices.
function links(port) {
  const network = Object.values(os.networkInterfaces())
    .flat()
    .filter((address) => address.family === "IPv4" && !address.internal && !tailnet?.ips.includes(address.address))
    .map((address) => address.address);
  return [...(tailnet ? [tailnet.name] : []), "localhost", ...(exposed ? network : [])].map((host) => `- http://${host}:${port}/`).join("\n");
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

// /               the homepage, a wall of the artifacts with previews
// /{name}         an artifact under the toolbar
// /{name}/_/{path} the artifact's files
// /{name}.zip     the artifact as a zip
// /_/id           the id that tells this server apart from other programs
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
  if (first === "_") return own(req, res, segments.slice(1));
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
      const index = resolve(artifact, ["index.html"]);
      const count = flatten(contents(artifact)).length;
      // Previews only run scripts: no dialogs, popups or downloads on the homepage.
      const preview = index?.stat.isFile()
        ? `<iframe src="${artifactUrl(name)}/_/index.html" sandbox="allow-scripts" loading="lazy" tabindex="-1" aria-hidden="true"></iframe>`
        : `<span class="shapes">${icon("shapes", 24)}</span>`;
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
  const index = resolve(artifact, ["index.html"]);
  const framed = Boolean(index?.stat.isFile());
  const members = artifacts()
    .map(({ name: other }) => `<a href="${artifactUrl(other)}"${other === name ? ' aria-current="true"' : ""}><span>${escapeHtml(other)}</span>${icon("check", 14)}</a>`)
    .join("");
  const frame = `<main class="stage"><iframe class="page" src="${artifactUrl(name)}/_/index.html" title="${escapeHtml(name)}" sandbox="${SANDBOX}" allow="fullscreen; clipboard-write"></iframe></main>`;
  sendPage(req, res, {
    title: name,
    bar: `<div class="group"><a class="button" href="/" aria-label="All artifacts in ${escapeHtml(folder)}" title="${escapeHtml(repo)}">${icon("house")}</a><button class="title" type="button" popovertarget="group" title="Artifacts in ${escapeHtml(repo)}"><span>${escapeHtml(name)}</span>${icon("chevron", 14)}</button></div><div class="group end"><a class="button" href="${artifactUrl(name)}.zip" download aria-label="Download" title="Download">${icon("download")}</a>${moreButton()}</div>`,
    menus: `<div id="group" class="menu" popover>${members}</div>${moreMenu({ files: !framed })}`,
    main: framed ? frame : fileView(artifact),
  });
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

// Serves a file of the artifact as it is, sandboxed like the frame. HTML that
// the frame loads gets FRAME_SCRIPT. A folder serves its index.html.
function file(req, res, artifact, segments) {
  // The sandboxed frame has an opaque origin, so the artifact's own fonts,
  // module scripts and fetches are cross-origin requests. Every response here
  // allows them, so an artifact can see its own 404s and redirects too.
  res.setHeader("Access-Control-Allow-Origin", "*");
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
  const type = typeOf(real);
  const html = type.startsWith("text/html");
  const framed = html && req.headers["sec-fetch-dest"] === "iframe";
  const headers = {
    "Content-Type": type,
    "Content-Security-Policy": `sandbox ${SANDBOX}`,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    ETag: `"${stat.size}-${Math.trunc(stat.mtimeMs)}${framed ? "-framed" : ""}"`,
  };
  if (html) headers.Vary = "Sec-Fetch-Dest";
  if (req.headers["if-none-match"] === headers.ETag) {
    res.writeHead(304, headers);
    return res.end();
  }
  if (framed) {
    const body = Buffer.concat([fs.readFileSync(real), Buffer.from(`\n<script>${FRAME_SCRIPT}</script>\n`)]);
    return send(req, res, 200, headers, body);
  }
  stream(req, res, real, { ...headers, "Content-Length": stat.size });
}

// The artifact's folder as a zip, built for each request and sent file by
// file. Entries are stored uncompressed under {name}/, with UTF-8 names.
function download(req, res, artifact) {
  const { name } = artifact;
  const files = flatten(contents(artifact)).map((file) => ({ ...file, entry: Buffer.from(`${name}/${file.path}`) }));
  // Without ZIP64, a zip holds at most 65535 entries and 4 GiB.
  const size = files.reduce((sum, file) => sum + 30 + 46 + 2 * file.entry.length + file.size, 22);
  if (files.length > 0xffff || size > 0xffffffff) {
    return send(req, res, 413, { "Content-Type": TEXT }, "This artifact is too large to zip.");
  }
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  const utf8 = encodeURIComponent(name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  res.writeHead(200, {
    "Content-Type": "application/zip",
    "Content-Disposition": `attachment; filename="${ascii}.zip"; filename*=UTF-8''${utf8}.zip`,
    "Cache-Control": "no-cache",
  });
  if (req.method === "HEAD") return res.end();
  pipeline(Readable.from(zip(name, files)), res, () => {});
}

async function* zip(name, files) {
  const central = [];
  let offset = 0;
  for (const file of files) {
    const data = await fs.promises.readFile(file.full);
    const { entry } = file;
    const crc = zlib.crc32(data);
    const [time, date] = dosTime(file.mtime);

    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0); // local file header
    header.writeUInt16LE(20, 4); // version needed: 2.0
    header.writeUInt16LE(0x0800, 6); // flags: UTF-8 name
    header.writeUInt16LE(0, 8); // method: stored
    header.writeUInt16LE(time, 10);
    header.writeUInt16LE(date, 12);
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(data.length, 18); // compressed size
    header.writeUInt32LE(data.length, 22); // size
    header.writeUInt16LE(entry.length, 26);
    header.writeUInt16LE(0, 28); // extra field length
    yield header;
    yield entry;
    yield data;

    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50, 0); // central directory header
    record.writeUInt16LE(0x0314, 4); // made by: Unix, 2.0
    record.writeUInt16LE(20, 6);
    record.writeUInt16LE(0x0800, 8);
    record.writeUInt16LE(0, 10);
    record.writeUInt16LE(time, 12);
    record.writeUInt16LE(date, 14);
    record.writeUInt32LE(crc, 16);
    record.writeUInt32LE(data.length, 20);
    record.writeUInt32LE(data.length, 24);
    record.writeUInt16LE(entry.length, 28);
    // Extra field, comment, disk number and internal attributes stay 0.
    record.writeUInt32LE((0o100644 << 16) >>> 0, 38); // external attributes: a regular file, rw-r--r--
    record.writeUInt32LE(offset, 42);
    central.push(record, entry);

    offset += header.length + entry.length + data.length;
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

// The id that tells this server apart from other programs.
function own(req, res, segments) {
  if (segments.length !== 1 || segments[0] !== "id") return notFound(req, res);
  send(req, res, 200, { "Content-Type": TEXT, "Cache-Control": "no-store" }, id);
}

// pipeline closes the file when the client goes away mid-download.
function stream(req, res, file, headers) {
  res.writeHead(200, headers);
  if (req.method === "HEAD") return res.end();
  pipeline(fs.createReadStream(file), res, () => {});
}

// Artifacts and their files ------------------------------------------------

// An artifact is a folder directly in one of the served folders, and a name
// in more than one is the artifact in the first. Hidden folders and "_", which
// the toolbar's own routes use, are not artifacts; neither are symlinks. Each
// is { name, dir, base }: its folder, and the real path of the served folder
// that holds it.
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
      found.set(entry.name, { name: entry.name, dir: path.join(dir, entry.name), base: real });
    }
  }
  return [...found.values()].sort((a, b) => byName(a.name, b.name));
}

function locate(name) {
  return artifacts().find((artifact) => artifact.name === name) ?? null;
}

function isArtifactName(name) {
  return isSegment(name) && !name.startsWith(".") && name !== "_";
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
    if (!real.startsWith(artifact.base + path.sep)) return null;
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

function linksToFile(link, base) {
  try {
    const real = fs.realpathSync(link);
    return real.startsWith(base + path.sep) && fs.statSync(real).isFile();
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

// Markup -------------------------------------------------------------------

function sendPage(req, res, { title, bar, menus, main }) {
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
  send(req, res, 200, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-cache",
    "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'`,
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
  send(req, res, 404, { "Content-Type": TEXT, "Cache-Control": "no-cache" }, "Not found.");
}

// Temporary and uncached, since a folder can become a file and back. The
// query string is kept.
function redirect(req, res, location) {
  const query = req.url.indexOf("?");
  res.writeHead(302, {
    Location: location + (query < 0 ? "" : req.url.slice(query)),
    "Cache-Control": "no-cache",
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
