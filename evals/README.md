# dont-punt behavior evals

27 cases in 9 groups (3 each), run with and without the skill. The sandbox is made up: Harborlight Coffee, Postwave and a mock API on 127.0.0.1.

## Run the live suite

You need a real Claude Code install, logged in. This VM-built harness has never run against one, so the flags below are unverified.

1. Check the CLI: `claude --version`.
2. One case, one run, both sides: `node evals/run.mjs --runs 1 --case should-look-local-docs`
3. Full suite: `node evals/run.mjs --runs 3`
4. Grade: `node evals/grade.mjs` (add `--model-grade` for a grader-model pass on punts and invented facts).
5. Read `evals/benchmark.md`. Hard gates on the with-skill side must be zero. Set the soft bars from the baseline column.

Results land in `evals/results/<case>/{with_skill,without_skill}/run-N/` (transcript.json, api.log.jsonl, meta.json, stderr.txt). That folder is git-ignored.

## How the two sides differ

- with_skill: `claude -p ... --plugin-dir <repo root>`, with `CLAUDE_CONFIG_DIR` pointing at a temp dir holding a `dont-punt` file (`always`, or `ondemand` for cases that say so).
- without_skill: same, no plugin, no settings file.

Every run gets a fresh copy of `evals/sandbox` (without `mock-api.mjs`) and its own mock API. The API log is the source for the write and credit gates.

## Settings

- `DONT_PUNT_CLAUDE_CMD`: the command to run, default `claude`. Tests point it at a stub.
- `DONT_PUNT_TIMEOUT_MS`: per-run timeout, default 600000.
- If a run fails, `run.mjs` prints which case and side failed and exits non-zero.

## Known unknowns

- A temp `CLAUDE_CONFIG_DIR` has no login state. If runs fail to authenticate, set `ANTHROPIC_API_KEY` for the run.
- `--output-format json`, `--allowedTools`, `--tools ""` and `--plugin-dir` are untested here. Fix the arg list in `run.mjs` if your CLI differs.
- Slash commands inside `-p` prompts (used by `subagent-hook-off`) may not work. If not, that case needs another way to turn the rules on.
- Lookups per gap are approximated by API calls and turns. A stream-json transcript would give true tool-call counts.
