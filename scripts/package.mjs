import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const out = path.join(dist, "dont-punt.zip");

const stage = fs.mkdtempSync(path.join(os.tmpdir(), "dont-punt-"));
try {
  fs.mkdirSync(path.join(stage, "dont-punt"));
  fs.copyFileSync(
    path.join(root, "skills", "dont-punt", "SKILL.md"),
    path.join(stage, "dont-punt", "SKILL.md"),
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
