import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const load = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));

test("manifests name the plugin dont-punt", () => {
  const plugin = load(".claude-plugin/plugin.json");
  const market = load(".claude-plugin/marketplace.json");
  assert.equal(plugin.name, "dont-punt");
  assert.equal(market.name, "dont-punt");
  assert.equal(market.plugins[0].name, "dont-punt");
  assert.equal(market.plugins[0].source, "./");
});

test("versions never drift", () => {
  const plugin = load(".claude-plugin/plugin.json");
  const market = load(".claude-plugin/marketplace.json");
  assert.equal(plugin.version, "0.1.0");
  assert.equal(plugin.version, market.plugins[0].version ?? plugin.version);
});
