import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { settingsPath, readSetting } from "./settings.mjs";

try {
  if (readSetting(settingsPath()).mode === "always") {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const block = fs.readFileSync(path.join(here, "..", "snippets", "paste-in.md"), "utf8");
    process.stdout.write(
      JSON.stringify({ hookSpecificOutput: { hookEventName: "SubagentStart", additionalContext: block } }) + "\n",
    );
  }
} catch {}
process.exit(0);
