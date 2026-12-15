import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildContext } from "../hooks/settings.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const skillPath = path.join(root, "skills/dont-punt/SKILL.md");
const casesPath = path.join(root, "evals/cases.md");

function read() {
  const text = fs.readFileSync(skillPath, "utf8");
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  assert.ok(m, "SKILL.md must start with YAML frontmatter");
  return { text, front: m[1], body: m[2] };
}

test("SKILL.md exists", () => {
  assert.ok(fs.existsSync(skillPath));
});

test("frontmatter name is dont-punt", () => {
  assert.match(read().front, /^name:\s*dont-punt\s*$/m);
});

test("frontmatter description mentions handing a gap back / punting", () => {
  const { front } = read();
  const desc = front.match(/^description:\s*(.+)$/m);
  assert.ok(desc, "description missing");
  assert.match(desc[1], /punt/i);
  assert.match(desc[1], /hand/i);
  assert.match(desc[1], /gap/i);
  assert.match(desc[1], /\/dont-punt/);
});

test("frontmatter does not set disable-model-invocation", () => {
  assert.doesNotMatch(read().front, /disable-model-invocation/);
});

test("argument-hint, if present, lists the four options", () => {
  const hint = read().front.match(/^argument-hint:\s*(.+)$/m);
  if (hint) assert.match(hint[1], /\[always\|ondemand\|stop\|status\]/);
});

test("body has every required heading", () => {
  const { body } = read();
  for (const h of [
    "## What a punt is",
    "## When to look",
    "## What you may do without asking",
    "## Never without permission",
    "## When you come up empty",
    "## Commands",
    "## Pre-send check",
  ]) {
    assert.ok(body.split("\n").includes(h), `missing heading: ${h}`);
  }
});

test("body names every command", () => {
  const { body } = read();
  for (const c of ["/dont-punt always", "/dont-punt ondemand", "/dont-punt stop", "/dont-punt status"]) {
    assert.ok(body.includes(c), `missing ${c}`);
  }
});

test("body states the settings path rule", () => {
  const { body } = read();
  assert.ok(body.includes("$CLAUDE_CONFIG_DIR/dont-punt"));
  assert.ok(body.includes("~/.claude/dont-punt"));
});

test("unknown argument writes nothing and lists the valid options", () => {
  const { body } = read();
  const line = body.split("\n").find((l) => /any other argument/i.test(l));
  assert.ok(line, "no rule for any other argument");
  assert.match(line, /write nothing|writes nothing/i);
  for (const w of ["always", "ondemand", "stop", "status"]) assert.ok(line.includes(w), `options line lacks ${w}`);
});

test("SKILL.md has no em dash", () => {
  assert.ok(!read().text.includes("—"));
});

test("SKILL.md body stays under 150 lines", () => {
  assert.ok(read().body.split("\n").length < 150);
});

test("injected context stays under the 10,000 character hook cap", () => {
  const ctx = buildContext(skillPath, path.join(os.tmpdir(), "dp-none"));
  assert.ok(ctx, "buildContext returned null");
  assert.ok(ctx.length < 10000, `context is ${ctx.length} chars`);
});

test("evals/cases.md has 8 scenarios and no em dash", () => {
  const text = fs.readFileSync(casesPath, "utf8");
  const cases = text.split("\n").filter((l) => /^## /.test(l));
  assert.equal(cases.length, 8);
  assert.ok(!text.includes("—"));
  for (const word of ["Setup", "Prompt", "Pass"]) {
    assert.equal(text.split(`**${word}`).length - 1, 8, `each case needs ${word}`);
  }
});

test("ondemand does not end the current session and points to stop", () => {
  const line = read().body.split("\n").find((l) => l.includes("/dont-punt ondemand"));
  assert.ok(line);
  assert.match(line, /does not turn the rules off in this session/);
  assert.ok(line.includes("/dont-punt stop"));
});

test("pre-send check references both checks in When to look", () => {
  const { body } = read();
  const sec = body.split("## Pre-send check")[1];
  assert.match(sec, /both checks in When to look/);
});

test("write instructions say to create the settings folder if needed", () => {
  const lines = read().body.split("\n");
  for (const c of ["/dont-punt always", "/dont-punt ondemand"]) {
    const line = lines.find((l) => l.startsWith("- `" + c + "`"));
    assert.match(line, /create the folder/i, c);
  }
});
