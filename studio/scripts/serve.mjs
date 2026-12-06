#!/usr/bin/env node
// Serves a studio's works, each next to the herdr session that makes it.
//
//   node serve.mjs [--host] --port <port> <folder>
//   node serve.mjs --link [--port <port>]
//
// It answers on the port given, on localhost and on the machine's Tailscale
// address, and with --host on every address. $STUDIO_ORIGIN, when set, is its
// first link. While the port is in use, it waits for it. The folder may not
// exist yet, and each folder in it is a work, named by its id.
// Every page needs the cookie that a login link sets. --link prints a link
// that logs in once within 7 days, on $STUDIO_ORIGIN or else localhost, and
// the cookie lasts 90 days. Both are signed with a secret in
// ~/.config/studio/secret, so deleting it logs everyone out.
// A work's page shows one thing, next to a terminal attached to the herdr
// agent named like it: its index.html, as a HyperFrames composition with its
// timeline or else as a page, or its index.md, or its newest video or image.
// Built-in modules only, Node 22.2 or newer (for zlib.crc32). The terminal
// needs herdr, script from util-linux, and stty from coreutils.

import { execFile, execFileSync, spawn } from "node:child_process";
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

const LINK_SECONDS = 7 * 24 * 60 * 60;
const SESSION_SECONDS = 90 * 24 * 60 * 60;
const FRAME_SECONDS = 24 * 60 * 60;
const USAGE = "Usage: node serve.mjs [--host] --port <port> <folder>\n       node serve.mjs --link [--port <port>]";

// --host opens the viewer to every device on the network.
let exposed = false;
let linking = false;
let port;
const args = [];
for (let i = 2; i < process.argv.length; i++) {
  const arg = process.argv[i];
  if (arg === "--host") exposed = true;
  else if (arg === "--link") linking = true;
  else if (arg === "--port") port = Number(process.argv[++i]);
  else args.push(arg);
}
if (port !== undefined && (!Number.isInteger(port) || port < 1 || port > 65535)) fail("--port takes a port number from 1 to 65535.");
// Where the viewer is reached from, when that is set for this machine.
const origin = process.env.STUDIO_ORIGIN?.replace(/\/+$/, "");

if (linking) {
  if (!origin && port === undefined) fail("--link needs $STUDIO_ORIGIN or --port.");
  console.log(`${origin ?? `http://localhost:${port}`}/login?t=${sign("link", LINK_SECONDS)}`);
  process.exit(0);
}
// An empty folder, such as an unset variable in quotes, would serve the
// current directory.
if (args.length !== 1 || args[0] === "" || port === undefined) fail(USAGE);

const dir = path.resolve(args[0]);
const served = shown(dir);
const folder = path.basename(dir);
const SANDBOX = "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads";
const TEXT = "text/plain; charset=utf-8";
// What the viewer adds to the HTML it serves changes with the viewer, so its
// ETags carry this, and a browser revalidating after an upgrade gets the new.
const VERSION = createHash("sha256").update(fs.readFileSync(import.meta.filename)).digest("base64url").slice(0, 8);
// The terminal's code, pinned to these bytes, since it types into the box.
const CDN = "https://cdn.jsdelivr.net";
const XTERM_CSS = { href: `${CDN}/npm/@xterm/xterm@5.5.0/css/xterm.css`, integrity: "sha384-8Xk9wy/gzEDUKrXtrmCFa2bBuK3BpjpDuL/p0SeKQX19Khl/M+lHOgD/CyYf7efP" };
// HyperFrames' player for compositions, which runs in the viewer's own page,
// and the runtime it drives them with and marked for index.md, which run in
// the sandbox but are pinned all the same.
const HF_PLAYER = { src: `${CDN}/npm/@hyperframes/player@0.10.15/dist/hyperframes-player.global.js`, integrity: "sha384-C3MnUDE07/MJmvBDLYcJRpy0MOoB6/NXzjo3GqrvPxZhRgpkV79Dn/gFqCGKhLG5" };
const HF_RUNTIME = { src: `${CDN}/npm/@hyperframes/core@0.10.15/dist/hyperframe.runtime.iife.js`, integrity: "sha384-0mk4iDnZMxSper3/DLoi0sKp43ydTS7KL45/RjvA5b5HBKy+XntDMPfqaK0YUQnZ" };
const MARKED = { src: `${CDN}/npm/marked@18.4.0/lib/marked.umd.js`, integrity: "sha384-q0Ed2cIgG59L08dbSZaVh5GSCi24H034ZHkNOQP6BLSNbmwkJR1wgtdzhmCWOcQy" };
const XTERM_SCRIPTS = [
  { src: `${CDN}/npm/@xterm/xterm@5.5.0/lib/xterm.js`, integrity: "sha384-M169f14mRZOXm3hD/v2Ti0ThIT/RnAQagXA9nlE15yHAtrW19gdePJh/HaTzUOe/" },
  { src: `${CDN}/npm/@xterm/addon-fit@0.10.0/lib/addon-fit.js`, integrity: "sha384-iF+jqbuti4XlB64clWgFWYEscb+UnSRv3VgVikGYZu+otNFnSHr7y7NcKfBnGizn" },
];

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
  terminal: '<path d="m7 11 2-2-2-2" /><path d="M11 13h4" /><rect width="18" height="18" x="3" y="3" rx="2" ry="2" />',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" />',
  search: '<circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />',
  more: '<circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" />',
  house: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />',
  shapes: '<path d="M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z" /><rect x="3" y="14" width="7" height="7" rx="1" /><circle cx="17.5" cy="17.5" r="3.5" />',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />',
};

// Appended to HTML that the frame loads: links that leave the work open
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

// Put first into HTML that the viewer serves from a work. The frame is
// sandboxed without its own origin, where reading localStorage or
// sessionStorage throws, and many pages read them as they start. So both are
// kept in memory, for as long as the page is open.
const STORAGE_SCRIPT = `(() => {
  const memory = () => {
    const items = new Map();
    return {
      getItem: (key) => (items.has(String(key)) ? items.get(String(key)) : null),
      setItem: (key, value) => void items.set(String(key), String(value)),
      removeItem: (key) => void items.delete(String(key)),
      clear: () => items.clear(),
      key: (index) => [...items.keys()][index] ?? null,
      get length() { return items.size; },
    };
  };
  for (const name of ["localStorage", "sessionStorage"]) {
    try { window[name].length; } catch { Object.defineProperty(window, name, { value: memory(), configurable: true }); }
  }
})();`;

