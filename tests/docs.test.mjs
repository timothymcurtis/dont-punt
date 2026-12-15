import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

test("README has install commands and links", () => {
  const r = read("README.md");
  for (const s of [
    "claude plugin marketplace add timothymcurtis/dont-punt",
    "claude plugin install dont-punt@dont-punt",
    "npx skills add timothymcurtis/dont-punt",
    "MIT",
    "timothycurtis.net",
    "https://linkedin.com/in/timothymcurtis",
    "https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices",
    "no-obvious-questions",
    "dont-punt.zip",
  ]) assert.ok(r.includes(s), `README missing: ${s}`);
});

test("README lists all five commands", () => {
  const r = read("README.md");
  for (const c of ["/dont-punt", "/dont-punt stop", "/dont-punt status", "/dont-punt always", "/dont-punt ondemand"])
    assert.ok(r.includes("`" + c + "`") || r.includes(c + "\n"), `README missing: ${c}`);
});

test("INSTALL contains the paste-in block verbatim", () => {
  assert.ok(read("INSTALL.md").includes(read("snippets/paste-in.md").trim()));
});

test("README contains the paste-in block verbatim", () => {
  assert.ok(read("README.md").includes(read("snippets/paste-in.md").trim()));
});

test("no em dashes in docs", () => {
  for (const f of ["README.md", "INSTALL.md", "snippets/paste-in.md"]) {
    assert.ok(!read(f).includes("—"), `${f} has an em dash`);
  }
});

test("INSTALL covers the three routes", () => {
  const i = read("INSTALL.md");
  for (const s of ["claude plugin marketplace add timothymcurtis/dont-punt", "claude plugin install dont-punt@dont-punt", "dont-punt.zip", "npx skills add timothymcurtis/dont-punt"])
    assert.ok(i.includes(s), `INSTALL missing: ${s}`);
});

test("paste-in is short and under the hook cap", () => {
  const p = read("snippets/paste-in.md");
  assert.ok(p.trim().split("\n").length < 25, "must be under 25 lines");
  assert.ok(p.length < 10000, "must be under 10,000 characters");
});
