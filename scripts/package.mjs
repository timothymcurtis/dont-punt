import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const out = path.join(dist, "dont-punt.zip");

const ALLOWED = ["allowed-tools", "compatibility", "description", "license", "metadata", "name"];
// Claude.ai uploads reject unknown frontmatter keys (e.g. argument-hint), so keep only allowed top-level keys.
export function stripFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/);
  if (!m) return text;
  const kept = [];
  let keep = true;
  for (const line of m[1].split(/\r?\n/)) {
    const k = line.match(/^([A-Za-z0-9_-]+):/);
    if (k) keep = ALLOWED.includes(k[1]);
    if (keep) kept.push(line);
  }
  return `---\n${kept.join("\n")}\n---${m[2]}${text.slice(m[0].length)}`;
}

const stage = fs.mkdtempSync(path.join(os.tmpdir(), "dont-punt-"));
try {
  fs.mkdirSync(path.join(stage, "dont-punt"));
  fs.writeFileSync(
    path.join(stage, "dont-punt", "SKILL.md"),
    stripFrontmatter(fs.readFileSync(path.join(root, "skills", "dont-punt", "SKILL.md"), "utf8")),
  );
  fs.mkdirSync(dist, { recursive: true });
  fs.rmSync(out, { force: true });
  try {
    execFileSync("zip", ["-X", "-D", "-q", "-r", out, "dont-punt"], { cwd: stage });
  } catch (e) {
    if (e && e.code === "ENOENT") {
      console.error("zip not found. Install zip, or download dont-punt.zip from the GitHub Releases page.");
      process.exitCode = 1;
    } else {
      throw e;
    }
  }
  if (!process.exitCode) console.log(`wrote ${path.relative(root, out)}`);
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
