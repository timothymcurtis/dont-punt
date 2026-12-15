import path from "node:path";
import { fileURLToPath } from "node:url";
import { settingsPath, readSetting, buildContext, invalidNotice } from "./settings.mjs";

try {
  const file = settingsPath();
  const s = readSetting(file);
  if (s.status === "invalid") {
    process.stdout.write(invalidNotice(s.raw) + "\n");
  } else if (s.mode === "always") {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const ctx = buildContext(path.join(here, "..", "skills", "dont-punt", "SKILL.md"), file);
    if (ctx) process.stdout.write(ctx);
  }
} catch {}
process.exit(0);
