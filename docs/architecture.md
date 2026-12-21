# How dont-punt is built

One skill file holds every rule. Two small hooks load it, and a one-word settings file decides when.

## Parts

| Part | What it does |
|---|---|
| `skills/dont-punt/SKILL.md` | The rules. Model-invocable, so Claude can load it on its own when a reply heads toward a punt. |
| `hooks/session-start.mjs` | On `SessionStart`, reads the settings file. If it says `always`, prints the skill body (frontmatter stripped) so Claude Code loads it into context. |
| `hooks/subagent-start.mjs` | On `SubagentStart`, when the setting is `always`, adds the short paste-in block to each subagent's context. Subagents start fresh and never see the session-start text. |
| `hooks/settings.mjs` | Finds and reads the settings file. |
| `snippets/paste-in.md` | The short always-on version of the rules, for Claude.ai instructions, CLAUDE.md, AGENTS.md and other tools. The README and INSTALL include it word for word. |
| `directory/` | The Claude directory edition: the same SKILL.md plus a manifest, icon, README and license, with no hooks or scripts (the directory doesn't accept them from unverified publishers). Rebuilt by `npm run directory`; a test fails if its skill drifts from the main one. |
| `scripts/package.mjs` | Builds `dist/dont-punt.zip` (a `dont-punt/` folder with `SKILL.md`) for Claude.ai upload. Attached to each GitHub release. |

No runtime dependencies. The hooks need Node 18 or newer.

## Settings file

- Path: `$CLAUDE_CONFIG_DIR/dont-punt` if that variable is set, else `~/.claude/dont-punt`.
- Contents: `always` or `ondemand`, trimmed and lowercased. Missing or empty means `ondemand`.
- Anything else also means `ondemand`, and the hook adds a one-line notice so Claude tells the user the setting isn't valid.
- The hooks never block a session: every failure exits 0 with no output.

## Commands

| Command | Effect |
|---|---|
| `/dont-punt` | Rules on for this session. First closes any punts in the last reply. |
| `/dont-punt always` | Writes `always` to the settings file. Rules load in every new session. |
| `/dont-punt ondemand` | Writes `ondemand`. New sessions start without the rules. |
| `/dont-punt stop` | Rules off for this session. The settings file is unchanged. |
| `/dont-punt status` | Reports the saved setting and whether the rules are active now. Writes nothing. |

Any other argument writes nothing and lists the valid options.

## Install routes

1. Claude Code plugin: `claude plugin marketplace add timothymcurtis/dont-punt`, then `claude plugin install dont-punt@dont-punt`. Skill plus hooks.
2. `npx skills add timothymcurtis/dont-punt` (vercel-labs/skills, Node 22.20+). Skill only, no hooks; always-on there means the paste-in block.
3. Claude.ai: upload `dont-punt.zip` from the latest release; paste the block into instructions for always-on.

See [design.md](design.md) for the rules and why, [testing.md](testing.md) for how it's tested, and [releasing.md](releasing.md) for how to ship an update.
