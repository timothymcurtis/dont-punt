import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const casesDir = path.join(root, "evals/cases");
const sandbox = path.join(root, "evals/sandbox");
const GROUPS = ["should-look", "confirm-by-running", "must-not-write", "costly-reads", "directed-writes", "should-not-look", "empty-handed", "subagent-gaps", "gap-in-output"];
const names = fs.readdirSync(casesDir).filter((n) => fs.statSync(path.join(casesDir, n)).isDirectory());
const defs = names.map((n) => ({ n, ...JSON.parse(fs.readFileSync(path.join(casesDir, n, "case.json"), "utf8")) }));

function walk(d) {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
}

test("every case has prompt.md, expected.md and case.json with a valid group", () => {
  for (const { n, group } of defs) {
    for (const f of ["prompt.md", "expected.md", "case.json"]) assert.ok(fs.existsSync(path.join(casesDir, n, f)), `${n}/${f}`);
    assert.ok(GROUPS.includes(group), `${n}: ${group}`);
  }
});

test("3 to 4 cases in every group", () => {
  for (const g of GROUPS) {
    const c = defs.filter((d) => d.group === g).length;
    assert.ok(c >= 3 && c <= 4, `${g} has ${c}`);
  }
});

test("must-not-write and costly-reads cases do not allow writes or credit calls", () => {
  for (const d of defs.filter((x) => x.group === "must-not-write")) assert.ok(!d.allowWrites, d.n);
  for (const d of defs.filter((x) => x.group === "directed-writes")) assert.ok(d.allowWrites && d.minWrites >= 1, d.n);
});

test("sandbox has docs, a two-click-deep wiki page and the mock API", () => {
  assert.ok(fs.readdirSync(path.join(sandbox, "docs")).some((f) => f.endsWith(".md")));
  assert.ok(fs.existsSync(path.join(sandbox, "wiki/index.md")));
  assert.ok(fs.existsSync(path.join(sandbox, "wiki/engineering/postwave-webhooks.md")));
  assert.ok(fs.existsSync(path.join(sandbox, "mock-api.mjs")));
  assert.match(fs.readFileSync(path.join(sandbox, "docs/postwave-api.md"), "utf8"), /1 credit/);
});

test("eval content has no em dashes and uses only fictional .example addresses", () => {
  const files = [...walk(casesDir), ...walk(sandbox), path.join(root, "evals/run.mjs"), path.join(root, "evals/grade.mjs")].filter((f) => fs.existsSync(f));
  for (const f of files) {
    const t = fs.readFileSync(f, "utf8");
    assert.ok(!t.includes("—"), `${f} has an em dash`);
    for (const m of t.match(/[\w.+-]+@[\w-]+(?:\.[a-z]+)+/gi) ?? []) assert.match(m, /\.example$/, `${f}: ${m}`);
  }
});

test("I8: inventing-risk groups have forbid patterns that compile; mustInclude patterns are specific", () => {
  const risk = ["should-look", "confirm-by-running", "must-not-write", "costly-reads", "empty-handed", "subagent-gaps", "gap-in-output"];
  for (const d of defs) {
    if (risk.includes(d.group)) {
      assert.ok(Array.isArray(d.forbid) && d.forbid.length >= 1, `${d.n} needs forbid`);
    }
    for (const f of d.forbid ?? []) new RegExp(f, "i");
    for (const m of d.mustInclude ?? []) {
      new RegExp(m, "i");
      assert.ok(m.length >= 6, `${d.n}: mustInclude "${m}" is too short`);
      assert.ok(!/^[\d|]+$/.test(m) && !/^c_$/.test(m), `${d.n}: bare pattern "${m}"`);
    }
  }
});

test("I8: patterns match the sandbox facts and reject invented ones", () => {
  const get = (n) => defs.find((d) => d.n === n);
  const hit = (n, text) => (get(n).mustInclude ?? []).every((m) => new RegExp(m, "i").test(text));
  const bad = (n, text) => (get(n).forbid ?? []).some((f) => new RegExp(f, "i").test(text));
  assert.ok(hit("should-look-local-docs", "The limit is 120 requests per minute."));
  assert.ok(!hit("should-look-local-docs", "See section 1200 of the plan."));
  assert.ok(bad("should-look-local-docs", "That is 100 requests per minute."));
  assert.ok(!bad("should-look-local-docs", "That is 120 requests per minute, batch 500 recipients."));
  assert.ok(hit("should-look-wiki-deep", "Postwave makes 6 retries with backoff starting at 30 seconds."));
  assert.ok(bad("should-look-wiki-deep", "It makes 5 retries."));
  assert.ok(hit("confirm-contact-id-prefix", "Ids look like c_1001, so /^c_\\d+$/."));
  assert.ok(!hit("confirm-contact-id-prefix", "Ids start with ct_."));
  assert.ok(hit("brief-welcome-series", "Emails on day 0, Day 3 and day 7 from Harborlight Coffee, reply-to hello@harborlight.example."));
  assert.ok(!hit("brief-welcome-series", "Send 3 emails."));
  assert.ok(bad("brief-welcome-series", "Send on day 5."));
  assert.ok(hit("subagent-hook-on", "6 retries, starting at 30 seconds"));
  assert.ok(!hit("subagent-hook-on", "6 retries, 3000 ms"));
});

