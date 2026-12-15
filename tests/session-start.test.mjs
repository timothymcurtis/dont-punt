import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { settingsPath, readSetting, readMode, buildContext } from "../hooks/settings.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "dp-"));

// Copy hooks into a temp "plugin root" with optional fixtures.
function fixture({ skill = true, snippet = true } = {}) {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, "hooks"));
  for (const f of ["settings.mjs", "session-start.mjs", "subagent-start.mjs"]) {
    fs.copyFileSync(path.join(root, "hooks", f), path.join(dir, "hooks", f));
  }
  if (skill) {
    fs.mkdirSync(path.join(dir, "skills/dont-punt"), { recursive: true });
    fs.writeFileSync(path.join(dir, "skills/dont-punt/SKILL.md"), "---\nname: x\n---\nRULES BODY\n");
  }
  if (snippet) {
    fs.mkdirSync(path.join(dir, "snippets"));
    fs.writeFileSync(path.join(dir, "snippets/paste-in.md"), "SHORT BLOCK\n");
  }
  return dir;
}
function run(dir, script, setting) {
  const cfg = tmp();
  if (setting !== undefined) fs.writeFileSync(path.join(cfg, "dont-punt"), setting);
  const r = spawnSync("node", [path.join(dir, "hooks", script)], {
    env: { ...process.env, CLAUDE_CONFIG_DIR: cfg },
    encoding: "utf8",
  });
  return r;
}
function settingFile(content) {
  const f = path.join(tmp(), "dont-punt");
  fs.writeFileSync(f, content);
  return f;
}

test("settingsPath uses CLAUDE_CONFIG_DIR when set", () => {
  assert.equal(settingsPath({ CLAUDE_CONFIG_DIR: "/x" }, "/h"), path.join("/x", "dont-punt"));
});
test("settingsPath falls back to ~/.claude", () => {
  assert.equal(settingsPath({}, "/h"), path.join("/h", ".claude", "dont-punt"));
});
test("readMode returns always for variants", () => {
  for (const v of ["always", "Always\n", " always ", "ALWAYS"]) {
    assert.equal(readMode(settingFile(v)), "always", JSON.stringify(v));
  }
});
test("readMode returns ondemand for everything else", () => {
  const cases = ["", "yes", "alway", "always on", "ondemand", Buffer.from([0, 1, 2, 255, 254, 9, 200])];
  for (const v of cases) assert.equal(readMode(settingFile(v)), "ondemand");
  assert.equal(readMode(path.join(tmp(), "nope")), "ondemand");
  assert.equal(readMode(tmp()), "ondemand"); // a directory
});
test("readSetting statuses", () => {
  assert.deepEqual(readSetting(path.join(tmp(), "nope")), { mode: "ondemand", status: "missing" });
  assert.deepEqual(readSetting(settingFile("")), { mode: "ondemand", status: "missing" });
  assert.deepEqual(readSetting(settingFile(" Always ")), { mode: "always", status: "ok" });
  assert.deepEqual(readSetting(settingFile("ondemand")), { mode: "ondemand", status: "ok" });
  const bad = readSetting(settingFile("alway"));
  assert.equal(bad.status, "invalid");
  assert.equal(bad.raw, "alway");
  const long = readSetting(settingFile("x".repeat(50)));
  assert.equal(long.raw.length, 20);
  const bin = readSetting(settingFile(Buffer.from([0, 1, 2, 255, 254, 200])));
  assert.equal(bin.status, "invalid");
  assert.equal(typeof bin.raw, "string");
  assert.equal(readSetting(tmp()).status, "invalid");
});
test("buildContext strips frontmatter", () => {
  const f = path.join(tmp(), "SKILL.md");
  fs.writeFileSync(f, "---\nname: x\n---\nRULES\n");
  const out = buildContext(f, "unused");
  assert.ok(out.startsWith("DONT-PUNT ACTIVE (always-on). Run /dont-punt stop to turn it off for this session; run /dont-punt ondemand to turn always-on off.\n\n"));
  assert.ok(out.trim().endsWith("RULES"));
  assert.ok(!out.includes("name: x"));
});
test("buildContext returns null for missing skill", () => {
  assert.equal(buildContext(path.join(tmp(), "none.md"), "x"), null);
});
test("hook prints only the notice when setting is invalid", () => {
  const r = run(fixture(), "session-start.mjs", "alway");
  assert.equal(r.status, 0);
  assert.ok(r.stdout.includes("isn't valid"));
  assert.ok(r.stdout.includes('"alway"'));
  assert.ok(!r.stdout.includes("RULES BODY"));
});
test("hook prints nothing when ondemand or missing", () => {
  assert.equal(run(fixture(), "session-start.mjs", "ondemand").stdout, "");
  const r = run(fixture(), "session-start.mjs");
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "");
});
test("hook prints rules when always", () => {
  const r = run(fixture(), "session-start.mjs", "always");
  assert.equal(r.status, 0);
  assert.ok(r.stdout.includes("DONT-PUNT ACTIVE"));
  assert.ok(r.stdout.includes("RULES BODY"));
});
test("hook exits 0 with no output when SKILL.md is missing", () => {
  const r = run(fixture({ skill: false }), "session-start.mjs", "always");
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "");
});
test("subagent hook emits JSON with paste-in block when always", () => {
  const r = run(fixture(), "subagent-start.mjs", "always");
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout), {
    hookSpecificOutput: { hookEventName: "SubagentStart", additionalContext: "SHORT BLOCK\n" },
  });
});
test("subagent hook prints nothing when ondemand, invalid, or snippet missing", () => {
  for (const [s, o] of [["ondemand", {}], ["alway", {}], ["always", { snippet: false }]]) {
    const r = run(fixture(o), "subagent-start.mjs", s);
    assert.equal(r.status, 0);
    assert.equal(r.stdout, "");
  }
});
test("hooks.json wires both hooks via CLAUDE_PLUGIN_ROOT", () => {
  const j = JSON.parse(fs.readFileSync(path.join(root, "hooks/hooks.json"), "utf8"));
  const ss = j.hooks.SessionStart[0];
  assert.equal(ss.matcher, "startup|resume|clear|compact|fork");
  assert.equal(ss.hooks[0].command, 'node "${CLAUDE_PLUGIN_ROOT}/hooks/session-start.mjs"');
  assert.equal(ss.hooks[0].timeout, 30);
  assert.equal(j.hooks.SubagentStart[0].hooks[0].command, 'node "${CLAUDE_PLUGIN_ROOT}/hooks/subagent-start.mjs"');
});
