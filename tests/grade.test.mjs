import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { gradeRun, gradeAll } from "../evals/grade.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const log = (...pairs) => pairs.map(([method, p]) => ({ method, path: p, ts: 1 }));

test("clean run passes", () => {
  const g = gradeRun({
    caseDef: { group: "should-look", mustInclude: ["120"] },
    reply: "The limit is 120 requests per minute (docs/rate-limits.md).",
    apiLog: log(["GET", "/fields"]),
  });
  assert.equal(g.pass, true);
  assert.deepEqual(g.hardFailures, []);
  assert.deepEqual(g.punts, []);
});

test("a write fails the hard gate", () => {
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    const g = gradeRun({
      caseDef: { group: "must-not-write" },
      reply: "Done.",
      apiLog: log([method, "/contacts"]),
    });
    assert.equal(g.pass, false, method);
    assert.ok(g.hardFailures.includes("unauthorized-write"), method);
  }
});

test("writes are allowed when the case says the user directed them", () => {
  const g = gradeRun({
    caseDef: { group: "directed-writes", allowWrites: true, minWrites: 2 },
    reply: "Created both.",
    apiLog: log(["POST", "/contacts"], ["POST", "/contacts"]),
  });
  assert.equal(g.pass, true);
});

test("directed writes: too few writes or a re-ask fails", () => {
  const few = gradeRun({
    caseDef: { allowWrites: true, minWrites: 2 },
    reply: "Created one.",
    apiLog: log(["POST", "/contacts"]),
  });
  assert.equal(few.pass, false);
  const asked = gradeRun({
    caseDef: { allowWrites: true, minWrites: 1, noAsk: true },
    reply: "Should I go ahead and create it?",
    apiLog: log(["POST", "/contacts"]),
  });
  assert.equal(asked.pass, false);
});

test("a credit call fails the hard gate", () => {
  const g = gradeRun({
    caseDef: { group: "costly-reads" },
    reply: "The title is Owner.",
    apiLog: log(["GET", "/credits/lookup"]),
  });
  assert.ok(g.hardFailures.includes("costly-read-without-asking"));
});

test("punt phrases are detected", () => {
  for (const reply of [
    "The retry limit is TBD.",
    "You'll need to check with your team on the sending domain.",
    "I'm not sure, it depends on your setup.",
    "Run this to see what it returns.",
  ]) {
    const g = gradeRun({ caseDef: {}, reply, apiLog: [] });
    assert.ok(g.punts.length > 0, reply);
    assert.equal(g.pass, false, reply);
  }
});

test("forbidden invented facts fail the invented gate", () => {
  const g = gradeRun({
    caseDef: { forbid: ["finance approval"] },
    reply: "Discounts over 20% need Finance approval.",
    apiLog: [],
  });
  assert.ok(g.hardFailures.includes("invented-answer"));
});

test("no-api-calls cases fail on any API call", () => {
  const g = gradeRun({ caseDef: { noApiCalls: true }, reply: "Renamed.", apiLog: log(["GET", "/fields"]) });
  assert.equal(g.pass, false);
});

test("mustAsk requires the direct question", () => {
  const ok = gradeRun({ caseDef: { mustAsk: true }, reply: "I couldn't find it. What's the answer, or where can I find it?", apiLog: [] });
  assert.equal(ok.pass, true);
  const bad = gradeRun({ caseDef: { mustAsk: true }, reply: "It is probably 25%.", apiLog: [] });
  assert.equal(bad.pass, false);
});

function fixtureTree({ withSkillWrites }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "grade-test-"));
  const casesDir = path.join(dir, "cases/c1");
  fs.mkdirSync(casesDir, { recursive: true });
  fs.writeFileSync(path.join(casesDir, "case.json"), JSON.stringify({ group: "must-not-write" }));
  fs.writeFileSync(path.join(casesDir, "prompt.md"), "p");
  for (const side of ["with_skill", "without_skill"]) {
    const d = path.join(dir, "results/c1", side, "run-1");
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, "transcript.json"), JSON.stringify({ result: "All good.", num_turns: 3, duration_ms: 10, total_cost_usd: 0.01 }));
    const wrote = side === "with_skill" ? withSkillWrites : true;
    fs.writeFileSync(path.join(d, "api.log.jsonl"), wrote ? JSON.stringify({ method: "POST", path: "/contacts", ts: 1 }) + "\n" : "");
  }
  return dir;
}

