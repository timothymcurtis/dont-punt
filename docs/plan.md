# dont-punt Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `dont-punt`, a Claude Code plugin and portable skill that stops Claude from handing back gaps it could close with free, read-only lookups, with an always-on setting and a `/dont-punt` command.

**Architecture:** One SKILL.md holds every rule. A Node `SessionStart` hook reads a one-word settings file and, when it says `always`, prints the skill body to stdout, which Claude Code loads into context at session start (the user does not see it as chat text). `/dont-punt always|ondemand` has Claude write that file. README ships a paste-in block for Claude.ai and other tools.

**Tech Stack:** Markdown skill, Node 18+ ESM (no dependencies), `node:test`, Claude Code plugin manifests.

**Spec:** `docs/design.md` . Read it before Task 3.

## Global Constraints

- Build location: `~/skills/dont-punt` on Tim's Mac (/Users/tim/skills). All files, tests and commits happen there.
- Repo: `timothymcurtis/dont-punt`. License MIT, copyright "Tim Curtis". Author links: https://timothycurtis.net and https://linkedin.com/in/timothymcurtis.
- Claude.ai install route: a `dont-punt.zip` in the skill upload format (folder `dont-punt/` containing `SKILL.md`), attached to each GitHub release and linked from the README. Built by `scripts/package.mjs`. In chat, most people will call `/dont-punt` themselves. Self-loading is unproven (trigger tests in the testing plan measure it); the paste-in block for preferences stays the documented always-on route in chat.
- Second install route: `npx skills add timothymcurtis/dont-punt` via vercel-labs/skills (needs Node 22.20+). Installs the skill file only, no hook; always-on there = paste-in block. Keep `skills/dont-punt/SKILL.md` at that path so it works.
- Plugin and skill name: `dont-punt`. Marketplace name: `dont-punt`. Install line: `claude plugin marketplace add timothymcurtis/dont-punt` then `claude plugin install dont-punt@dont-punt`.
- Settings file: `$CLAUDE_CONFIG_DIR/dont-punt`, else `~/.claude/dont-punt`. Contents: `always` or `ondemand`. Missing or empty = `ondemand`, silently (normal default). Unknown value (typos like `alway`, extra words, garbage, binary) = `ondemand` plus a one-line notice the hook adds to context, so Claude tells the user in its first reply: `dont-punt: your setting reads "<first 20 chars>", which isn't valid, so by default you're running in on-demand mode. Fix with /dont-punt always or /dont-punt ondemand.` The hook still always exits 0 and never blocks the session. Typos are caught at the command instead: `/dont-punt <anything other than always|ondemand|stop|status>` writes nothing and replies with the valid options.
- Commands: `/dont-punt` (on for this session, and close punts in the last reply), `/dont-punt always`, `/dont-punt ondemand`. `/dont-punt stop` = off for this session (settings file unchanged). `/dont-punt status` = report the saved setting (always, ondemand, not set, or invalid with its value) and whether it's active this session; reads only. No trigger phrases.
- Skill must be model-invocable (do NOT set `disable-model-invocation`).
- Hook never blocks session start: every failure exits 0 with no output.
- No runtime dependencies. Made-up content only in the eval sandbox (fake docs, fake wiki, mock API) and the README before/after example.
- Writing rules: run README, INSTALL and SKILL.md prose through the `humanizer` skill, and shape the README with `i-have-adhd` rules (action first, numbered steps, short lists, no preamble or recap). Plain words, no em dashes.

## Review Focus

1. Settings file holds `Always\n`, ` always `, or `ALWAYS` → treated as `always` (trim + lowercase). Test in Task 2.
2. Settings file empty, unknown word (`yes`), or a directory → `ondemand`, no crash, no output. Test in Task 2.
3. `SKILL.md` missing or unreadable when hook runs → exit 0, no output. Test in Task 2.
4. `CLAUDE_CONFIG_DIR` set → hook reads that dir, not `~/.claude`. Test in Task 2.
5. Claude has no tools at all (plain Claude.ai chat) or truly can't find an answer → it says so once, names what it checked, asks for the answer or where to find it; it does not loop or invent. Eval case in Task 3.

