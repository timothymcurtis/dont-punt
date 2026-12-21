<p align="center"><img src="assets/header.svg" alt="dont-punt: Claude looks it up instead of handing the gap back to you" width="880"></p>

# dont-punt

Stops Claude from handing you gaps it could close with a free, read-only lookup.

## Install

Paste this into Claude Code:

> Install the dont-punt plugin from timothymcurtis/dont-punt

Or run the two commands (the hooks need Node.js 18 or newer on your PATH; check with `node --version`):

```
claude plugin marketplace add timothymcurtis/dont-punt
claude plugin install dont-punt@dont-punt
```

Other routes:

- Any agent that supports skills: `npx skills add timothymcurtis/dont-punt` (skill only, no hook, needs Node 22.20+).
- Claude.ai: upload `dont-punt.zip` from the [latest release](https://github.com/timothymcurtis/dont-punt/releases/latest). Steps are in [INSTALL.md](INSTALL.md).

Full steps, update and uninstall are in [INSTALL.md](INSTALL.md).

## What it does

When Claude is about to write "I don't know," "TBD" or "check with your team," it checks first. It searches, reads your docs and files, and makes read-only calls. Then it answers and names the source. If it finds nothing, it says what it checked and asks you once.

Claude is instructed never to write to your systems or spend credits without asking. That is a rule in the prompt, not a hard block, so keep your normal permission prompts on. A strict write-guard hook is planned. Local scratch files (notes, test scripts) and read-only runs are fine.

## Before / After

<img src="assets/before-after.svg" alt="Before: Claude says batch limits vary, so check the API docs. After: Claude says batch sends cap at 500 recipients per call, citing the API reference, and updates the plan." width="880">

Postwave is a made-up email platform used in the examples and evals.

## How it decides

<img src="assets/how-it-works.svg" alt="For each gap: spot it, check for a free read-only route, check it saves you a turn, then look it up and cite the source. Costly reads and writes are asked first. If nothing turns up, it says what it checked and asks once. If still blocked, it finishes the rest and lists what it needs." width="880">

## The rules

1. Look first when a free, read-only route exists and it saves you a turn.
2. Cite the source in one line.
3. Ask before anything that costs credits.
4. Ask before any write, send or delete. Once you say "build it," the writes it needs are covered.
5. Found nothing? Say so once, name what you checked, ask for the answer.
6. Never invent an answer.

## Always on

In Claude Code, run:

```
/dont-punt always
```

The rules then load at the start of every session. Switch back with `/dont-punt ondemand`.

Subagents get a short version of the rules only in always-on mode.

Other commands: `/dont-punt` (on for this session), `/dont-punt stop` (off for this session), `/dont-punt status` (show the saved setting).

The mode is stored in `~/.claude/dont-punt`, or `$CLAUDE_CONFIG_DIR/dont-punt` if that variable is set. The file holds `always` or `ondemand`, and the default is ondemand. `/dont-punt always` and `/dont-punt ondemand` edit it for you.

In the Claude app (web, desktop or mobile), there's no settings file. If you uploaded the skill, add this one line to your profile preferences (Settings > Profile) or a project's instructions:

```
Always use the dont-punt skill.
```

If you didn't upload it, paste the block below there instead. Elsewhere, put the block in `CLAUDE.md`, `AGENTS.md` or `GEMINI.md`.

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

## Does it work?

Measured on 28 eval cases in a made-up sandbox (local docs, a fake wiki, and a mock API that logs every call). Each case ran 3 times with the skill and 3 times without it, in headless Claude Code. Full results are in [`evals/benchmark.md`](evals/benchmark.md).

<img src="assets/results.svg" alt="Live eval: 80 of 84 cases passed with dont-punt (95%) vs 53 of 83 without (64%). 0 runs with unasked writes vs 6. 0 hard-rule breaks vs 7. 6.4 API calls per run vs 11.7." width="880">

Cost per run is about 3% higher with the skill.

## What the plugin runs

- **Two hooks.** `hooks/session-start.mjs` (SessionStart) and `hooks/subagent-start.mjs` (SubagentStart) run with Node. Each reads the one-word settings file and, if it says `always`, prints the rules from this plugin's own files into Claude's context. They make no network calls, write nothing, and exit quietly on any error.
- **One file written, only when you ask.** `/dont-punt always` and `/dont-punt ondemand` have Claude write that one word to `~/.claude/dont-punt` (or `$CLAUDE_CONFIG_DIR/dont-punt`). Nothing else is stored.
- **No data leaves your machine** because of the plugin. Any lookups Claude does are through tools you already have and approve as usual.

## How it compares

Anthropic's [skill authoring guide](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) tells authors "solve, don't punt." This skill holds Claude to the same rule.

The closest skill is `no-obvious-questions` in [agentic-awesome-skills](https://github.com/sickn33/agentic-awesome-skills). It filters questions. dont-punt also catches gaps written into the output and draws a write line.

## License

MIT, copyright Tim Curtis.

The README images embed trimmed copies of DM Sans and DM Mono, both under the [SIL Open Font License 1.1](assets/fonts/OFL-DMSans.txt).

Made by Tim Curtis: [timothycurtis.net](https://timothycurtis.net) and [LinkedIn](https://linkedin.com/in/timothymcurtis).