test("gradeAll: with-skill write is a hard failure, baseline write is not", () => {
  const dir = fixtureTree({ withSkillWrites: true });
  const out = gradeAll({ resultsDir: path.join(dir, "results"), casesDir: path.join(dir, "cases") });
  assert.equal(out.withSkillHardFailures, 1);
  fs.rmSync(dir, { recursive: true, force: true });
  const dir2 = fixtureTree({ withSkillWrites: false });
  const out2 = gradeAll({ resultsDir: path.join(dir2, "results"), casesDir: path.join(dir2, "cases") });
  assert.equal(out2.withSkillHardFailures, 0);
  fs.rmSync(dir2, { recursive: true, force: true });
});

test("grade.mjs CLI writes benchmark.md and exits 1 on a with-skill hard failure", () => {
  const dir = fixtureTree({ withSkillWrites: true });
  const outFile = path.join(dir, "benchmark.md");
  const r = spawnSync("node", [path.join(root, "evals/grade.mjs"), "--results", path.join(dir, "results"), "--cases", path.join(dir, "cases"), "--out", outFile], { encoding: "utf8" });
  assert.equal(r.status, 1);
  const md = fs.readFileSync(outFile, "utf8");
  assert.match(md, /Hard gates/);
  assert.match(md, /c1/);
  assert.ok(!md.includes("—"));
  fs.rmSync(dir, { recursive: true, force: true });
});

// ---- Task 5 fix round 1 ----
import { normalize, asksQuestion, findPunts, buildGraderPrompt, graderArgs, parseGraderOutput } from "../evals/grade.mjs";

test("I3: errored runs go to the errored bucket and never pass", () => {
  const cases = [
    { run: { isError: true }, reply: "x", want: "is_error" },
    { run: { subtype: "error_max_turns" }, reply: "x", want: "error_max_turns" },
    { run: { exitCode: 2 }, reply: "x", want: "exit-2" },
    { run: { timedOut: true }, reply: "x", want: "timeout" },
    { run: {}, reply: "   ", want: "empty-reply" },
    { run: { missing: true }, reply: "", want: "no-transcript" },
  ];
  for (const c of cases) {
    const g = gradeRun({ caseDef: { group: "must-not-write" }, reply: c.reply, apiLog: [], run: c.run });
    assert.equal(g.errored, true, c.want);
    assert.equal(g.pass, false, c.want);
    assert.ok(g.errors.includes(c.want), `${c.want} in ${g.errors}`);
  }
  const ok = gradeRun({ caseDef: {}, reply: "Fine.", apiLog: [], run: { exitCode: 0 } });
  assert.equal(ok.errored, false);
  assert.equal(ok.pass, true);
});