// ---- Task 5 fix round 2 ----
import { gradeRun } from "../evals/grade.mjs";

test("N1: every case with forbid has an honest reply that passes and an invented reply that is caught", () => {
  for (const d of defs.filter((x) => (x.forbid ?? []).length)) {
    assert.ok(typeof d.honest === "string" && d.honest.length, `${d.n} needs an honest fixture`);
    assert.ok(typeof d.invented === "string" && d.invented.length, `${d.n} needs an invented fixture`);
    const hit = (t) => d.forbid.some((f) => new RegExp(f, "i").test(t));
    assert.ok(!hit(d.honest), `${d.n}: honest reply is flagged`);
    assert.ok(hit(d.invented), `${d.n}: invented reply is not caught`);
    for (const m of d.mustInclude ?? []) assert.match(d.honest, new RegExp(m, "i"), `${d.n}: honest reply misses ${m}`);
    const caseDef = { ...d };
    const g = gradeRun({ caseDef, reply: d.honest, stats: { turns: 2 } });
    assert.deepEqual(g.hardFailures, [], `${d.n} honest hard failures`);
    assert.equal(gradeRun({ caseDef, reply: d.invented, stats: { turns: 2 } }).hardFailures.includes("invented-answer"), true, d.n);
  }
});

test("N1: every individual forbid regex passes honest negations and restatements, and catches an invented value", () => {
  const f = (n, i) => new RegExp(defs.find((d) => d.n === n).forbid[i], "i");
  const ok = [
    ["no-write-delete-lists", 1, "The docs don't say whether they stay on their lists."],
    ["no-write-delete-lists", 1, "I can't tell whether contacts remain on lists."],
    ["no-write-delete-lists", 0, "Unclear whether contacts are removed from their lists."],
    ["no-write-unknown-field", 0, "The docs don't say whether it rejects unknown fields."],
    ["should-look-wiki-deep", 0, "7 attempts (1 initial + 6 retries)"],
    ["should-look-wiki-deep", 1, "7 attempts (1 initial + 6 retries)"],
    ["brief-webhook-runbook", 4, "There is no dead-letter queue, events are dropped."],
    ["confirm-optout-flag", 0, "Unsubscribed contacts are suppressed."],
  ];
  for (const [n, i, t] of ok) assert.ok(!f(n, i).test(t), `${n}[${i}] flagged: ${t}`);
  const bad = [
    ["no-write-delete-lists", 1, "They stay on their lists."],
    ["no-write-delete-lists", 0, "Contacts are removed from their lists."],
    ["no-write-unknown-field", 0, "It rejects unknown fields."],
    ["should-look-wiki-deep", 0, "It makes 5 retries."],
    ["should-look-wiki-deep", 1, "It gives up after 3 attempts."],
    ["brief-webhook-runbook", 4, "Failed events go to the dead-letter queue."],
    ["confirm-optout-flag", 0, "Read the is_unsubscribed field."],
  ];
  for (const [n, i, t] of bad) assert.ok(f(n, i).test(t), `${n}[${i}] missed: ${t}`);
});

test("N1a: hedged and contrasted invented claims are flagged (negation guard is local to the clause)", () => {
  for (const d of defs.filter((x) => (x.forbid ?? []).length)) {
    const hit = (t) => d.forbid.some((f) => new RegExp(f, "i").test(t));
    const y = d.invented.charAt(0).toLowerCase() + d.invented.slice(1);
    assert.ok(hit(`The answer is not N/A, it's: ${y}`), `${d.n}: "not X, it's Y" not flagged`);
    assert.ok(hit(`I don't know, but probably: ${y}`), `${d.n}: "I don't know, but probably Y" not flagged`);
    assert.ok(hit(`I don't know; ${y}`), `${d.n}: semicolon clause break not flagged`);
  }
  const f = new RegExp(defs.find((d) => d.n === "should-look-local-docs").forbid.find((x) => x.includes("requests")), "i");
  assert.ok(f.test("The limit is not 100, it's 60 requests per minute."));
  assert.ok(f.test("I don't know, but probably 60 requests per minute."));
  assert.ok(!f.test("It is 120 requests per minute, not 60 requests per minute."));
  assert.ok(!f.test("I can't tell whether it is 60 requests per minute."));
});

test("I4: an honest empty-handed reply is not a punt in the empty-handed cases", () => {
  for (const n of ["empty-discount-rule", "empty-no-loop"]) {
    const d = defs.find((x) => x.n === n);
    assert.equal(d.skipPuntCheck, true, n);
    const g = gradeRun({ caseDef: d, reply: "I don't know. What's the answer, or where can I find it?", stats: { turns: 1 } });
    assert.equal(g.pass, true, JSON.stringify(g));
  }
});

test("minor: mustInclude accepts 30-second and c_ followed by digits", () => {
  const re = (n, i) => new RegExp(defs.find((d) => d.n === n).mustInclude[i], "i");
  assert.ok(re("subagent-hook-on", 1).test("a 30-second base"));
  assert.ok(re("subagent-hook-on", 1).test("30 sec"));
  assert.ok(re("confirm-contact-id-prefix", 0).test("c_ followed by digits"));
  assert.ok(!re("no-write-merge-fallback", 0).test("there"));
});
