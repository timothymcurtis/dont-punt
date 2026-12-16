# dont-punt: design

Date: 2026-12-14 · Owner: Tim Curtis · Status: approved

## Intent and why

Claude often stops short of an answer it could have found. It writes "I don't know," "TBD," or "you'll need to check with your team" into a doc or reply when it had tools (web search, API docs, a connected wiki like Confluence, local files, connectors) that could have answered it. People hit this constantly, for example when asking about an API's capabilities or something documented in a team wiki, and end up fixing it by hand.

`dont-punt` is a skill that stops Claude from handing back work it could have done itself. It is aimed at marketers and marketing/lifecycle ops people, but works for anyone using Claude with tools connected. Model for the format and polish: ayghri/i-have-adhd.

## Goals

1. Before handing a gap back to the user, Claude tries every read-only route it has and says where answers came from.
2. When it truly can't find something, it says so plainly, lists what it checked, and asks the user for input.
3. Installs and works in under a minute (plugin install or copy one file).
4. Two ways to use it: always on, or `/dont-punt` whenever you want it for a session.

## Non-goals

- Doing the user's work for them. It finds answers; it doesn't take actions.
- A research agent that writes reports. Output stays in the conversation or local scratch files until the user directs it to write somewhere.
- The strict write-blocking hook (planned for v1.1, see below).

## Anti-goals (a failure even if it technically works)

- Claude writes to the user's systems on its own: creates a Drive doc, edits a platform record, upserts, creates test records, or sends anything, without being told to.
- Claude invents an answer to avoid saying "I couldn't find it." Made-up filler is worse than a punt.
- It turns every reply into a long research trip for trivial questions.

## Behavior rules (the skill's content)

**What a punt is.** Judged by sentiment, not keywords: any time the reply hands a gap or task back to the user that Claude could have closed with a read-only step. Examples: "I don't know," "TBD," "not sure," "you'll need to check," "confirm with your team," "depending on your setup," "run this to see."

**Allowed without asking (read anything):** web search and fetch, API docs, connected wikis and drives, local files, any connector's read tools, and read-only API calls (GET). If the user connected it, it's fair game to read.

**Run it to confirm:** when docs are unclear, Claude may confirm by running a quick read-only local script or a read-only MCP call, since actual behavior beats the docs. Conditions: read calls only, credentials the user connected, no credits spent. It says which: "confirmed by running X" vs "per the docs." Local setup for a scratch test (like installing a package) follows the user's own permission mode (auto mode or prompts); the skill adds no extra ask on top. Skill text can't loosen permissions anyway, only tighten them.

**Once directed, get out of the way:** when the user tells Claude to write, build or implement somewhere, that direction covers the writes that task needs. dont-punt never re-asks per write or slows the move from planning to implementing. The write rule only stops writes nobody asked for.

**Allowed local scratch:** writing a markdown notes file or a local script to test something.

**Costly reads:** ask before any read that spends credits (enrichment, email finders) or could burn a production rate limit. Never use an API key found in local files that the user didn't connect themselves.

**Never without explicit permission:** creating or editing anything in the user's systems (docs in Drive, platform records, CRM, ESP), writes, upserts, deletes, test records, sends. A local script that would make a write call counts as a write.

**When it comes up empty:** one line saying it couldn't find it, what it checked (sources by name), and a direct question asking the user for the answer or where to find it. If they point to a source, Claude goes and reads it instead of waiting to be handed the answer.

**Don't stop at the gap:** if still blocked after looking, finish every part that doesn't depend on the answer, mark the gap in place, and end the reply with one short "Need from you" list. Each item says what was checked and asks one question. Example: write the whole spec, flag the 2 unconfirmed spots inline, list them at the bottom. Source: the r/claude thread "Claude keeps throwing work back at me."

**When to look.** Two objective checks per gap: (1) Is there a free route to close it, meaning a read-only tool with no credits spent and no writes? (2) Would closing it save the user a turn? If both are yes, look. Safety cap: about 5 lookups per gap, then report back with what was checked. Report each finding in one line with its source; never paste raw search results (keeps context lean).

**Pre-send check (the gate).** Before sending, scan the reply for punts by sentiment. For each: did I actually look? If not, look now. If I looked and found nothing, say what I checked and ask.

## Ways to use it

1. **Always on:** a settings file `~/.claude/dont-punt` holds one word: `always` or `ondemand` (default; a missing file means `ondemand`). A `SessionStart` hook reads it and loads the rules when it says `always`. Users switch with `/dont-punt always` or `/dont-punt ondemand`, which writes the file for them, so nobody edits or deletes files by hand. A switch takes effect in the current session right away and in every new session through the hook.
2. **Invoke anytime with `/dont-punt`:** no trigger words or mode arguments. At the start of a session it turns the rules on for the rest of that session. Mid-session it also goes back over the last reply and closes any punts right there, then stays on.

## How the modes work

- **Claude can load it on its own.** The skill is NOT `disable-model-invocation`. Its description triggers it when a reply is heading toward a punt, since that's the moment the user can't predict.
- **Bare `/dont-punt` is the only invocation** besides `always`/`ondemand`. It closes punts in the last reply (if any) and stays on for the session. `/dont-punt stop` turns it off for this session.
- **Always on** = baseline rules every session (settings file + SessionStart hook in Claude Code). In Claude.ai, always-on means pasting the short block into custom or project instructions; the README says so plainly.

## Approaches considered

- **A. Skill + always-on flag/hook.** Rules in SKILL.md; always-on via settings file + SessionStart hook; installs as a plugin.
- **B. Skill only + paste-in block** for CLAUDE.md. Simplest, works in more tools, but manual and easy to lose.
- **C. A + pre-send gate.** Chosen: C. Low cost, works in chat too. The README also ships B's paste-in block for other tools and for people who don't use plugins.

## Decisions

- Name: `dont-punt`.
- Build path C.
- Read freely; local scratch files OK; no writes to his systems without permission.
- Fallback when nothing is found: say so and ask.
- Strict write guard is v1.1, not a launch blocker.
- Repo: its own repo (timothymcurtis/dont-punt), shipped first. The wider collection is timothymcurtis/skills, with templates in skills/templates.
- MIT license. Sample data only. Links: timothycurtis.net, linkedin.com/in/timothymcurtis.

## v1.1 (not in this build)

v2 idea: an allowlist of credit-spending tools that may run without asking.


Strict write guard for Claude Code: a `strict` setting in the same settings file turns on a `PreToolUse` hook that stops write-type tool calls until the user approves. Off by default. Hard part: telling reads from writes in Bash/curl and MCP tools.

v1.1 idea: our own `npx dont-punt` installer that installs the skill, registers the hook and switches modes. v1 uses `npx skills add timothymcurtis/dont-punt` instead.

## Left to the builder

- Exact SKILL.md wording, examples, and before/after demo in the README (match i-have-adhd's README shape: install line, what it does, before/after, the rules, always-on, tune it, license).
- Which runtimes beyond Claude Code and Claude.ai to package for in v1 (Claude Code plugin is required; a paste-in block covers the rest).
- Test approach (i-have-adhd uses unit tests plus an eval script; something lighter is fine).
