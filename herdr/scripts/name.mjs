#!/usr/bin/env node
// Names a Herdr workspace, with or without a Herdr window open.
//
//   node name.mjs <workspace id> <name>
//
// The core keeps every workspace's name in its "herdr-app" document, which hc
// has no command for. A workspace the window has not seen yet is not in there,
// so it is added with the terminal it was made with.
// Built-in modules only.

import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import readline from "node:readline";

const [id, name] = process.argv.slice(2);
if (!id || !name) fail("Usage: node name.mjs <workspace id> <name>");

const hc = (...args) => JSON.parse(execFileSync("hc", [...args, "--json"], { encoding: "utf8" }));

const core = spawn("hc", ["connect"], { stdio: ["pipe", "pipe", "inherit"] });
core.on("error", (error) => fail(error.message));
const lines = readline.createInterface({ input: core.stdout })[Symbol.asyncIterator]();
let calls = 0;

async function call(method, params) {
  const call = ++calls;
  core.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: call, method, params: { name: "herdr-app", ...params } }) + "\n");
  for (;;) {
    const { value, done } = await lines.next();
    if (done) fail("The core closed the connection.");
    const reply = JSON.parse(value);
    if (reply.id === call) return reply;
  }
}

// The window writes the document too: when it was first, read it again.
for (let attempt = 0; attempt < 5; attempt++) {
  const read = await call("doc.get");
  if (read.error) fail(read.error.message);
  const { version } = read.result;
  const value = read.result.value ?? { spaces: [] };
  const known = value.spaces.find((space) => space.id === id);
  if (known) known.name = name;
  else value.spaces.push(added());

  const written = await call("doc.set", { value, version });
  if (!written.error) process.exit(0);
  if (written.error.data?.kind !== "conflict") fail(written.error.message);
}
fail("The workspaces kept changing, so the name was not set.");

function added() {
  const [first] = hc("ls", "--label", `herdr.space=${id}`).terminals;
  if (!first) fail(`No workspace ${id}.`);
  const { address, cwd, labels } = hc("get", first.address);
  const tab = labels["herdr.tab"];
  const pane = { type: "block", id: `p${randomUUID().replaceAll("-", "")}`, content: { terminal: address } };
  return { id, name, folder: cwd, tabs: [{ id: tab, name: "", root: { type: "row", id: tab, children: [pane] } }] };
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
