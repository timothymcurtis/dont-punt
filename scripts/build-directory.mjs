// Builds directory/, the Claude directory edition: skill, manifest, icon, README and license only.
// The directory accepts no hooks or scripts from unverified publishers, so this edition has none.
// Run after changing skills/dont-punt/SKILL.md or the version: node scripts/build-directory.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { directorySkill } from "./directory-skill.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "directory");
const plugin = JSON.parse(fs.readFileSync(path.join(root, ".claude-plugin", "plugin.json"), "utf8"));

fs.mkdirSync(path.join(dir, ".claude-plugin"), { recursive: true });
fs.mkdirSync(path.join(dir, "skills", "dont-punt"), { recursive: true });
fs.writeFileSync(
  path.join(dir, "skills", "dont-punt", "SKILL.md"),
  directorySkill(fs.readFileSync(path.join(root, "skills", "dont-punt", "SKILL.md"), "utf8")),
);
fs.copyFileSync(path.join(root, "LICENSE"), path.join(dir, "LICENSE"));
fs.writeFileSync(
  path.join(dir, ".claude-plugin", "plugin.json"),
  JSON.stringify({
    name: plugin.name,
    displayName: "Don't Punt",
    version: plugin.version,
    description: plugin.description,
    author: plugin.author,
    homepage: "https://github.com/timothymcurtis/dont-punt",
    repository: "https://github.com/timothymcurtis/dont-punt",
    documentationUrl: "https://github.com/timothymcurtis/dont-punt#readme",
    supportUrl: "https://github.com/timothymcurtis/dont-punt/issues",
    privacyPolicyUrl: "https://github.com/timothymcurtis/dont-punt/blob/main/PRIVACY.md",
    license: plugin.license,
    keywords: ["research", "lookups", "honesty", "productivity"],
  }, null, 2) + "\n",
);
// assets/icon.png: a "?" in DM Sans Bold, struck through in mint, with a mint footnote "1". 1024 px. Rendered once with headless Chrome.
fs.copyFileSync(path.join(root, "assets", "icon.png"), path.join(dir, ".claude-plugin", "icon.png"));

console.log(`wrote directory/ (v${plugin.version})`);
