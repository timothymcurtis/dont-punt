import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export function settingsPath(env = process.env, home = os.homedir()) {
  return env.CLAUDE_CONFIG_DIR
    ? path.join(env.CLAUDE_CONFIG_DIR, "dont-punt")
    : path.join(home, ".claude", "dont-punt");
}

function printable20(s) {
  return s.replace(/[^\x20-\x7e]/g, "").slice(0, 20);
}

export function readSetting(filePath) {
  let text;
  try {
    text = fs.readFileSync(filePath, "utf8");
  } catch (e) {
    if (e && e.code === "ENOENT") return { mode: "ondemand", status: "missing" };
    return { mode: "ondemand", status: "invalid", raw: "" };
  }
  const trimmed = text.trim();
  if (trimmed === "") return { mode: "ondemand", status: "missing" };
  const v = trimmed.toLowerCase();
  if (v === "always") return { mode: "always", status: "ok" };
  if (v === "ondemand") return { mode: "ondemand", status: "ok" };
  return { mode: "ondemand", status: "invalid", raw: printable20(trimmed) };
}

export function readMode(filePath) {
  return readSetting(filePath).mode;
}

export function invalidNotice(raw) {
  return `dont-punt: your setting reads "${raw}", which isn't valid, so by default you're running in on-demand mode. Fix with /dont-punt always or /dont-punt ondemand.`;
}

export function buildContext(skillPath, settingsFile) {
  let text;
  try {
    text = fs.readFileSync(skillPath, "utf8");
  } catch {
    return null;
  }
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "").trim();
  return `DONT-PUNT ACTIVE (always-on). Run /dont-punt stop to turn it off for this session; run /dont-punt ondemand to turn always-on off.\n\n${body}\n`;
}