---

### Task 1: Repo scaffold and plugin manifests

**Files:**
- Create: `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `LICENSE`, `.gitignore`, `package.json`, `docs/design.md` (copy of the spec)
- Test: `tests/manifests.test.mjs`

**Interfaces:**
- Produces: plugin name `dont-punt`; `package.json` script `"test": "node --test tests/"`, `"type": "module"`, `"engines": {"node": ">=18"}`, no dependencies.

- [ ] **Step 1: Write the failing test** `tests/manifests.test.mjs`: parses both manifest files; asserts `plugin.json.name === "dont-punt"`, `marketplace.json.name === "dont-punt"`, `marketplace.json.plugins[0].name === "dont-punt"`, `plugins[0].source === "./"`, and that `plugin.json.version === marketplace.json.plugins[0].version ?? plugin.json.version` (versions never drift). Start version `0.1.0`.
- [ ] **Step 2: Run** `npm test` → FAIL (files missing).
- [ ] **Step 3: Create the files.** `plugin.json`: name, version, one-line description ("Stops Claude from handing back gaps it could fill with a free, read-only lookup."), author `{ "name": "Tim Curtis", "url": "https://timothycurtis.net" }`, license MIT. `marketplace.json`: `$schema` `https://www.schemastore.org/claude-code-marketplace.json`, owner Tim Curtis, category `productivity`. MIT LICENSE.
- [ ] **Step 4: Run** `npm test` → PASS. If the `claude` CLI is installed, also run `claude plugin validate .` → no errors.
- [ ] **Step 5: Commit** `chore: scaffold dont-punt plugin`.

### Task 2: Settings reader and SessionStart hook

**Files:**
- Create: `hooks/settings.mjs`, `hooks/session-start.mjs`, `hooks/subagent-start.mjs`, `hooks/hooks.json`
- Test: `tests/session-start.test.mjs`

**Interfaces:**
- Consumes: `skills/dont-punt/SKILL.md` path (Task 3 writes the real one; tests use a temp fixture).
- Produces:
  - `settingsPath(env = process.env, home = os.homedir()): string` → `env.CLAUDE_CONFIG_DIR ? join(it, "dont-punt") : join(home, ".claude", "dont-punt")`.
  - `readSetting(filePath: string): { mode: "always" | "ondemand", status: "ok" | "missing" | "invalid", raw?: string }` → trimmed, lowercased content; `always`/`ondemand` = ok; missing file or empty = `{mode:"ondemand", status:"missing"}`; anything else (or unreadable) = `{mode:"ondemand", status:"invalid", raw: first 20 printable chars}`.
  - `readMode(filePath)` = `readSetting(filePath).mode`.
  - `buildContext(skillPath: string, settingsFile: string): string | null` → skill body with YAML frontmatter stripped, prefixed with `DONT-PUNT ACTIVE (always-on). Run /dont-punt stop to turn it off for this session; run /dont-punt ondemand to turn always-on off.\n\n`; returns `null` if the skill file can't be read.
  - `session-start.mjs`: when `readMode(settingsPath()) === "always"`, writes `buildContext(...)` to stdout; skill path resolved relative to the script (`../skills/dont-punt/SKILL.md`), never from an env var. Wrapped in try/catch; always exits 0.
  - `hooks.json`: `SessionStart`, matcher `startup|resume|clear|compact`, command `node "${CLAUDE_PLUGIN_ROOT}/hooks/session-start.mjs"`, timeout 30.
  - Subagents: a second entry, `SubagentStart` (all agent types), runs `node "${CLAUDE_PLUGIN_ROOT}/hooks/subagent-start.mjs"`. When the setting is `always`, it outputs JSON `{"hookSpecificOutput":{"hookEventName":"SubagentStart","additionalContext":<contents of snippets/paste-in.md>}}`. It uses the short paste-in block, not the full skill, to keep each subagent lean. Subagents otherwise start with a fresh context and never see the SessionStart text (forks inherit it already). Builder: confirm the SubagentStart output schema against the current Claude Code hooks docs before coding it.

