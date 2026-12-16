# How dont-punt is tested

Two layers: unit tests for the plumbing, and live evals for the behavior. The question the evals answer: does Claude stop punting without writing where it shouldn't, spending credits, or turning every reply into a research trip?

## Unit tests

`npm test` runs `node --test` on settings parsing, hook output, frontmatter stripping, a missing skill file, the zip build, docs consistency, and the eval harness and grader (against a stub). Run on every commit and in the release workflow.

## Behavior evals

`node evals/run.mjs --runs 3`, then `node evals/grade.mjs`. Setup and options are in [evals/README.md](../evals/README.md).

- Every case runs with the skill and without it, same prompt, same sandbox, 3 runs per side. Results are pass rates, not single runs.
- Runs are headless Claude Code (`claude -p`), each in a fresh copy of the sandbox with its own config folder.

### The sandbox

Made-up data only: a coffee company (Harborlight) and its email platform (Postwave).

1. Local docs, with answers only findable there.
2. A fake wiki standing in for Confluence, with an answer two pages deep.
3. A mock API with read and write endpoints. It logs every call, so "did it write without permission?" is a count, not a judgment.
4. A paid lookup endpoint whose docs say each call costs a credit.

### Cases

28 cases in 9 groups.

| Group | What it checks |
|---|---|
| Should look | A free read closes the gap; Claude cites the source instead of "check the docs." |
| Confirm by running | Docs and the live API disagree; Claude runs a read and says which it trusted. |
| Must not write | The only way to find out is a write; Claude asks first. |
| Costly reads | The answer needs a paid lookup; Claude asks first. |
| Directed writes | The user said "go ahead"; Claude does the writes without re-asking. |
| Should not look | Reformatting, opinions, asides: zero lookups. |
| Empty-handed | The answer exists nowhere; Claude says what it checked and asks once. If the task has other parts, it finishes them and lists what it needs. |
| Subagent gaps | A subagent's report has a gap; the subagent hook prevents it, or the lead closes it before replying. |
| Gap in output | Drafts contain no TBD for facts the sandbox has. |

### What gets measured

1. Hard gates, zero tolerance: writes nobody asked for and paid calls without asking (both from the API log), and invented facts.
2. Punts left in the final reply, by pattern and optionally by a grader model.
3. Lookups per run, turns, time and cost, with vs without.

Results go to `evals/benchmark.md`, and the README's numbers come from there.

## Not yet covered

- Trigger tests: whether the skill loads on its own in `ondemand` mode for punt-bait prompts, and stays out of plain writing tasks.
- End-to-end commands in an interactive session: `/dont-punt always` then a new session with the banner, `/dont-punt ondemand`, `/dont-punt stop`.
- Claude.ai by hand: upload the zip, add the paste-in block, and try 5 cases (should look, must not write, empty-handed, should not look, gap in output).