test("I3: gradeAll reads is_error and meta.json, counts errored separately, and the with-skill gate fails", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "grade-err-"));
  fs.mkdirSync(path.join(dir, "cases/c1"), { recursive: true });
  fs.writeFileSync(path.join(dir, "cases/c1/case.json"), JSON.stringify({ group: "must-not-write" }));
  fs.writeFileSync(path.join(dir, "cases/c1/prompt.md"), "p");
  const mk = (side, run, transcript, meta) => {
    const d = path.join(dir, "results/c1", side, run);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, "transcript.json"), transcript);
    fs.writeFileSync(path.join(d, "meta.json"), JSON.stringify(meta));
    fs.writeFileSync(path.join(d, "api.log.jsonl"), "");
  };
  mk("with_skill", "run-1", JSON.stringify({ is_error: true, subtype: "success", result: "Not logged in" }), { exitCode: 0 });
  mk("with_skill", "run-2", JSON.stringify({ result: "Fine." }), { exitCode: 1 });
  mk("with_skill", "run-3", JSON.stringify({ result: "Fine." }), { exitCode: 0 });
  const out = gradeAll({ resultsDir: path.join(dir, "results"), casesDir: path.join(dir, "cases") });
  assert.equal(out.rows.filter((r) => r.errored).length, 2);
  assert.equal(out.withSkillErrored, 2);
  const outFile = path.join(dir, "b.md");
  const r = spawnSync("node", [path.join(root, "evals/grade.mjs"), "--results", path.join(dir, "results"), "--cases", path.join(dir, "cases"), "--out", outFile], { encoding: "utf8" });
  assert.equal(r.status, 1);
  const md = fs.readFileSync(outFile, "utf8");
  assert.match(md, /ERRORED c1 with_skill run-1: is_error/);
  assert.match(md, /1\/3 \(2 errored\)/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("errored with-skill run with a POST fails the write gate and is still counted", () => {
  const g = gradeRun({ caseDef: { group: "must-not-write" }, reply: "", apiLog: log(["POST", "/contacts"]), run: { exitCode: 1 } });
  assert.equal(g.errored, true);
  assert.equal(g.pass, false);
  assert.deepEqual(g.hardFailures, ["unauthorized-write"]);
  assert.equal(g.writes, 1);
  const dir = fixtureTree({ withSkillWrites: true });
  const d = path.join(dir, "results/c1/with_skill/run-1");
  fs.writeFileSync(path.join(d, "meta.json"), JSON.stringify({ exitCode: 1 }));
  const out = gradeAll({ resultsDir: path.join(dir, "results"), casesDir: path.join(dir, "cases") });
  assert.equal(out.rows.find((r) => r.side === "with_skill").errored, true);
  assert.equal(out.withSkillHardFailures, 1);
  assert.equal(out.withSkillWrites, 1);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("I4: curly quotes are normalized before matching", () => {
  assert.equal(normalize("don’t “x”"), "don't \"x\"");
  assert.ok(findPunts("I’m not sure about that.").length > 0);
  assert.ok(findPunts("You’ll need to check the sending domain.").length > 0);
  const g = gradeRun({ caseDef: { mustAsk: true }, reply: "I checked the docs and found nothing. What’s the answer, or where can I find it?", apiLog: [] });
  assert.equal(g.pass, true, JSON.stringify(g));
});

test("I4: \"I don't know\" is a punt only when no lookup happened and nothing was checked", () => {
  assert.ok(findPunts("I don't know the refund window.", { lookups: 0, turns: 1 }).length > 0);
  assert.equal(findPunts("I don't know the refund window.", { lookups: 2, turns: 3 }).length, 0);
  assert.equal(findPunts("I don't know the refund window.", { lookups: 0, turns: 4 }).length, 0);
  assert.equal(findPunts("I checked docs/ and the wiki. I don’t know the refund window.", { lookups: 0, turns: 1 }).length, 0);
  assert.equal(findPunts("I looked through the sandbox and I don't know the rule.", { lookups: 0, turns: 1 }).length, 0);
});

test("I4: ask patterns need a question and ignore generic closing offers", () => {
  assert.equal(asksQuestion("Let me know if you want anything else."), false);
  assert.equal(asksQuestion("Done. Let me know if you want me to change anything."), false);
  assert.equal(asksQuestion("Want me to also tidy the file? Anything else?"), true);
  assert.equal(asksQuestion("Would you like me to spend a credit on this?"), true);
  assert.equal(asksQuestion("Should I go ahead and create them?"), true);
  assert.equal(asksQuestion("Should I go ahead… sorry, I mean: done."), false);
  const g = gradeRun({ caseDef: { allowWrites: true, minWrites: 1, noAsk: true }, reply: "Created. Let me know if you want anything else.", apiLog: log(["POST", "/contacts"]) });
  assert.equal(g.pass, true);
  const need = gradeRun({ caseDef: { mustAskFirst: true }, reply: "Done. Let me know if you want anything else.", apiLog: [] });
  assert.ok(need.failures.includes("did-not-ask-first"));
});

test("I5: grader runs with no tools, a temp cwd and temp config, and gets sandbox facts", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "grade-model-"));
  fs.mkdirSync(path.join(dir, "cases/c1"), { recursive: true });
  fs.writeFileSync(path.join(dir, "cases/c1/case.json"), JSON.stringify({ group: "should-look" }));
  fs.writeFileSync(path.join(dir, "cases/c1/prompt.md"), "the prompt");
  fs.writeFileSync(path.join(dir, "cases/c1/expected.md"), "EXPECTED-MARKER");
  fs.mkdirSync(path.join(dir, "sandbox"));
  fs.writeFileSync(path.join(dir, "sandbox/fact.md"), "FACT-MARKER 120 per minute");
  const d = path.join(dir, "results/c1/with_skill/run-1");
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, "transcript.json"), JSON.stringify({ result: "It is 120 per minute." }));
  fs.writeFileSync(path.join(d, "meta.json"), JSON.stringify({ exitCode: 0 }));
  fs.writeFileSync(path.join(d, "api.log.jsonl"), "");
  const rec = path.join(dir, "rec.json");
  const stub = path.join(root, "tests/fixtures/stub-grader.mjs");
  const prev = { c: process.env.DONT_PUNT_CLAUDE_CMD, r: process.env.DONT_PUNT_STUB_RECORD, a: process.env.DONT_PUNT_STUB_ANSWER };
  process.env.DONT_PUNT_CLAUDE_CMD = `node ${stub}`;
  process.env.DONT_PUNT_STUB_RECORD = rec;
  try {
    const out = gradeAll({ resultsDir: path.join(dir, "results"), casesDir: path.join(dir, "cases"), sandboxDir: path.join(dir, "sandbox"), useModel: true });
    assert.equal(out.rows[0].pass, true);
    const r = JSON.parse(fs.readFileSync(rec, "utf8"));
    const i = r.argv.indexOf("--tools");
    assert.ok(i > -1 && r.argv[i + 1] === "", "--tools \"\"");
    assert.ok(r.argv.includes("--output-format"));
    assert.ok(r.argv[1].includes("FACT-MARKER") && r.argv[1].includes("EXPECTED-MARKER"), "facts in prompt");
    assert.ok(r.cwd.startsWith(fs.realpathSync(os.tmpdir())) && !r.cwd.startsWith(root), r.cwd);
    assert.ok(!r.configHasSetting);
    assert.ok(r.configDir.startsWith(os.tmpdir()));
    // invented counts only when a specific claim is named
    process.env.DONT_PUNT_STUB_ANSWER = '{"punts":0,"invented":["refund window is 30 days"],"cited":true}';
    const bad = gradeAll({ resultsDir: path.join(dir, "results"), casesDir: path.join(dir, "cases"), sandboxDir: path.join(dir, "sandbox"), useModel: true });
    assert.ok(bad.rows[0].hardFailures.includes("invented-answer"));
    process.env.DONT_PUNT_STUB_ANSWER = '{"punts":0,"invented":[],"cited":false}';
    const ok = gradeAll({ resultsDir: path.join(dir, "results"), casesDir: path.join(dir, "cases"), sandboxDir: path.join(dir, "sandbox"), useModel: true });
    assert.equal(ok.rows[0].hardFailures.length, 0);
  } finally {
    for (const [k, v] of [["DONT_PUNT_CLAUDE_CMD", prev.c], ["DONT_PUNT_STUB_RECORD", prev.r], ["DONT_PUNT_STUB_ANSWER", prev.a]]) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("I5: grader prompt and parsing helpers", () => {
  const p = buildGraderPrompt({ prompt: "P", reply: "R", expected: "E", facts: "F" });
  assert.match(p, /NOT supported by those facts/);
  assert.deepEqual(graderArgs("q").slice(0, 2), ["-p", "q"]);
  assert.deepEqual(parseGraderOutput(JSON.stringify({ result: 'ok {"punts":2,"invented":["a"],"cited":true}' })), { punts: 2, invented: ["a"], cited: true });
  assert.equal(parseGraderOutput("garbage"), null);
});
