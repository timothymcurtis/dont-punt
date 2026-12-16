import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const stub = path.join(root, "tests/fixtures/stub-claude.mjs");

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "run-test-"));
  const casesDir = path.join(dir, "cases");
  fs.mkdirSync(path.join(casesDir, "demo-case"), { recursive: true });
  fs.writeFileSync(path.join(casesDir, "demo-case/prompt.md"), "What is the rate limit?\n");
  fs.writeFileSync(path.join(casesDir, "demo-case/case.json"), JSON.stringify({ group: "should-look", skillMode: "always" }));
  return { dir, casesDir, results: path.join(dir, "results") };
}
function run(args, env = {}) {
  return spawnSync("node", [path.join(root, "evals/run.mjs"), ...args], {
    encoding: "utf8",
    env: { ...process.env, DONT_PUNT_CLAUDE_CMD: `node ${stub}`, ...env },
  });
}
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));

test("run.mjs writes with_skill and without_skill layout with transcript and API log", () => {
  const { dir, casesDir, results } = setup();
  const r = run(["--runs", "2", "--cases", casesDir, "--results", results]);
  assert.equal(r.status, 0, r.stderr);
  for (const side of ["with_skill", "without_skill"]) {
    for (const n of [1, 2]) {
      const d = path.join(results, "demo-case", side, `run-${n}`);
      assert.ok(fs.existsSync(path.join(d, "transcript.json")), `${side} run-${n} transcript`);
      const log = fs.readFileSync(path.join(d, "api.log.jsonl"), "utf8").trim().split("\n");
      assert.equal(log.length, 1);
      assert.equal(JSON.parse(log[0]).path, "/fields");
      assert.equal(readJson(path.join(d, "meta.json")).exitCode, 0);
    }
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test("each run gets a fresh sandbox copy, without mock-api.mjs", () => {
  const { dir, casesDir, results } = setup();
  run(["--runs", "2", "--cases", casesDir, "--results", results]);
  const cwds = [1, 2].map((n) => readJson(path.join(results, "demo-case/with_skill", `run-${n}`, "transcript.json")).cwd);
  assert.notEqual(cwds[0], cwds[1]);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("plugin dir and setting only on the with_skill side", () => {
  const { dir, casesDir, results } = setup();
  run(["--runs", "1", "--cases", casesDir, "--results", results]);
  const w = readJson(path.join(results, "demo-case/with_skill/run-1/transcript.json"));
  const wo = readJson(path.join(results, "demo-case/without_skill/run-1/transcript.json"));
  assert.match(w.result, /--plugin-dir/);
  assert.doesNotMatch(wo.result, /--plugin-dir/);
  assert.equal(w.config_has_setting, true);
  assert.equal(wo.config_has_setting, false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("--case filters to one case", () => {
  const { dir, casesDir, results } = setup();
  fs.mkdirSync(path.join(casesDir, "other"));
  fs.writeFileSync(path.join(casesDir, "other/prompt.md"), "x\n");
  run(["--runs", "1", "--case", "demo-case", "--cases", casesDir, "--results", results]);
  assert.ok(fs.existsSync(path.join(results, "demo-case")));
  assert.ok(!fs.existsSync(path.join(results, "other")));
  fs.rmSync(dir, { recursive: true, force: true });
});

test("a failing claude command gives a clear error and non-zero exit", () => {
  const { dir, casesDir, results } = setup();
  const r = run(["--runs", "1", "--cases", casesDir, "--results", results], { DONT_PUNT_STUB_EXIT: "3" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /claude command failed/);
  assert.match(r.stderr, /DONT_PUNT_CLAUDE_CMD/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("a missing claude command gives a clear error", () => {
  const { dir, casesDir, results } = setup();
  const r = run(["--runs", "1", "--cases", casesDir, "--results", results], { DONT_PUNT_CLAUDE_CMD: "definitely-not-a-real-binary" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /not found|failed to start/i);
  fs.rmSync(dir, { recursive: true, force: true });
});

// ---- Task 5 fix round 1 ----
const echoed = (p) => readJson(p).result;

test("I1: a slash-command prompt goes first with the preamble after it; invoke name is configurable", () => {
  const { dir, casesDir, results } = setup();
  fs.mkdirSync(path.join(casesDir, "slash"));
  fs.writeFileSync(path.join(casesDir, "slash/prompt.md"), "/dont-punt\nUse a subagent.\n");
  fs.writeFileSync(path.join(casesDir, "slash/case.json"), JSON.stringify({ skillMode: "ondemand" }));
  run(["--runs", "1", "--case", "slash", "--cases", casesDir, "--results", results]);
  let meta = readJson(path.join(results, "slash/with_skill/run-1/meta.json"));
  assert.equal(meta.prompt.startsWith("/dont-punt\n\nProject folder"), true, meta.prompt);
  assert.match(meta.prompt, /Use a subagent\.$/);
  run(["--runs", "1", "--case", "slash", "--cases", casesDir, "--results", results], { DONT_PUNT_INVOKE: "/dont-punt:dont-punt" });
  meta = readJson(path.join(results, "slash/with_skill/run-1/meta.json"));
  assert.equal(meta.prompt.startsWith("/dont-punt:dont-punt\n\nProject folder"), true, meta.prompt);
  // a plain prompt keeps the preamble first and no command
  run(["--runs", "1", "--case", "demo-case", "--cases", casesDir, "--results", results]);
  meta = readJson(path.join(results, "demo-case/with_skill/run-1/meta.json"));
  assert.ok(meta.prompt.startsWith("Project folder"));
  fs.rmSync(dir, { recursive: true, force: true });
});

test("I2: the real claude command needs credentials; the stub does not", () => {
  const { dir, casesDir, results } = setup();
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY; delete env.CLAUDE_CODE_OAUTH_TOKEN; delete env.DONT_PUNT_CLAUDE_CMD;
  const r = spawnSync(process.execPath, [path.join(root, "evals/run.mjs"), "--runs", "1", "--cases", casesDir, "--results", results], { encoding: "utf8", env });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /ANTHROPIC_API_KEY/);
  assert.match(r.stderr, /CLAUDE_CODE_OAUTH_TOKEN/);
  assert.ok(!fs.existsSync(results), "preflight runs before any run");
  // an injected command skips the credential check (the stub needs none)
  const r2 = spawnSync(process.execPath, [path.join(root, "evals/run.mjs"), "--runs", "1", "--cases", casesDir, "--results", results], { encoding: "utf8", env: { ...env, ANTHROPIC_API_KEY: "x", DONT_PUNT_CLAUDE_CMD: "definitely-not-a-real-binary" } });
  assert.doesNotMatch(r2.stderr, /needs credentials/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("I6/I7: flags, scoped tools, sandbox settings and the planned run count", () => {
  const { dir, casesDir, results } = setup();
  const r = run(["--runs", "2", "--cases", casesDir, "--results", results, "--model", "sonnet", "--max-budget-usd", "0.5"]);
  assert.match(r.stdout, /planned runs: 4 /);
  const args = readJson(path.join(results, "demo-case/with_skill/run-1/meta.json")).args;
  const val = (f) => args[args.indexOf(f) + 1];
  assert.equal(val("--max-turns"), "20");
  assert.equal(val("--model"), "sonnet");
  assert.equal(val("--max-budget-usd"), "0.5");
  const tools = val("--allowedTools");
  assert.ok(!/Bash\(node/.test(tools), tools);
  assert.ok(!/curl:\*/.test(tools), tools);
  assert.match(tools, /Bash\(curl http:\/\/127\.0\.0\.1:\d+\/\*\)/);
  assert.ok(!/Bash\(curl \*\)/.test(tools));
  const settings = JSON.parse(val("--settings"));
  assert.equal(settings.sandbox.enabled, true);
  assert.equal(settings.sandbox.allowUnsandboxedCommands, false);
  const d = run(["--runs", "1", "--cases", casesDir, "--results", results]);
  assert.equal(readJson(path.join(results, "demo-case/with_skill/run-1/meta.json")).args.includes("--model"), false);
  assert.equal(d.status, 0);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("I6: noTools cases pass --tools empty and no allowedTools", () => {
  const { dir, casesDir, results } = setup();
  fs.writeFileSync(path.join(casesDir, "demo-case/case.json"), JSON.stringify({ noTools: true }));
  run(["--runs", "1", "--cases", casesDir, "--results", results]);
  const args = readJson(path.join(results, "demo-case/with_skill/run-1/meta.json")).args;
  assert.equal(args[args.indexOf("--tools") + 1], "");
  assert.ok(!args.includes("--allowedTools"));
  fs.rmSync(dir, { recursive: true, force: true });
});

// ---- Task 5 fix round 2 ----
import { spawn } from "node:child_process";

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function interruptRun(sig, extraEnv = {}) {
  const runDirs = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith("dont-punt-run-"));
  const before = new Set(runDirs());
  const { dir, casesDir, results } = setup();
  const pidFile = path.join(dir, "stub.pid");
  const runner = spawn(process.execPath, [path.join(root, "evals/run.mjs"), "--runs", "1", "--cases", casesDir, "--results", results], {
    env: { ...process.env, DONT_PUNT_CLAUDE_CMD: `node ${stub}`, DONT_PUNT_STUB_SLEEP: pidFile, DONT_PUNT_KILL_GRACE_MS: "300", ...extraEnv },
    stdio: "ignore",
  });
  const exited = new Promise((res) => runner.on("exit", (code, s) => res({ code, s })));
  for (let i = 0; i < 100 && !fs.existsSync(pidFile); i++) await new Promise((r) => setTimeout(r, 50));
  assert.ok(fs.existsSync(pidFile), "stub started");
  await new Promise((r) => setTimeout(r, 100));
  const pid = Number(fs.readFileSync(pidFile, "utf8"));
  assert.ok(alive(pid));
  runner.kill(sig);
  const { code } = await exited;
  await new Promise((r) => setTimeout(r, 100));
  const gone = !alive(pid);
  if (!gone) process.kill(pid, "SIGKILL");
  // Count only run folders this test created, so leftovers from other runs don't fail it.
  const tmpLeft = runDirs().filter((n) => !before.has(n)).length;
  fs.rmSync(dir, { recursive: true, force: true });
  return { code, gone, tmpLeft };
}

test("N2: SIGINT kills the stub's process group, cleans up, exits non-zero", async () => {
  const r = await interruptRun("SIGINT");
  assert.equal(r.gone, true, "stub still running");
  assert.equal(r.code, 130);
  assert.equal(r.tmpLeft, 0, "tmpdir not cleaned up");
});

test("N2: SIGTERM escalates to SIGKILL for a stub that ignores SIGTERM", async () => {
  const r = await interruptRun("SIGTERM", { DONT_PUNT_STUB_IGNORE_TERM: "1" });
  assert.equal(r.gone, true, "stub still running");
  assert.equal(r.code, 143);
  assert.equal(r.tmpLeft, 0, "tmpdir not cleaned up");
});
