import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const has = (cmd, args) => spawnSync(cmd, args, { stdio: "ignore" }).error === undefined;
const skip = has("zip", ["-v"]) && has("unzip", ["-v"]) ? false : "zip or unzip not installed";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("package script writes dist/dont-punt.zip with only dont-punt/SKILL.md", { skip }, () => {
  const zip = path.join(root, "dist", "dont-punt.zip");
  fs.rmSync(zip, { force: true });
  execFileSync(process.execPath, ["scripts/package.mjs"], { cwd: root });
  assert.ok(fs.existsSync(zip));
  const out = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" });
  assert.deepEqual(out.split("\n").filter(Boolean), ["dont-punt/SKILL.md"]);
});

test("zipped SKILL.md frontmatter has only keys Claude.ai accepts", { skip }, () => {
  const zip = path.join(root, "dist", "dont-punt.zip");
  execFileSync(process.execPath, ["scripts/package.mjs"], { cwd: root });
  const text = execFileSync("unzip", ["-p", zip, "dont-punt/SKILL.md"], { encoding: "utf8" });
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(m, "frontmatter present");
  const keys = m[1].split("\n").map((l) => l.match(/^([A-Za-z0-9_-]+):/)?.[1]).filter(Boolean);
  const allowed = ["allowed-tools", "compatibility", "description", "license", "metadata", "name"];
  assert.ok(keys.includes("name") && keys.includes("description"));
  for (const k of keys) assert.ok(allowed.includes(k), `disallowed key: ${k}`);
  assert.ok(!text.includes("argument-hint"));
});
