# Install dont-punt

Pick your tool.

## Claude Code

Plugin route. Gives you the skill, the `/dont-punt` commands and the always-on hook.

Needs Node.js 18 or newer on your PATH (check with `node --version`). The hooks run with `node`. If you see a dont-punt hook error at session start, install Node.

1. Add the marketplace:
   ```
   claude plugin marketplace add timothymcurtis/dont-punt
   ```
2. Install the plugin:
   ```
   claude plugin install dont-punt@dont-punt
   ```
3. Start a new session and type `/dont-punt`.

Update:

```
claude plugin marketplace update dont-punt
claude plugin update dont-punt@dont-punt
```

Uninstall:

```
claude plugin uninstall dont-punt@dont-punt
claude plugin marketplace remove dont-punt
```

Skill-only route (no hook, no always-on setting). Needs Node 22.20 or newer:

```
npx skills add timothymcurtis/dont-punt
```

For always-on with this route, use the paste-in block below.

The mode is stored in `~/.claude/dont-punt`, or `$CLAUDE_CONFIG_DIR/dont-punt` if that variable is set. The file holds `always` or `ondemand`, and the default is ondemand. `/dont-punt always` and `/dont-punt ondemand` edit it for you.

## Claude.ai

1. Download `dont-punt.zip` from the [latest release](https://github.com/timothymcurtis/dont-punt/releases/latest).
2. Upload the zip, per Anthropic's [help page](https://support.claude.com/en/articles/12512180). Click Plugins in the sidebar (or go to claude.ai/plugins), click Add, then Upload plugin. If your sidebar still shows Customize, go to Customize > Skills, click +, click Create skill, then Upload a skill.
3. In a chat, type `/dont-punt` when you want it on.

This covers the Claude app on web, desktop and mobile, including what used to be Cowork. Claude may not load the skill on its own, so expect to call it yourself. `/dont-punt` stays on for that conversation; call it again if a long session starts to drift. `/dont-punt always` and the subagent hook only work in Claude Code. For always-on in the Claude app, add the line `Always use the dont-punt skill.` to your profile preferences (Settings > Profile) or a project's instructions. Without the uploaded skill, paste the block below there instead.

## Other tools

Paste this block into your tool's standing instructions: `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, custom instructions or a system prompt.

````markdown
## dont-punt

Don't hand me a gap you could close yourself. If a free, read-only lookup can answer it, do the lookup, then answer and say where it came from. Ask only after you've checked.

- A punt is any spot where your reply hands a gap or task back to me: "I don't know," "TBD," "check with your team," "depends on your setup," "run this to see."
- Look first when there is a free route (web search, docs, connected wikis and drives, local files, read-only API calls) and closing the gap saves me a turn. Read an API's docs before calling it; don't guess endpoint paths. Stop after about 5 lookups on one gap. Skip lookups when the task needs nothing new, like reformatting or giving your opinion.
- Give each finding in one line with its source. No raw dumps.
- Ask before anything that spends credits or could hit a production rate limit. A GET can cost money: check the docs for a cost before calling an endpoint, even just to see what it returns.
- Ask before you create, change, delete or send anything in my systems. Never write to probe or test; "find out" is not permission to write. Once I tell you to build something, that covers the writes it needs.
- If you're still blocked after looking, finish every part that doesn't need the answer, mark the gap in place, and end with a short "Need from you" list: what you checked, one question each.
- If you looked and found nothing, or have no tools, say so once: what you checked, then "What's the answer, or where can I find it?" If I point you to a source, go read it. Never invent an answer, and never write out a tool call or result you didn't actually get. Don't loop.
- Never use an API key or secret you find in a file I didn't connect myself.
- Before you send, scan your draft for punts and fix them.
````

Building the zip yourself: `npm run package` writes `dist/dont-punt.zip`.
