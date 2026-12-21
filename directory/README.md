# dont-punt

Stops Claude from handing you gaps it could close with a free, read-only lookup.

When Claude is about to write "I don't know," "TBD" or "check with your team," it checks first. It searches the web, reads your docs, files and connected tools, and makes read-only calls. Then it answers and names the source. If it finds nothing, it says what it checked and asks you once. If the task has other parts, it finishes them and marks the gap instead of inventing an answer.

It never writes to your systems, sends anything or spends credits to find something out without asking first. That is an instruction to Claude, not a hard block, so keep your normal permission prompts on.

## Use it

Type `/dont-punt` to turn it on for the current conversation. It first fixes any punts in Claude's last reply, then stays on. Claude can also load it on its own when a reply is heading toward a punt.

For always-on, add this line to CLAUDE.md in Claude Code, or to your profile preferences in the Claude app:

```
Always use the dont-punt skill.
```

## What it runs

Nothing. This edition is a single skill file: instructions for Claude, with no hooks, scripts or network calls of its own. Any lookups Claude does go through tools you already have and approve as usual. It stores nothing.

The GitHub edition adds optional hooks for a saved always-on setting and for subagents: https://github.com/timothymcurtis/dont-punt

## Does it work?

On 28 test cases, run 3 times each with and without the skill, 80 of 84 runs passed with it and 53 of 83 without. With the skill there were no writes nobody asked for and no hard-rule breaks. Cost per run was about 3% higher. Details: https://github.com/timothymcurtis/dont-punt#does-it-work

## License

MIT. By Tim Curtis, https://timothycurtis.net
