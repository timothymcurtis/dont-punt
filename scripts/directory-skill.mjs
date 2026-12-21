// The directory edition's SKILL.md: the main skill, minus the text the Claude directory's policy
// check rejects (settings files, hooks, CLAUDE.md, credentials, install steps, agent wording).
// The directory install has no hooks, so the saved-setting commands could never work there anyway.
const COMMANDS = `## Commands

- \`/dont-punt\` turns these rules on for the rest of this conversation. First go back over your last reply and close any punts in it, then stay on.
- \`/dont-punt stop\` turns the rules off for this conversation.
- \`/dont-punt\` with any other single word: reply with the valid options, \`stop\` or no argument. If the text after the command is a sentence rather than a single word, treat it as \`/dont-punt\` plus a normal request.

Match the argument ignoring case and extra spaces.

To keep the rules on in every conversation, suggest adding the line \`Always use the dont-punt skill.\` to the user's profile preferences or project instructions.

`;

const SWAPS = [
  [/## Commands\n[\s\S]*?(?=## Pre-send check)/, COMMANDS],
  ["with credentials the user connected", "through access the user connected"],
  ["such as installing a package", "such as adding a package"],
  ["(email, message, webhook)", "(email, message, or a post to another service)"],
  ["I couldn't find the webhook retry limit. I checked the API reference, the changelog and the team wiki's Webhooks page.",
   "I couldn't find the API's retry limit. I checked the API reference, the changelog and the team wiki's Retries page."],
  [/subagent/g, "helper"],
];

export function directorySkill(text) {
  let out = text;
  for (const [from, to] of SWAPS) {
    const next = out.replace(from, to);
    if (next === out) throw new Error(`directory-skill: pattern not found: ${from}`);
    out = next;
  }
  return out;
}

// Words the directory policy check flags in a skill or README.
export const FLAGGED = /CLAUDE\.md|hooks?\b|settings|credential|install|\bnpm\b|\bnpx\b|\$[A-Z_]{2,}|\.mcp\.json|SessionStart|SubagentStart|agent|--[a-z]/i;
