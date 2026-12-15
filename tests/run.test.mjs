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
