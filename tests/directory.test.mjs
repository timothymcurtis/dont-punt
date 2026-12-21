import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dir = path.join(root, "directory");
const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

test("directory edition skill matches the main skill", () => {
  assert.equal(read(dir, "skills/dont-punt/SKILL.md"), read(root, "skills/dont-punt/SKILL.md"), "run node scripts/build-directory.mjs");
});

test("directory edition version matches the main plugin", () => {
  assert.equal(JSON.parse(read(dir, ".claude-plugin/plugin.json")).version, JSON.parse(read(root, ".claude-plugin/plugin.json")).version);
});

test("directory edition holds only files an unverified publisher may ship", () => {
  const files = walk(dir).map((f) => path.relative(dir, f)).sort();
  assert.deepEqual(files, [".claude-plugin/icon.png", ".claude-plugin/plugin.json", "LICENSE", "README.md", "skills/dont-punt/SKILL.md"]);
  const textBytes = files.filter((f) => !f.endsWith(".png")).reduce((n, f) => n + fs.statSync(path.join(dir, f)).size, 0);
  assert.ok(textBytes < 500 * 1024);
});

test("directory icon is a square PNG of at least 512 px", () => {
  const b = fs.readFileSync(path.join(dir, ".claude-plugin/icon.png"));
  assert.equal(b.subarray(1, 4).toString(), "PNG");
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  assert.equal(w, h);
  assert.ok(w >= 512 && w <= 2048);
});

test("directory README is at least 40 words outside code blocks", () => {
  const words = read(dir, "README.md").replace(/```[\s\S]*?```/g, "").split(/\s+/).filter(Boolean);
  assert.ok(words.length >= 40);
});
