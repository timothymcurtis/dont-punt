import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("package script writes dist/dont-punt.zip with only dont-punt/SKILL.md", () => {
  const zip = path.join(root, "dist", "dont-punt.zip");
  fs.rmSync(zip, { force: true });
  execFileSync("node", ["scripts/package.mjs"], { cwd: root });
  assert.ok(fs.existsSync(zip));
  const out = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" });
  assert.deepEqual(out.split("\n").filter(Boolean), ["dont-punt/SKILL.md"]);
});