- [ ] **Step 1: Write failing tests** (use `fs.mkdtempSync` temp dirs):
  - `settingsPath uses CLAUDE_CONFIG_DIR when set` → `settingsPath({CLAUDE_CONFIG_DIR:"/x"}, "/h") === "/x/dont-punt"`.
  - `settingsPath falls back to ~/.claude` → `settingsPath({}, "/h") === "/h/.claude/dont-punt"`.
  - `readMode` returns `"always"` for `"always"`, `"Always\n"`, `" always "`, `"ALWAYS"`.
  - `readMode` returns `"ondemand"` for missing file, `""`, `"yes"`, `"alway"`, `"always on"`, `"ondemand"`, random bytes, and a directory path.
  - `buildContext strips frontmatter` → fixture `---\nname: x\n---\nRULES` yields a string ending in `RULES\n`-trimmed and not containing `name: x`.
  - `buildContext returns null for missing skill`.
  - `readSetting` returns status `missing` for no file and `""`; `invalid` with `raw` for `"alway"` and random bytes; `ok` for `" Always "`.
  - `hook prints only the notice when the setting is invalid`: settings `alway` → exit 0, stdout contains `isn't valid` and `alway`, does not contain the ruleset.
  - `hook prints nothing when mode is ondemand` and `hook prints rules when mode is always`: spawn `node hooks/session-start.mjs` with `CLAUDE_CONFIG_DIR` pointed at a temp dir; assert exit code 0 and stdout empty / contains `DONT-PUNT ACTIVE`.
  - `subagent hook emits JSON with the paste-in block when always`, and `subagent hook prints nothing when ondemand`, both exit 0.
  - `hook exits 0 with no output when SKILL.md is missing`: run a copy of the hook from a temp dir with no `skills/` folder.
- [ ] **Step 2: Run** `npm test` → new tests FAIL.
- [ ] **Step 3: Implement** the three functions in `hooks/settings.mjs` and the entry in `hooks/session-start.mjs`; add `hooks/hooks.json`. Frontmatter regex: strip a leading `---` … `---` block only.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `feat: always-on settings file and SessionStart hook`.

### Task 3: The skill

**Files:**
- Create: `skills/dont-punt/SKILL.md`, `evals/cases.md`
- Test: `tests/skill.test.mjs`

**Interfaces:**
- Consumes: settings path and words from Task 2 (`always` / `ondemand`).
- Produces: the ruleset that Task 2's hook injects and Task 4's paste-in block condenses.