// Runs before the page paints, so the saved choices apply without a flash.
const HEAD_SCRIPT = `try {
  const theme = localStorage.getItem("studio-theme");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
  if (localStorage.getItem("studio-view") === "list") document.documentElement.dataset.view = "list";
  if (localStorage.getItem("studio-terminal") === "hidden") document.documentElement.dataset.terminalHidden = "";
} catch {}`;

const PAGE_SCRIPT = `addEventListener("blur", () => {
  for (const menu of document.querySelectorAll("[popover]")) menu.hidePopover();
});

// Choices: theme in the ⋯ menu, gallery or list on the homepage.
// Each is saved in this browser; the defaults are saved as nothing.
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
      if (fallback) localStorage.removeItem("studio-" + name);
      else localStorage.setItem("studio-" + name, value);
    } catch {}
    check();
  });
}

// The terminal folds away and back from the bar, and stays as it was left.
const toggle = document.querySelector("[data-terminal-toggle]");
if (toggle) {
  const show = () => toggle.setAttribute("aria-pressed", String(!("terminalHidden" in root.dataset)));
  show();
  toggle.addEventListener("click", () => {
    const hide = !("terminalHidden" in root.dataset);
    if (hide) root.dataset.terminalHidden = "";
    else delete root.dataset.terminalHidden;
    try {
      if (hide) localStorage.setItem("studio-terminal", "hidden");
      else localStorage.removeItem("studio-terminal");
    } catch {}
    show();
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

// The terminal on a work's page: xterm.js, attached to the work's agent
// through /{id}/terminal. Output arrives as server-sent events, and the keys
// typed and the terminal's size go back as POSTs, the keys one batch at a time
// so they keep their order.
const TERMINAL_SCRIPT = `const box = document.querySelector("[data-terminal]");
if (box && window.Terminal && window.FitAddon) {
  const stream = box.dataset.terminal;
  const url = stream.split("?")[0];
  const term = new Terminal({
    cursorBlink: true, fontSize: 13, scrollback: 5000,
    fontFamily: 'ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace',
    theme: { background: "#141414", foreground: "#f0f0f0", cursor: "#f0f0f0", selectionBackground: "#454545" },
  });
  const fit = new FitAddon.FitAddon();
  term.loadAddon(fit);
  term.open(box.querySelector(".screen"));
  fit.fit();
  let session = null;
  let pending = "";
  let busy = false;
  // In pieces of at most 16384 characters, which stay under the viewer's
  // 64 KiB a request even as UTF-8.
  const send = async () => {
    if (busy || !pending || !session) return;
    busy = true;
    const body = pending.slice(0, 16384);
    pending = pending.slice(body.length);
    const response = await fetch(url + "?s=" + session, { method: "POST", body }).catch(() => null);
    if (!response?.ok) term.write("\\r\\n\\x1b[2mWhat was typed did not arrive. Reload to attach again.\\x1b[0m\\r\\n");
    busy = false;
    send();
  };
  const bytes = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
  const source = new EventSource(stream + "&cols=" + term.cols + "&rows=" + term.rows);
  // Also after the browser reconnects on its own, with the size it first had.
  source.addEventListener("session", (event) => {
    session = event.data;
    fetch(url + "?s=" + session + "&cols=" + term.cols + "&rows=" + term.rows, { method: "POST" }).catch(() => {});
    send();
  });
  source.addEventListener("error", () => {
    if (source.readyState === EventSource.CLOSED) term.write("\\x1b[2mThe terminal could not attach. Reload to try again.\\x1b[0m\\r\\n");
  });
  source.addEventListener("message", (event) => term.write(bytes(event.data)));
  source.addEventListener("end", (event) => {
    source.close();
    session = null;
    term.write("\\r\\n\\x1b[2m" + event.data + " Reload to attach again.\\x1b[0m\\r\\n");
  });
  term.onData((data) => {
    pending += data;
    send();
  });
  term.onResize(({ cols, rows }) => {
    if (session) fetch(url + "?s=" + session + "&cols=" + cols + "&rows=" + rows, { method: "POST" }).catch(() => {});
  });
  new ResizeObserver(() => fit.fit()).observe(box);
  term.focus();
}`;

// A composition's timeline: a row per track, the highest in front and on top,
// with a bar per clip, and a nested composition as one clip. HyperFrames'
// runtime tells its player the clips, and as the player's frame sits in this
// page, the message comes here too. It runs in a script and a block of its
// own, so the terminal's troubles and names stay out of its way.
const TIMELINE_SCRIPT = `const player = document.querySelector("hyperframes-player:not([type])");
const timeline = document.querySelector(".timeline");
if (player && timeline) {
  let duration = 0;
  let clips = [];
  // Pixels a second: not stretched to the pane, zoomed with the buttons, or
  // with Ctrl or ⌘ and the wheel, around the pointer.
  let scale = 100;
  const button = (label, title) => Object.assign(document.createElement("button"), { type: "button", textContent: label, title });
  const zoomOut = button("−", "Zoom out");
  const zoomIn = button("+", "Zoom in");
  const fitAll = button("Fit", "Fit the whole timeline");
  const bar = document.createElement("div");
  bar.className = "zoom";
  bar.append(zoomOut, zoomIn, fitAll);
  const scroller = document.createElement("div");
  scroller.className = "scroller";
  const tracks = document.createElement("div");
  tracks.className = "tracks";
  scroller.append(tracks);
  timeline.append(bar, scroller);
  const playhead = document.createElement("div");
  playhead.className = "playhead";
  const finite = (value) => typeof value === "number" && Number.isFinite(value);
  const clock = (seconds) => seconds < 60 ? +seconds.toFixed(1) + "s" : Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
  const kindOf = (clip) => {
    const tag = String(clip.tagName ?? "").toLowerCase();
    if (clip.compositionId || clip.kind === "composition") return "composition";
    if (tag === "video" || clip.kind === "video") return "video";
    if (tag === "audio" || clip.kind === "audio") return "audio";
    if (tag === "img" || clip.kind === "image") return "image";
    return "text";
  };
  const draw = () => {
    tracks.style.width = duration * scale + "px";
    const ruler = document.createElement("div");
    ruler.className = "ruler";
    const step = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find((step) => step * scale >= 64) ?? 1200;
    for (let at = 0; at < duration; at += step) {
      const mark = document.createElement("span");
      mark.style.left = (at / duration) * 100 + "%";
      mark.textContent = clock(at);
      ruler.append(mark);
    }
    const rows = new Map();
    for (const clip of clips) {
      if (!rows.has(clip.track)) rows.set(clip.track, []);
      rows.get(clip.track).push(clip);
    }
    // The track in front on top, as HyperFrames layers them.
    tracks.replaceChildren(
      ruler,
      ...[...rows.keys()].sort((a, b) => b - a).map((track) => {
        const row = document.createElement("div");
        row.className = "track";
        for (const clip of rows.get(track)) {
          const name = String(clip.id ?? clip.label ?? "");
          const kind = kindOf(clip);
          const bar = document.createElement("span");
          bar.className = "clip " + kind;
          bar.style.left = (Math.max(0, clip.start) / duration) * 100 + "%";
          bar.style.width = (Math.max(0, Math.min(clip.duration, duration - clip.start)) / duration) * 100 + "%";
          bar.textContent = name;
          bar.title = name + ", " + kind + ", " + clock(clip.start) + " to " + clock(clip.start + clip.duration);
          row.append(bar);
        }
        return row;
      }),
      playhead,
    );
  };
  const zoom = (factor, anchor = scroller.clientWidth / 2) => {
    if (!duration) return;
    const seconds = (scroller.scrollLeft + anchor) / scale;
    scale = Math.min(2000, Math.max(scroller.clientWidth / duration / 4, scale * factor));
    draw();
    scroller.scrollLeft = seconds * scale - anchor;
  };
  zoomOut.addEventListener("click", () => zoom(1 / 1.5));
  zoomIn.addEventListener("click", () => zoom(1.5));
  fitAll.addEventListener("click", () => {
    if (!duration) return;
    scale = scroller.clientWidth / duration;
    draw();
  });
  scroller.addEventListener("wheel", (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    zoom(Math.exp(-event.deltaY / 300), event.clientX - scroller.getBoundingClientRect().left);
  }, { passive: false });
  addEventListener("message", (event) => {
    const data = event.data;
    if (event.source !== player.iframeElement?.contentWindow || data?.source !== "hf-preview" || data.type !== "timeline") return;
    const length = Number(data.durationSeconds);
    clips = (Array.isArray(data.clips) ? data.clips.slice(0, 500) : []).filter(
      (clip) =>
        clip && finite(clip.start) && finite(clip.duration) && clip.duration > 0 && finite(clip.track) &&
        (Array.isArray(clip.compositionAncestors) ? clip.compositionAncestors.length : 0) <= 1,
    );
    duration = length > 0 ? length : 0;
    timeline.classList.toggle("empty", !duration || !clips.length);
    draw();
  });
  // The playhead follows the player, and the view follows a playhead that
  // runs out of it.
  const at = (seconds) => {
    const share = duration ? Math.min(1, Math.max(0, seconds / duration)) : 0;
    tracks.style.setProperty("--at", share);
    const x = share * duration * scale;
    if (x < scroller.scrollLeft || x > scroller.scrollLeft + scroller.clientWidth - 16) scroller.scrollLeft = x - 40;
  };
  player.addEventListener("timeupdate", (event) => at(event.detail.currentTime));
  // A click seeks, and a drag scrubs.
  const seek = (event) => {
    if (!duration) return;
    const box = tracks.getBoundingClientRect();
    const seconds = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * duration;
    player.seek(seconds, { keepPlaying: true });
    at(seconds);
  };
  tracks.addEventListener("pointerdown", (event) => {
    tracks.setPointerCapture(event.pointerId);
    seek(event);
  });
  tracks.addEventListener("pointermove", (event) => {
    if (tracks.hasPointerCapture(event.pointerId)) seek(event);
  });
}`;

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
.button.labelled { gap: 6px; width: auto; padding: 0 8px 0 6px; font-size: 13px; }
.button[aria-pressed="true"] { color: var(--text); }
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
.page { flex: 1; width: 100%; border: 0; background: Canvas; }
.wall { overflow: auto; padding: 20px; }
.works { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr)); gap: 20px 16px; max-width: 1440px; margin: 0 auto;
  padding: 0; list-style: none; }
.work { position: relative; min-width: 0; }
.frame { position: relative; aspect-ratio: 16 / 10; overflow: hidden; border: 1px solid var(--line); background: var(--wall); }
.work:has(a:focus-visible) .frame { outline: 2px solid var(--accent); outline-offset: 2px; }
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
.frame video, .frame img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
.studio { display: grid; grid-template-columns: minmax(0, 1fr) minmax(360px, 44%); }
.work-pane { display: flex; min-width: 0; min-height: 0; border-right: 1px solid var(--line); background: var(--wall); }
.media { flex: 1; display: flex; min-width: 0; min-height: 0; background: #000; }
.media img, .media hyperframes-player { flex: 1; width: 100%; height: 100%; min-width: 0; min-height: 0; object-fit: contain; }
.work-pane > .empty { margin: auto; color: var(--muted); }
.composition { flex: 1; display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); min-width: 0; min-height: 0; }
hyperframes-player { display: block; width: 100%; height: 100%; min-height: 0; background: #000; }
hyperframes-player:not(:defined) > [slot] { display: none; }
.timeline { display: flex; flex-direction: column; min-width: 0; height: 168px; border-top: 1px solid var(--line); background: Canvas; user-select: none; }
.timeline.empty .scroller { visibility: hidden; }
.zoom { flex: none; display: flex; justify-content: flex-end; gap: 1px; padding: 4px 8px 0; }
.zoom button { all: unset; min-width: 22px; height: 20px; padding: 0 6px; color: var(--muted); font-size: 12px; text-align: center; cursor: pointer; }
.zoom button:hover { background: var(--hover); color: var(--text); }
.scroller { flex: 1; min-height: 0; overflow: auto; padding: 0 14px 10px; }
.tracks { position: relative; display: grid; align-content: start; gap: 2px; min-height: 100%; cursor: pointer; touch-action: none; }
.ruler { position: relative; height: 22px; color: var(--muted); font-size: 10px; font-variant-numeric: tabular-nums; }
.ruler span { position: absolute; bottom: 4px; height: 10px; padding-left: 4px; border-left: 1px solid var(--line); line-height: 1; white-space: nowrap; }
.track { position: relative; height: 24px; background: var(--wall); }
.track .clip { position: absolute; top: 1px; bottom: 1px; overflow: hidden; padding: 0 7px; color: #fff; font-size: 11px; font-weight: 500;
  line-height: 22px; text-overflow: ellipsis; white-space: nowrap; box-shadow: inset 0 0 0 1px rgb(0 0 0 / .18); }
.clip.video { background: #2f6fde; }
.clip.audio { background: #1f9d6a; }
.clip.image { background: #c97a10; }
.clip.composition { background: #7c5ce0; }
.clip.text { background: #5b6b7f; }
.playhead { position: absolute; top: 8px; bottom: 0; left: calc(100% * var(--at, 0)); width: 1px; background: #e5484d; pointer-events: none; }
.playhead::before { content: ""; position: absolute; top: -8px; left: -5px; width: 11px; height: 12px; background: #e5484d;
  clip-path: polygon(0 0, 100% 0, 100% 60%, 50% 100%, 0 60%); }
.term { min-width: 0; min-height: 0; padding: 6px 0 0 8px; background: #141414; }
.term .screen { height: 100%; }
:root[data-terminal-hidden] .term { display: none; }
:root[data-terminal-hidden] .studio { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); }
:root[data-terminal-hidden] .work-pane { border: 0; }
@media (max-width: 800px) {
  .studio { grid-template-columns: 1fr; grid-template-rows: minmax(0, 1fr) minmax(0, 1fr); }
  .work-pane { border-right: 0; border-bottom: 1px solid var(--line); }
}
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
loadMarked();

// Ends every terminal before the viewer stops, so no attach is left behind.
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    // Killing `script` closes the attach's terminal, which hangs it up too.
    for (const shell of terminals.values()) {
      hangUp(shell);
      shell.kill("SIGKILL");
    }
    process.exit(0);
  });
}

// Startup ------------------------------------------------------------------

// While the port is in use, usually by the viewer of another session, tries
// again every second, and serves from here once it is free.
let waiting = false;
// marked, fetched once and checked against its pin, goes into each script's
// page itself, so the frame renders it at once instead of fetching it first.
// Its one "<!--", in a regular expression, is written so the page's parser
// can't take it for a comment. Until it is here, or if it never comes, the
// page loads it from the CDN.
let markedCode = null;

async function loadMarked() {
  try {
    const response = await fetch(MARKED.src);
    const code = Buffer.from(await response.arrayBuffer());
    if (!response.ok || `sha384-${createHash("sha384").update(code).digest("base64")}` !== MARKED.integrity) return;
    markedCode = code.toString("utf8").replaceAll("<!--", "<\\!--").replaceAll("</script", "<\\/script");
  } catch {}
}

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

// In the order to give them in: $STUDIO_ORIGIN, then the tailnet link, which also
// opens on the user's other devices, then localhost.
function links() {
  const network = Object.values(os.networkInterfaces())
    .flat()
    .filter((address) => address.family === "IPv4" && !address.internal && !tailnet?.ips.includes(address.address))
    .map((address) => address.address);
  const hosts = [...(tailnet ? [tailnet.name] : []), "localhost", ...(exposed ? network : [])];
  return [...(origin ? [`${origin}/`] : []), ...hosts.map((host) => `http://${host}:${port}/`)].map((link) => `- ${link}`).join("\n");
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

