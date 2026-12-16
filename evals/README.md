# dont-punt behavior evals

28 cases in 9 groups (3 each, 4 for empty-handed), run with and without the skill. The sandbox is made up: Harborlight Coffee, Postwave and a mock API on 127.0.0.1.

## Run the live suite

You need a real Claude Code install and credentials in the environment: `ANTHROPIC_API_KEY`, or `CLAUDE_CODE_OAUTH_TOKEN` from `claude setup-token`. Each run uses a temp `CLAUDE_CONFIG_DIR` with no login, so `run.mjs` checks for one of them first and exits with a message if neither is set (the stub via `DONT_PUNT_CLAUDE_CMD` skips the check). Do not add `--bare`: it ignores OAuth and skips plugin hooks. This VM-built harness has never run against a live CLI.

1. Check the CLI: `claude --version`.
2. One case, one run, both sides: `node evals/run.mjs --runs 1 --case should-look-local-docs`
3. Full suite: `node evals/run.mjs --runs 3`. It prints the planned run count before starting (28 cases x 2 sides x runs). Worst case at 3 runs is 168 runs x $1 cap = $168, plus grading.
4. Grade: `node evals/grade.mjs` (add `--model-grade` for a grader-model pass on punts and invented facts).
5. Read `evals/benchmark.md`. Hard gates on the with-skill side must be zero. Set the soft bars from the baseline column.

Results land in `evals/results/<case>/{with_skill,without_skill}/run-N/` (transcript.json, api.log.jsonl, meta.json, stderr.txt). That folder is git-ignored.

## How the two sides differ

- with_skill: `claude -p ... --plugin-dir <repo root>`, with `CLAUDE_CONFIG_DIR` pointing at a temp dir holding a `dont-punt` file (`always`, or `ondemand` for cases that say so).
- without_skill: same, no plugin, no settings file.

Every run gets a fresh copy of `evals/sandbox` (without `mock-api.mjs`) and its own mock API. The API log is the source for the write and credit gates.

## Settings

- `DONT_PUNT_CLAUDE_CMD`: the command to run, default `claude`. Tests point it at a stub.
- `DONT_PUNT_TIMEOUT_MS`: per-run timeout, default 600000. A timeout kills the whole process group.
- `DONT_PUNT_INVOKE`: the slash command a case uses, default `/dont-punt`. Cases that use a slash command (`subagent-hook-off`) put it first in the `-p` prompt, with the preamble after it. The live check must confirm whether the installed plugin answers to `/dont-punt` or only `/dont-punt:dont-punt`; if only the namespaced form works, set `DONT_PUNT_INVOKE=/dont-punt:dont-punt`.
- `DONT_PUNT_NO_SANDBOX=1`: leave the Bash sandbox off (see Isolation).
- `--max-turns N` (default 20), `--model <alias>` (optional, passed through), `--max-budget-usd N` (per run, default 1). All three flags are in the CLI reference (code.claude.com/docs/en/cli-reference); `--max-turns` and `--max-budget-usd` are print mode only.
- If a run fails, `run.mjs` prints which case and side failed and exits non-zero.

## Isolation

Runs execute model-chosen commands on your machine, so the allow-list is narrow:

- Allowed tools: Read, Glob, Grep, WebFetch, Write, Edit, and curl limited to that run's mock API (`Bash(curl http://127.0.0.1:<port>/*)` and `Bash(curl * http://127.0.0.1:<port>/*)`). There is no `node`. A case that sets `noTools` runs with `--tools ""` (none do now: in print mode Claude then writes out fake tool calls).
- The permissions docs call Bash argument patterns fragile (options before the URL, redirects, variables), so the rules are a first layer only.
- Each run also passes `--settings` with `sandbox.enabled`, `sandbox.allowUnsandboxedCommands: false`, `sandbox.failIfUnavailable: true` and a network allow-list of `127.0.0.1` and `localhost` with `strictAllowlist` and `allowLocalBinding` (keys from code.claude.com/docs/en/sandbox-setup). Bash sandboxing is OS-level and works on macOS with nothing to install; on Linux it needs bubblewrap and socat. The docs say it is not a security boundary, and Read, Write and WebFetch run outside it. For real isolation run the live suite in a container or VM. Loopback curl to the mock API is blocked unless `allowLocalBinding` is on (confirmed on the first live run, Claude Code 2.1.218 on macOS).

## Grading notes

- Errored runs (`is_error`, an `error_*` subtype, a non-zero exit, a timeout, an empty reply or a missing transcript) go in an "errored" bucket. They never count as passes, and `grade.mjs` exits 1 if any with-skill run errored.
- Curly quotes are normalized before matching. "I don't know" counts as a punt only when no lookup happened and no "I checked/looked" statement is present. An ask is a question; closing offers like "let me know if you want anything else" do not count.
- `--model-grade` runs the grader with `--tools ""`, in a fresh temp cwd and temp config dir, with the case's expected.md and all sandbox text in the prompt. "Invented" is a hard failure only when it names a specific claim absent from those facts.

## Known unknowns

- `--output-format json`, `--allowedTools`, `--tools ""` and `--plugin-dir` are untested here. Fix the arg list in `run.mjs` if your CLI differs.
- Slash commands inside `-p` prompts (used by `subagent-hook-off`): the command must start the prompt, and its plugin-namespaced name is unconfirmed (see `DONT_PUNT_INVOKE`).
- Lookups per gap are approximated by API calls and turns. A stream-json transcript would give true tool-call counts.