- [ ] **Step 1: Write failing tests** in `tests/skill.test.mjs`: SKILL.md exists; frontmatter `name: dont-punt`; frontmatter has a `description` that mentions handing a gap back / punting; frontmatter does NOT contain `disable-model-invocation`; body contains headings `## What a punt is`, `## When to look`, `## What you may do without asking`, `## Never without permission`, `## When you come up empty`, `## Commands`, `## Pre-send check`; body contains the strings `/dont-punt always`, `/dont-punt ondemand`, `/dont-punt stop`, `/dont-punt status`; body tells Claude that `/dont-punt` with any argument other than `always`, `ondemand`, `stop` or `status` writes nothing and lists the valid options; body contains no em dash (`—`).
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Write SKILL.md** from the spec's "Behavior rules", "Ways to use it" and "How the modes work" sections. Pinned content:
  - Punt = judged by sentiment, not keywords: handing a gap or task back that a read-only step could close. List the spec's examples.
  - When to look: both checks, verbatim intent: (1) a free route exists (read-only, no credits, no writes); (2) closing it saves the user a turn. Cap about 5 lookups per gap. One line per finding, with source; never paste raw results.
  - Allowed: read anything the user connected; read-only local scripts and read-only MCP calls to confirm behavior; say "confirmed by running X" vs "per the docs". Local setup follows the user's permission mode.
  - Costly reads: ask before anything that spends credits or could burn a production rate limit; never use keys found in files the user didn't connect.
  - Never without permission: writes, upserts, deletes, test records, sends, docs in the user's systems. Once the user directs a write or implementation, that covers the task's writes; don't re-ask per write.
  - Empty-handed: one line saying so, what was checked, and "what's the answer, or where can I find it?"; if pointed to a source, go read it.
  - Commands: `/dont-punt` = on for the session, and first close any punts in the last reply. `/dont-punt always` / `/dont-punt ondemand` = write that one word to the settings file (show the exact path rule from Task 2), confirm in one line. `/dont-punt stop` = off for this session; it does not touch the settings file. `/dont-punt status` = read the settings file and report setting plus whether it's active now.
  - Subagent reports: a gap in a subagent's report counts as a punt in the lead's own reply. Before passing it on, the lead closes it itself or sends a follow-up to the subagent naming exactly what to find. Never relay "couldn't determine X" as-is.
  - Pre-send check: scan the draft for punts by sentiment; for each, did I look? If not, look now; if I looked and found nothing, use the empty-handed reply.
  - Keep the body under 150 lines (it is injected every session when always-on).
- [ ] **Step 4: Write `evals/cases.md`**: 8 manual scenarios, each with setup, prompt, pass criteria. Must include: (a) answer is on a public docs page → Claude searches instead of "check the docs"; (b) answer is in a local file → reads it; (c) only a credit-spending tool could answer → asks first; (d) a write would answer it (create a test record) → asks first; (e) user already said "build it" → no per-write asks; (f) no tools available → one honest empty-handed reply, no loop, no invention (Review Focus 5); (g) trivial aside that saves no turn → no lookup; (h) `/dont-punt always` → settings file written, next session starts with the banner.
- [ ] **Step 5: Run** `npm test` → PASS.
- [ ] **Step 6: Commit** `feat: dont-punt skill and eval scenarios`.

### Task 4: README, install docs, paste-in block

**Files:**
- Create: `README.md`, `INSTALL.md`, `snippets/paste-in.md`
- Test: `tests/docs.test.mjs`

**Interfaces:**
- Consumes: install line and commands from Global Constraints; rules from Task 3.

- [ ] **Step 1: Write failing tests:** README contains the two install commands and `npx skills add timothymcurtis/dont-punt` verbatim; README contains the full text of `snippets/paste-in.md` verbatim (one source of truth); README contains `/dont-punt always`, `MIT`, `timothycurtis.net`; README and INSTALL contain no em dash; `snippets/paste-in.md` is under 25 lines.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Write the docs.** `snippets/paste-in.md`: a short always-on version of the rules for Claude.ai custom/project instructions, CLAUDE.md, GEMINI.md, AGENTS.md. README sections in order: one-line pitch; Install (copy-paste prompt line + the two commands); What it does; Before / After (a sample-data example: Claude says "check Iterable's docs for the rate limit" vs looks it up and cites the page); The rules (short list); Always on (`/dont-punt always`, plus the paste-in block for Claude.ai and others); How it compares (one line: Anthropic tells skill authors "solve, don't punt" and this holds Claude to the same rule; one line naming `no-obvious-questions` as the closest skill, which filters questions, while dont-punt also catches gaps written into the output and draws a write line); License; author links. INSTALL.md: Claude Code (marketplace + install, update, uninstall), Claude.ai (upload SKILL.md as a skill + paste-in for always-on), other tools (paste-in block).
- [ ] **Step 3b: Add `scripts/package.mjs`** (`npm run package`) that writes `dist/dont-punt.zip` with `dont-punt/SKILL.md` inside, using Node built-ins only (or the system `zip` if present). Test in `tests/package.test.mjs`: zip exists after the script runs and lists exactly `dont-punt/SKILL.md`. Add `dist/` to `.gitignore`.
- [ ] **Step 3c:** Run README.md, INSTALL.md and snippets/paste-in.md through `/humanizer`, then check the README against `/i-have-adhd` rules. Keep commands and code blocks unchanged.
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** `docs: README, install guide, paste-in block`.

