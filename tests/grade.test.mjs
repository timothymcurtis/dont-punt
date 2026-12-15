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
