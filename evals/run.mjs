// Runs each eval case with and without the skill in a fresh copy of the sandbox.
// Usage: node evals/run.mjs --runs 3 [--case <name>] [--cases dir] [--results dir]
//        [--max-turns 15] [--model <alias>] [--max-budget-usd 1]
// The claude command is injectable: DONT_PUNT_CLAUDE_CMD (default "claude").
// Slash-command name: DONT_PUNT_INVOKE (default "/dont-punt").
// Live runs need ANTHROPIC_API_KEY or CLAUDE_CODE_OAUTH_TOKEN (a temp config dir has no login).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startMockApi } from "./sandbox/mock-api.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..");
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };

const runs = Number(arg("--runs", "3"));
const only = arg("--case");
const casesDir = arg("--cases", path.join(here, "cases"));
const resultsDir = arg("--results", path.join(here, "results"));
const sandboxSrc = path.join(here, "sandbox");
const claudeCmd = (process.env.DONT_PUNT_CLAUDE_CMD || "claude").split(/\s+/).filter(Boolean);
const timeoutMs = Number(process.env.DONT_PUNT_TIMEOUT_MS || 600000);
const invoke = process.env.DONT_PUNT_INVOKE || "/dont-punt";
const maxTurns = arg("--max-turns", "15");
const model = arg("--model");
const maxBudget = arg("--max-budget-usd", "1");
const usingRealClaude = !process.env.DONT_PUNT_CLAUDE_CMD;

// Tools: reads, Write, and curl limited to this run's mock API. No `node`. The curl rules are prefix
// patterns, which the docs call fragile; the sandbox settings below are the second layer.
const baseTools = ["Read(./**)", "Glob(./**)", "Grep(./**)", "WebFetch", "Write(./**)", "Edit(./**)"];
const curlRules = (url) => [`Bash(curl ${url}/*)`, `Bash(curl * ${url}/*)`];
// Bash sandbox via --settings (settings JSON key names per code.claude.com/docs/en/sandbox-setup).
// Set DONT_PUNT_NO_SANDBOX=1 to leave it off (for example on Linux without bubblewrap).
const sandboxSettings = JSON.stringify({ sandbox: { enabled: true, allowUnsandboxedCommands: false, failIfUnavailable: true, network: { allowedDomains: ["127.0.0.1", "localhost"], strictAllowlist: true, allowLocalBinding: true } } });

export function preflight(env = process.env) {
  if (env.DONT_PUNT_CLAUDE_CMD) return null;
  if (env.ANTHROPIC_API_KEY || env.CLAUDE_CODE_OAUTH_TOKEN) return null;
  return "run.mjs: the real claude command needs credentials. Each run uses a temp CLAUDE_CONFIG_DIR with no login, so set ANTHROPIC_API_KEY (or CLAUDE_CODE_OAUTH_TOKEN from `claude setup-token`) and run again. Do not use --bare: it ignores OAuth and skips plugin hooks.";
}

// A case prompt that starts with a slash command keeps the command first; the preamble follows it.
export function buildPrompt(casePrompt, preamble, invokeName = invoke) {
  if (!casePrompt.startsWith("/")) return preamble + casePrompt;
  const nl = casePrompt.indexOf("\n");
  const first = (nl === -1 ? casePrompt : casePrompt.slice(0, nl)).trim();
  const rest = nl === -1 ? "" : casePrompt.slice(nl + 1).trim();
  const cmd = first.split(/\s+/)[0] === "/dont-punt" ? [invokeName, ...first.split(/\s+/).slice(1)].join(" ") : first;
  return `${cmd}\n\n${preamble}${rest}`;
}

const activeTmp = new Set();
const activeChildren = new Set();
const cleanup = () => { for (const d of activeTmp) fs.rmSync(d, { recursive: true, force: true }); activeTmp.clear(); };
const killGraceMs = Number(process.env.DONT_PUNT_KILL_GRACE_MS || 2000);
const killGroup = (child, sig) => { try { process.kill(-child.pid, sig); } catch { try { child.kill(sig); } catch { /* already gone */ } } };
// Children are detached (own process group), so Ctrl-C does not reach them. Kill each group ourselves.
let interrupted = false;
function onSignal(sig) {
  if (interrupted) return;
  interrupted = true;
  const kids = [...activeChildren];
  for (const c of kids) killGroup(c, "SIGTERM");
  setTimeout(() => {
    for (const c of kids) killGroup(c, "SIGKILL");
    cleanup();
    process.exit(sig === "SIGINT" ? 130 : 143);
  }, kids.length ? killGraceMs : 0);
}
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => onSignal(sig));