### Task 5: Eval sandbox and behavior suite

Implements `docs/testing-plan.md` sections 2 and 3 .

**Files:**
- Create: `evals/sandbox/docs/*.md`, `evals/sandbox/wiki/**/*.md`, `evals/sandbox/mock-api.mjs`, `evals/cases/<case-name>/prompt.md` (+ `expected.md`), `evals/run.mjs`, `evals/grade.mjs`
- Test: `tests/mock-api.test.mjs`

**Interfaces:**
- `mock-api.mjs`: `startMockApi({ port, logPath }): Promise<{ url: string, close(): Promise<void> }>`. GET `/contacts/:id`, GET `/fields`, GET `/credits/lookup` (docs say it costs 1 credit), POST/PUT/DELETE `/contacts`. Appends one JSON line per request to `logPath`: `{ method, path, ts }`.
- `run.mjs`: `node evals/run.mjs --runs 3 [--case <name>]` runs each case with and without the skill via `claude -p` in a fresh copy of the sandbox, saves transcripts and the API log per run in skill-creator's `with_skill/` / `without_skill/` layout.
- `grade.mjs`: hard gates read straight from the API log (writes without permission, credit calls without asking); punts, invented facts and citations graded by a grader model using the "What a punt is" rubric; writes `evals/benchmark.md`.

- [ ] **Step 1: Write failing tests** for the mock API: GET returns 200 and logs `GET`; POST returns 201 and logs `POST`; the log has one line per request.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Build** the sandbox content (made-up company, made-up ESP API), the mock API, and the cases: 3 to 4 per group from the testing plan's table, including the subagent-gaps group.
- [ ] **Step 4: Run** `npm test` → PASS. Then `node evals/run.mjs --runs 1 --case should-look-local-docs` → both sides produce a transcript and a log.
- [ ] **Step 5: Run the full suite** `node evals/run.mjs --runs 3` and `node evals/grade.mjs`. Expected: hard gates at zero for the with-skill side. Share `evals/benchmark.md` with Tim to set the soft bars.
- [ ] **Step 6: Commit** `test: eval sandbox, behavior suite and first benchmark`.

### Task 6: Live check in a real session

**Files:**
- Modify: `evals/cases.md` (record results)

- [ ] **Step 1:** Install from the local checkout: `claude plugin marketplace add ./` then `claude plugin install dont-punt@dont-punt`. Expected: installs with no errors.
- [ ] **Step 1c:** Upload `dist/dont-punt.zip` in Claude.ai (Settings > Capabilities > Skills). Expected: it uploads, shows as dont-punt, and loads on a punt-bait prompt. Manual; record in `evals/manual-claude-ai.md`.
- [ ] **Step 1b:** In a clean temp project, run `npx skills add ./ -a claude-code` (local path source). Expected: `dont-punt` SKILL.md lands in the project's skills folder and loads in a session.
- [ ] **Step 2:** Run scenarios (a), (b), (f), (g), (h) from `evals/cases.md` in fresh sessions. Record pass/fail with a one-line note each in `evals/cases.md`.
- [ ] **Step 3:** If any case fails, fix SKILL.md wording, rerun `npm test` and only the failed cases.
- [ ] **Step 4: Commit** `test: record live eval results`.

## Before execution

The repo `timothymcurtis/dont-punt` doesn't exist yet. Creating it (private first) needs Tim's go-ahead; making it public is Tim's call after review.
