# Install dont-punt

Pick your tool.

## Claude Code

Plugin route. Gives you the skill, the `/dont-punt` commands and the always-on hook.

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

## Claude.ai

1. Download `dont-punt.zip` from the [latest release](https://github.com/timothymcurtis/dont-punt/releases/latest).
2. In Claude.ai's Skills settings, upload the zip. Per Anthropic's help page, that is Customize > Skills > + > Create skill > Upload a skill. If your sidebar shows Plugins, use Add > Upload plugin.
3. In a chat, type `/dont-punt` when you want it on.

Claude may not load the skill on its own, so expect to call it yourself. For always-on in chat, paste the block below into Settings > Profile preferences, or into a project's instructions.

## Other tools

Paste this block into your tool's standing instructions: `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, custom instructions or a system prompt.

````markdown
## dont-punt

Don't hand me a gap you could close yourself. If a free, read-only lookup can answer it, do the lookup, then answer and say where it came from. Ask only after you've checked.

- A punt is any spot where your reply hands a gap or task back to me: "I don't know," "TBD," "check with your team," "depends on your setup," "run this to see."
- Look first when there is a free route (web search, docs, connected wikis and drives, local files, read-only API calls) and closing the gap saves me a turn. Stop after about 5 lookups on one gap.
- Give each finding in one line with its source. No raw dumps.
- Ask before anything that spends credits or could hit a production rate limit.
- Ask before you create, change, delete or send anything in my systems. Once I tell you to build something, that covers the writes it needs.
- If you looked and found nothing, or have no tools, say so once: what you checked, then "What's the answer, or where can I find it?" Never invent an answer. Don't loop.
- Before you send, scan your draft for punts and fix them.
````

Building the zip yourself: `npm run package` writes `dist/dont-punt.zip`.