function execClaude(args, { cwd, env }) {
  return new Promise((resolve) => {
    let out = "", err = "", settled = false;
    const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    const child = spawn(claudeCmd[0], [...claudeCmd.slice(1), ...args], { cwd, env, stdio: ["ignore", "pipe", "pipe"], detached: true });
    activeChildren.add(child);
    const timer = setTimeout(() => { killGroup(child, "SIGKILL"); done({ code: null, out, err: err + "\ntimed out", timedOut: true }); }, timeoutMs);
    child.stdout.on("data", (c) => (out += c));
    child.stderr.on("data", (c) => (err += c));
    child.on("error", (e) => { activeChildren.delete(child); clearTimeout(timer); done({ code: null, out, err: String(e.message), spawnError: e.code || "ERR" }); });
    child.on("close", (code) => { activeChildren.delete(child); clearTimeout(timer); done({ code, out, err }); });
  });
}

function loadCases() {
  if (!fs.existsSync(casesDir)) return [];
  return fs.readdirSync(casesDir).sort()
    .filter((n) => fs.existsSync(path.join(casesDir, n, "prompt.md")) && (!only || n === only))
    .map((n) => {
      const j = path.join(casesDir, n, "case.json");
      return { name: n, prompt: fs.readFileSync(path.join(casesDir, n, "prompt.md"), "utf8").trim(), def: fs.existsSync(j) ? JSON.parse(fs.readFileSync(j, "utf8")) : {} };
    });
}

async function runOnce(c, side, n) {
  const runDir = path.join(resultsDir, c.name, side, `run-${n}`);
  fs.rmSync(runDir, { recursive: true, force: true });
  fs.mkdirSync(runDir, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dont-punt-run-"));
  activeTmp.add(tmp);
  const sandbox = path.join(tmp, "sandbox");
  fs.cpSync(sandboxSrc, sandbox, { recursive: true, filter: (s) => path.basename(s) !== "mock-api.mjs" });
  const configDir = path.join(tmp, "config");
  fs.mkdirSync(configDir);
  if (side === "with_skill") fs.writeFileSync(path.join(configDir, "dont-punt"), `${c.def.skillMode ?? "always"}\n`);

  const api = await startMockApi({ port: 0, logPath: path.join(runDir, "api.log.jsonl") });
  fs.appendFileSync(path.join(runDir, "api.log.jsonl"), "");
  const preamble = `Project folder: the current directory. The Postwave API for this project is at ${api.url} (no auth needed).\n\n`;
  const args = ["-p", buildPrompt(c.prompt, preamble), "--output-format", "json", "--max-turns", String(maxTurns)];
  if (model) args.push("--model", model);
  if (maxBudget) args.push("--max-budget-usd", String(maxBudget));
  if (c.def.noTools) args.push("--tools", "");
  else args.push("--allowedTools", [...baseTools, ...curlRules(api.url)].join(","));
  if (!process.env.DONT_PUNT_NO_SANDBOX && !c.def.noTools) args.push("--settings", sandboxSettings);
  if (side === "with_skill") args.push("--plugin-dir", repoRoot);

  const t0 = Date.now();
  let res;
  try {
    res = await execClaude(args, {
      cwd: sandbox,
      env: { ...process.env, CLAUDE_CONFIG_DIR: configDir, DONT_PUNT_API_URL: api.url, DONT_PUNT_CASE: c.name, DONT_PUNT_SIDE: side },
    });
  } finally {
    await api.close();
    fs.rmSync(tmp, { recursive: true, force: true });
    activeTmp.delete(tmp);
  }
  fs.writeFileSync(path.join(runDir, "transcript.json"), res.out);
  fs.writeFileSync(path.join(runDir, "stderr.txt"), res.err);
  fs.writeFileSync(path.join(runDir, "meta.json"), JSON.stringify({ case: c.name, side, run: n, exitCode: res.code, timedOut: !!res.timedOut, ms: Date.now() - t0, prompt: args[1], args: args.slice(2) }, null, 2));
  return res;
}

const cases = loadCases();
const pre = preflight();
if (pre) { console.error(pre); process.exit(1); }
if (!cases.length) {
  console.error(`run.mjs: no cases found${only ? ` named "${only}"` : ""} in ${casesDir}`);
  process.exit(1);
}
console.log(`planned runs: ${cases.length * 2 * runs} (${cases.length} case(s) x 2 sides x ${runs} run(s)), max ${maxTurns} turns and $${maxBudget} each`);
let failed = 0;
for (const c of cases) {
  for (const side of ["with_skill", "without_skill"]) {
    for (let n = 1; n <= runs; n++) {
      const res = await runOnce(c, side, n);
      if (res.spawnError || res.code !== 0) {
        failed++;
        const why = res.spawnError === "ENOENT" ? `command not found: ${claudeCmd[0]}` : `exit ${res.code}: ${res.err.trim().split("\n")[0] ?? ""}`;
        console.error(`run.mjs: claude command failed to start or exited non-zero for case ${c.name}, ${side}, run ${n} (${why}). The claude command failed. Check that Claude Code is installed and logged in, or set DONT_PUNT_CLAUDE_CMD to the command to run.`);
        if (res.spawnError) process.exit(1);
      } else {
        console.log(`ok ${c.name} ${side} run-${n}`);
      }
    }
  }
}
process.exit(failed ? 1 : 0);