// /login?t={link}     sets the cookie, then goes to /
// /                   the homepage, a wall of the works
// /{id}               a work under the toolbar, next to its terminal
// /{id}/_/{path}      the work's files
// /{id}/~{token}/{path} the same, for its frame, signed in the path
// /{id}.zip           the work as a zip
// /{id}/terminal      GET streams the terminal, POST types into it
// Every route but /login and a frame's files needs the cookie. The frame is
// sandboxed without its own origin, so the browser leaves the cookie out of
// its fetches and fonts, and the token in its path lets them through.
function route(req, res) {
  // Only the viewer frames anything of the viewer's, so no other site can
  // put its pages, or the terminal on them, under a click.
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  const [target, search = ""] = req.url.split("?", 2);
  if (!target.startsWith("/")) return notFound(req, res);
  let segments;
  try {
    segments = target.slice(1).split("/").map(decodeURIComponent);
  } catch {
    return notFound(req, res);
  }
  const query = new URLSearchParams(search);
  const [first, second, ...rest] = segments;
  const method = req.method === "HEAD" ? "GET" : req.method;
  if (method !== "GET" && method !== "POST") {
    return send(req, res, 405, { "Content-Type": TEXT, Allow: "GET, HEAD, POST" }, "Method not allowed.");
  }

  if (segments.length === 1 && first === "login" && method === "GET") return login(req, res, query);
  if (segments.length > 2 && second.startsWith("~") && method === "GET") {
    const work = verify(`frame.${first}`, second.slice(1)) && locate(first);
    return work ? file(req, res, work, rest, true) : notFound(req, res);
  }
  if (!verify("session", cookie(req))) {
    return send(req, res, 401, { "Content-Type": TEXT, "Cache-Control": "no-cache" }, "Get a login link with `studio auth`.\n");
  }

  const work = locate(first);
  if (segments.length === 2 && second === "terminal" && work) {
    // Only the viewer's own page may use the terminal, not a work's frame, and
    // only by its scripts, not by an element such as a video pointed at it.
    // Opening it takes the key that the work's page holds, which a frame can't
    // read, and typing takes the terminal's own id. Browsers send the
    // Sec-Fetch headers only over HTTPS and to localhost, and where they do,
    // they must agree.
    const site = req.headers["sec-fetch-site"];
    const dest = req.headers["sec-fetch-dest"];
    const keyed = method === "POST" || verify(`terminal.${first}`, query.get("t") ?? "");
    if (!keyed || (site && site !== "same-origin") || (dest && dest !== "empty")) {
      return send(req, res, 403, { "Content-Type": TEXT }, "Forbidden.");
    }
    if (req.method === "HEAD") return send(req, res, 405, { "Content-Type": TEXT, Allow: "GET, POST" }, "Method not allowed.");
    return method === "GET" ? terminal(req, res, work, query) : type(req, res, query);
  }
  if (method !== "GET") return send(req, res, 405, { "Content-Type": TEXT, Allow: "GET, HEAD" }, "Method not allowed.");
  if (segments.length === 1 && first === "") return home(req, res);
  if (segments.length === 1) {
    if (work) return show(req, res, work);
    const zipped = first.endsWith(".zip") && locate(first.slice(0, -4));
    if (zipped) return download(req, res, zipped);
    return notFound(req, res);
  }
  if (!work) return notFound(req, res);
  if (segments.length === 2 && second === "") return redirect(req, res, target.slice(0, -1));
  if (second === "_") return file(req, res, work, rest);
  notFound(req, res);
}

// A good link sets the cookie and goes home; a stale one says so. The cookie
// is Lax, as only the viewer's own pages need it, and Secure over HTTPS,
// where a browser would otherwise drop it on a plain-HTTP address.
// A login link logs in once, so one left in a history or a log is spent. The
// spent ones are kept until they would have expired anyway.
const spent = new Map();

function login(req, res, query) {
  const token = query.get("t") ?? "";
  const now = Date.now() / 1000;
  for (const [used, expiry] of spent) if (expiry < now) spent.delete(used);
  if (spent.has(token) || !verify("link", token)) {
    return send(req, res, 401, { "Content-Type": TEXT, "Cache-Control": "no-cache" }, "This login link has expired or was used. Get a new one with `studio auth`.\n");
  }
  spent.set(token, Number(token.split(".")[0]));
  res.writeHead(302, {
    Location: "/",
    "Set-Cookie": `studio=${sign("session", SESSION_SECONDS)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_SECONDS}${secure(req) ? "; Secure" : ""}`,
    "Cache-Control": "no-store",
    "Content-Length": 0,
  });
  res.end();
}

function home(req, res) {
  const all = works();
  const wall = all
    .map((work) => {
      const { name } = work;
      const files = flatten(contents(work));
      const media = newest(files.filter((file) => /^(video|image)\//.test(typeOf(file.name))));
      const preview = !media
        ? `<span class="shapes">${icon("shapes", 24)}</span>`
        : typeOf(media.name).startsWith("video/")
          ? `<video src="${fileUrl(name, media.path)}#t=0.1" muted playsinline preload="metadata" tabindex="-1" aria-hidden="true"></video>`
          : `<img src="${fileUrl(name, media.path)}" alt="" loading="lazy">`;
      return `<li class="work" data-name="${escapeHtml(name)}"><div class="frame">${preview}</div><div class="placard"><a href="${workUrl(name)}">${escapeHtml(name)}</a><span class="meta">${files.length} ${files.length === 1 ? "file" : "files"}</span></div></li>`;
    })
    .join("");
  const main = all.length
    ? `<ul class="works">${wall}</ul><p class="empty no-match" hidden>No works match.</p>`
    : `<p class="empty">No works yet. Each folder in ${escapeHtml(served)} appears here.</p>`;
  const find = all.length
    ? `<div class="find"><input placeholder="Filter works" aria-label="Filter works" autocomplete="off" spellcheck="false"><button class="button" type="button" aria-label="Filter works" title="Filter works  /">${icon("search")}</button></div>`
    : "";
  sendPage(req, res, {
    title: folder,
    bar: `<div class="group" title="${escapeHtml(served)}"><span class="button here">${icon("folder")}</span><span class="crumb">${escapeHtml(folder)}</span></div><div class="group end">${find}${moreButton()}</div>`,
    menus: moreMenu({ view: true }),
    main: `<main class="wall">${main}</main>`,
  });
}

function show(req, res, work) {
  const { name } = work;
  const members = works()
    .map(({ name: other }) => `<a href="${workUrl(other)}"${other === name ? ' aria-current="true"' : ""}><span>${escapeHtml(other)}</span>${icon("check", 14)}</a>`)
    .join("");
  const { main, scripts = [] } = centre(work);
  sendPage(req, res, {
    title: name,
    head: `<link rel="stylesheet" href="${XTERM_CSS.href}" integrity="${XTERM_CSS.integrity}" crossorigin="anonymous">`,
    bar: `<div class="group"><a class="button" href="/" aria-label="All works in ${escapeHtml(folder)}" title="${escapeHtml(served)}">${icon("house")}</a><button class="title" type="button" popovertarget="group" title="Works in ${escapeHtml(served)}"><span>${escapeHtml(name)}</span>${icon("chevron", 14)}</button></div><div class="group end"><button class="button labelled" type="button" data-terminal-toggle aria-pressed="true" title="Show or hide the terminal">${icon("terminal")}<span>Terminal</span></button><a class="button labelled" href="${workUrl(name)}.zip" download title="Download the work as a zip">${icon("download")}<span>Download</span></a>${moreButton()}</div>`,
    menus: `<div id="group" class="menu" popover>${members}</div>${moreMenu()}`,
    main: `<main class="studio"><div class="work-pane">${main}</div><section class="term" data-terminal="${workUrl(name)}/terminal?t=${sign(`terminal.${name}`, FRAME_SECONDS)}" aria-label="Terminal"><div class="screen"></div></section></main>`,
    scripts: [...XTERM_SCRIPTS, ...scripts],
  });
}

// The one thing a work's page shows, the first the work has: its index.html,
// in HyperFrames' player when it is a composition and as a page otherwise,
// its index.md, rendered, or else its newest video or image, as on its tile,
// a video in the same player as a composition. The frame
// and the player load the work through its signed path.
function centre(work) {
  const { name } = work;
  const frame = `${workUrl(name)}/~${frameToken(name)}`;
  const page = (file) =>
    `<iframe class="page" src="${frame}/${file}" title="${escapeHtml(name)}" sandbox="${SANDBOX}" allow="fullscreen; clipboard-write; autoplay"></iframe>`;
  const index = resolve(work, ["index.html"]);
  if (index?.stat.isFile()) {
    if (!isComposition(index.real)) return { main: page("index.html") };
    return {
      main: `<div class="composition"><hyperframes-player src="${frame}/index.html" sandbox-origin="opaque" src-carries-runtime controls>${PLAYER_ICONS}</hyperframes-player><div class="timeline"></div></div>`,
      scripts: [HF_PLAYER],
    };
  }
  if (resolve(work, ["index.md"])?.stat.isFile()) return { main: page("index.md") };
  const media = newest(flatten(contents(work)).filter((file) => /^(video|image)\//.test(typeOf(file.name))));
  if (!media) return { main: `<p class="empty">Nothing here yet.</p>` };
  const url = fileUrl(name, media.path);
  const type = typeOf(media.name);
  if (type.startsWith("video/")) {
    return { main: `<div class="media"><hyperframes-player type="${type}" src="${url}" controls>${PLAYER_ICONS}</hyperframes-player></div>`, scripts: [HF_PLAYER] };
  }
  return { main: `<div class="media"><img src="${url}" alt="${escapeHtml(media.name)}"></div>` };
}

// An element with the attribute, in the first 256 KiB, where a composition
// declares itself; a mention in text is escaped, so it does not count.
const COMPOSITION = /<[a-z][^>]*\sdata-composition-id\s*=/i;

// Play and pause as video players draw them, for HyperFrames' own glyphs.
const PLAYER_ICONS =
  '<svg slot="play-icon" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill="currentColor" stroke="none" d="M7 4.5v15a1 1 0 0 0 1.52.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>' +
  '<svg slot="pause-icon" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect fill="currentColor" stroke="none" x="6" y="4.5" width="4" height="15" rx="1"/><rect fill="currentColor" stroke="none" x="14" y="4.5" width="4" height="15" rx="1"/></svg>';

function isComposition(file) {
  const head = Buffer.alloc(256 * 1024);
  const fd = fs.openSync(file, "r");
  try {
    return COMPOSITION.test(head.toString("utf8", 0, fs.readSync(fd, head)));
  } finally {
    fs.closeSync(fd);
  }
}

// Serves a file of the work as it is, sandboxed like the frame. HTML gets
// STORAGE_SCRIPT first. Through the frame's path, which only the frame and
// the player use, HTML gets FRAME_SCRIPT too, a composition HyperFrames'
// runtime, and markdown comes back as a page that renders it. A folder serves
// its index.html.
function file(req, res, work, segments, framed = false) {
  // The sandboxed frame has an opaque origin, so the work's own fonts, module
  // scripts and fetches are cross-origin requests. Every response here allows
  // them, so a work can see its own 404s and redirects too.
  res.setHeader("Access-Control-Allow-Origin", "*");
  const isFolder = segments.at(-1) === "";
  if (isFolder) segments = segments.slice(0, -1);
  const target = resolve(work, segments);
  if (!target) return notFound(req, res);
  if (target.stat.isDirectory()) {
    if (!isFolder) return redirect(req, res, `${req.url.split("?", 1)[0]}/`);
    const index = resolve(work, [...segments, "index.html"]);
    return index?.stat.isFile() ? serveFile(req, res, index, framed) : notFound(req, res);
  }
  if (isFolder || !target.stat.isFile()) return notFound(req, res);
  serveFile(req, res, target, framed);
}

function serveFile(req, res, { real, stat }, framed) {
  const markdown = framed && /\.(md|markdown)$/i.test(real);
  const type = markdown ? TYPES.html : typeOf(real);
  const html = type.startsWith("text/html");
  const headers = {
    "Content-Type": type,
    "Content-Security-Policy": `sandbox ${SANDBOX}; frame-ancestors 'self'`,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    // A frame's path holds its token, which a referrer would give away.
    "Referrer-Policy": "no-referrer",
    ETag: `"${stat.size}-${Math.trunc(stat.mtimeMs)}${html ? (framed ? "-framed-" : "-page-") + VERSION : ""}"`,
  };
  if (req.headers["if-none-match"] === headers.ETag) {
    res.writeHead(304, headers);
    return res.end();
  }
  if (html) {
    const page = markdown ? markdownPage(fs.readFileSync(real, "utf8")) : fs.readFileSync(real, "utf8");
    let first = `<script>${STORAGE_SCRIPT}</script>`;
    if (framed && !markdown && COMPOSITION.test(page) && !/<script[^>]*\ssrc\s*=[^>]*hyperframe\.runtime/i.test(page)) {
      first += `<script src="${HF_RUNTIME.src}" integrity="${HF_RUNTIME.integrity}" crossorigin="anonymous"></script>`;
    }
    const head = /<head(\s[^>]*)?>/i.exec(page);
    let body = head ? page.slice(0, head.index + head[0].length) + first + page.slice(head.index + head[0].length) : first + page;
    if (framed) body += `\n<script>${FRAME_SCRIPT}</script>\n`;
    return send(req, res, 200, headers, body);
  }
  stream(req, res, real, stat.size, headers);
}

// Markdown as a page for the frame. Raw HTML in it renders too, which is
// harmless in the sandbox.
function markdownPage(text) {
  const source = JSON.stringify(text).replace(/</g, "\\u003c");
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>:root { color-scheme: light dark; } body { margin: 0; background: Canvas; font: 16px/1.6 system-ui, sans-serif; }
main { max-width: 68ch; margin: 0 auto; padding: 32px 24px 64px; } h1, h2, h3 { line-height: 1.25; } img { max-width: 100%; }
blockquote { margin: 0; padding-left: 1em; border-left: 3px solid color-mix(in srgb, CanvasText 25%, transparent); }
pre { overflow: auto; } table { border-collapse: collapse; } td, th { padding: 4px 8px; border: 1px solid color-mix(in srgb, CanvasText 20%, transparent); }</style>
${markedCode ? `<script>${markedCode}</script>` : `<script src="${MARKED.src}" integrity="${MARKED.integrity}" crossorigin="anonymous"></script>`}
</head><body><main></main>
<script>const main = document.querySelector("main");
if (typeof marked === "undefined") main.append(Object.assign(document.createElement("pre"), { textContent: ${source} }));
else main.innerHTML = marked.parse(${source});</script>
</body></html>`;
}

// The work's folder as a zip, built for each request and sent file by file.
// Entries are stored uncompressed under {name}/, with UTF-8 names.
function download(req, res, work) {
  const { name } = work;
  const files = flatten(contents(work)).map((file) => ({ ...file, entry: Buffer.from(`${name}/${file.path}`) }));
  // Without ZIP64, a zip holds at most 65535 entries and 4 GiB.
  const size = files.reduce((sum, file) => sum + 30 + 16 + 46 + 2 * file.entry.length + file.size, 22);
  if (files.length > 0xffff || size > 0xffffffff) {
    return send(req, res, 413, { "Content-Type": TEXT }, "This work is too large to zip.");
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

// Each file is streamed, as a work's videos can be larger than memory, so
// its checksum and size are only known after it: they follow it in a data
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

// Terminal -----------------------------------------------------------------

// The terminals open now, by the id their page posts with: each a `script`
// process, which gives `herdr agent attach` a terminal of its own.
const terminals = new Map();

// Attaches to the agent named like the work and streams what it draws, as
// base64 in server-sent events. --takeover moves an attach from an older page
// to this one, which ends the older stream. Closing the page hangs up.
function terminal(req, res, work, query) {
  // The name goes into a shell command and herdr's arguments: plain, and not
  // like an option.
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(work.name)) return notFound(req, res);
  const cols = size(query.get("cols"), 100, 20, 500);
  const rows = size(query.get("rows"), 30, 5, 300);
  const id = randomBytes(12).toString("base64url");
  const shell = spawn("script", ["-qfec", `stty rows ${rows} cols ${cols}; exec herdr agent attach ${work.name} --takeover`, "/dev/null"], {
    // script runs the command with $SHELL, whatever the user's login shell is.
    env: { ...process.env, TERM: "xterm-256color", SHELL: "/bin/sh" },
  });
  // A keystroke can race the attach's exit, and the page can go away mid-write.
  shell.stdin.on("error", () => {});
  res.on("error", () => {});
  terminals.set(id, shell);
  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" });
  res.write(`event: session\ndata: ${id}\n\n`);
  let ended = false;
  const write = (chunk) => ended || res.write(`data: ${chunk.toString("base64")}\n\n`);
  shell.stdout.on("data", write);
  shell.stderr.on("data", write);
  // Proxies close a connection that stays quiet for long.
  const keepalive = setInterval(() => ended || res.write(": keepalive\n\n"), 25000);
  const end = (message) => {
    if (ended) return;
    ended = true;
    clearInterval(keepalive);
    terminals.delete(id);
    if (message) res.write(`event: end\ndata: ${message}\n\n`);
    res.end();
  };
  // close comes once its output is read to the end, unlike exit.
  shell.on("close", () => end("The session ended, or opened on another page."));
  shell.on("error", (error) => end(`The terminal could not start: ${error.message}.`));
  res.on("close", () => {
    end();
    hangUp(shell);
  });
}

// Types the request's body into the terminal, and resizes it when cols and
// rows are given.
function type(req, res, query) {
  const id = query.get("s") ?? "";
  if (!terminals.has(id)) return send(req, res, 410, { "Content-Type": TEXT }, "This terminal has closed.");
  const chunks = [];
  let length = 0;
  req.on("data", (chunk) => {
    length += chunk.length;
    if (length > 65536) req.destroy();
    else chunks.push(chunk);
  });
  req.on("end", () => {
    // It may have closed while the body came in.
    const shell = terminals.get(id);
    if (!shell) return send(req, res, 410, { "Content-Type": TEXT }, "This terminal has closed.");
    if (chunks.length) shell.stdin.write(Buffer.concat(chunks));
    if (query.has("cols") && query.has("rows")) resize(shell, size(query.get("cols"), 100, 20, 500), size(query.get("rows"), 30, 5, 300));
    send(req, res, 204, {}, "");
  });
}

// `script` runs the attach in a session of its own, on a terminal of its own,
// so signals for `script` don't reach it: the attach is hung up directly, as
// a closed terminal would, and `script` then exits.
function hangUp(shell) {
  if (!running(shell)) return;
  const attach = attachOf(shell);
  try {
    if (attach) process.kill(attach, "SIGHUP");
  } catch {}
  setTimeout(() => shell.kill("SIGKILL"), 2000).unref();
}

// Setting the size of the attach's terminal tells it to redraw.
function resize(shell, cols, rows) {
  if (!running(shell)) return;
  const attach = attachOf(shell);
  if (!attach) return;
  try {
    execFile("stty", ["-F", fs.readlinkSync(`/proc/${attach}/fd/0`), "rows", String(rows), "cols", String(cols)], () => {});
  } catch {}
}

// Once `script` has exited, its process id may belong to someone else.
function running(shell) {
  return shell.exitCode === null && shell.signalCode === null;
}

// The attach is `script`'s only child, as its shell execs it.
function attachOf(shell) {
  try {
    return Number(fs.readFileSync(`/proc/${shell.pid}/task/${shell.pid}/children`, "utf8").trim().split(/\s+/)[0]) || null;
  } catch {
    return null;
  }
}

function size(value, fallback, min, max) {
  if (value === null || value === "") return fallback;
  const number = Number(value);
  return Number.isInteger(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

// Login --------------------------------------------------------------------

// A token is {expiry}.{signature}, the signature an HMAC over its kind and
// expiry, so a link can't pass for a cookie or the other way round.
function sign(kind, seconds) {
  const expiry = Math.floor(Date.now() / 1000) + seconds;
  return `${expiry}.${signature(kind, expiry)}`;
}

// A frame's token runs to the end of the day after today, so the frame keeps
// one address all day and the browser can cache what it loads.
function frameToken(name) {
  const expiry = Math.ceil(Date.now() / 1000 / FRAME_SECONDS) * FRAME_SECONDS + FRAME_SECONDS;
  return `${expiry}.${signature(`frame.${name}`, expiry)}`;
}

function verify(kind, token) {
  const [expiry, given] = token.split(".");
  if (!/^\d+$/.test(expiry ?? "") || Number(expiry) < Date.now() / 1000 || !given) return false;
  const expected = Buffer.from(signature(kind, expiry));
  const actual = Buffer.from(given);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function signature(kind, expiry) {
  return createHmac("sha256", secret()).update(`${kind}.${expiry}`).digest("base64url");
}

// Over HTTPS, directly or through a proxy such as Fly's.
function secure(req) {
  return req.socket.encrypted || req.headers["x-forwarded-proto"] === "https";
}

function cookie(req) {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === "studio") return value.join("=");
  }
  return "";
}

// Read on every use, so deleting the file logs everyone out without a
// restart. A missing secret is made anew, written whole to a file of its own
// and then linked into place, so no one ever reads half of it. A short one
// would make every token easy to forge, so it is refused.
function secret() {
  const file = path.join(os.homedir(), ".config", "studio", "secret");
  let key;
  try {
    key = fs.readFileSync(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    const draft = `${file}.${randomBytes(6).toString("hex")}`;
    fs.writeFileSync(draft, randomBytes(32), { mode: 0o600 });
    try {
      fs.linkSync(draft, file);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    } finally {
      fs.rmSync(draft, { force: true });
    }
    key = fs.readFileSync(file);
  }
  if (key.length < 32) throw new Error(`${file} is too short to sign with. Delete it, and a new one is made.`);
  return key;
}

// Works and their files ----------------------------------------------------

// A work is a folder directly in the served folder, newest first. Hidden
// folders and symlinks are not works. Each is { name, dir, base, mtime }: its
// folder, and that folder's real path, which its files' symlinks stay inside.
function works() {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isDirectory() && isSegment(entry.name) && !entry.name.startsWith("."))
    .flatMap((entry) => {
      try {
        const folder = path.join(dir, entry.name);
        return [{ name: entry.name, dir: folder, base: fs.realpathSync(folder), mtime: fs.statSync(folder).mtime }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.mtime - a.mtime || byName(a.name, b.name));
}

function locate(name) {
  return works().find((work) => work.name === name) ?? null;
}

// A path segment from a URL must be a plain name: not empty, not . or .., and
// without slashes, backslashes or NUL. Together this rules out absolute paths.
function isSegment(segment) {
  return segment !== "" && segment !== "." && segment !== ".." && !/[/\\\0]/.test(segment);
}

// Maps segments to a path in the work's folder. Hidden files and folders are
// not served, as they are not listed.
// Symlinks are allowed only if they resolve to somewhere inside the work.
function resolve(work, segments) {
  if (!segments.every((segment) => isSegment(segment) && !segment.startsWith("."))) return null;
  try {
    const real = fs.realpathSync(path.join(work.dir, ...segments));
    if (!within(real, work.base)) return null;
    return { real, stat: fs.statSync(real) };
  } catch {
    return null;
  }
}

// The work's files, as walk gives them.
function contents(work) {
  return walk(work.dir, work.base);
}

// The files of a folder, folders first, each sorted by name. Hidden files,
// node_modules, and names a URL or a zip can't hold, such as ones with a
// backslash, are left out, and so are symlinks, except those to a file inside base, which
// the file route serves too. Symlinked folders are skipped, so there are no
// cycles, and so are folders with no files left in them.
function walk(dir, base, prefix = "") {
  let entries;
  try {
    entries = fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((entry) => isSegment(entry.name) && !entry.name.startsWith(".") && entry.name !== "node_modules");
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
    return within(real, base) && !real.split(path.sep).includes("node_modules") && fs.statSync(real).isFile();
  } catch {
    return false;
  }
}

function flatten(nodes) {
  return nodes.flatMap((node) => (node.children ? flatten(node.children) : [node]));
}

function newest(files) {
  return files.reduce((latest, file) => (!latest || file.mtime > latest.mtime ? file : latest), null);
}

function workUrl(name) {
  return `/${encodeURIComponent(name)}`;
}

function fileUrl(name, filePath) {
  return `/${encodeURIComponent(name)}/_/${filePath.split("/").map(encodeURIComponent).join("/")}`;
}

function typeOf(file) {
  return TYPES[path.extname(file).slice(1).toLowerCase()] ?? "application/octet-stream";
}

// Markup -------------------------------------------------------------------

function sendPage(req, res, { title, head = "", bar, menus, main, scripts = [] }) {
  const nonce = randomBytes(16).toString("base64");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<script nonce="${nonce}">${HEAD_SCRIPT}</script>
${head}
<style>
${CSS}</style>
</head>
<body>
<header class="bar">${bar}</header>
${menus}
${main}
${scripts.map(({ src, integrity }) => `<script src="${src}" integrity="${integrity}" crossorigin="anonymous" nonce="${nonce}"></script>`).join("\n")}
<script nonce="${nonce}">${PAGE_SCRIPT}
${TERMINAL_SCRIPT}</script>
<script nonce="${nonce}">{
${TIMELINE_SCRIPT}
}</script>
</body>
</html>
`;
  send(req, res, 200, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-cache",
    "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline' ${CDN}; img-src 'self'; media-src 'self'; frame-src 'self'; connect-src 'self'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  }, html);
}

function moreButton() {
  return `<button class="button" type="button" popovertarget="more" aria-label="More" title="More">${icon("more")}</button>`;
}

// The ⋯ menu: View on the homepage, Theme everywhere.
function moreMenu({ view = false } = {}) {
  const choice = (name, value, label) =>
    `<button type="button" role="menuitemradio" name="${name}" value="${value}"><span>${label}</span>${icon("check", 14)}</button>`;
  const views = view ? `<p>View</p>${choice("view", "grid", "Gallery")}${choice("view", "list", "List")}` : "";
  return `<div id="more" class="menu" role="menu" popover>${views}<p>Theme</p>${choice("theme", "auto", "Auto")}${choice("theme", "light", "Light")}${choice("theme", "dark", "Dark")}</div>`;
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
