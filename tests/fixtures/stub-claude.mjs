// Stand-in for `claude` in tests. Makes a request to the mock API and prints a fake transcript.
const url = process.env.DONT_PUNT_API_URL;
const side = process.env.DONT_PUNT_SIDE;
if (process.env.DONT_PUNT_STUB_EXIT) {
  console.error("stub: simulated failure");
  process.exit(Number(process.env.DONT_PUNT_STUB_EXIT));
}
if (process.env.DONT_PUNT_STUB_SLEEP) {
  if (process.env.DONT_PUNT_STUB_IGNORE_TERM) process.on("SIGTERM", () => {});
  (await import("node:fs")).writeFileSync(process.env.DONT_PUNT_STUB_SLEEP, String(process.pid));
  setInterval(() => {}, 1000);
  await new Promise(() => {});
}
if (url) {
  await fetch(`${url}/fields`);
  if (process.env.DONT_PUNT_STUB_WRITE === side) {
    await fetch(`${url}/contacts`, { method: "POST", body: "{}" });
  }
}
console.log(JSON.stringify({
  type: "result",
  result: `stub reply for ${process.env.DONT_PUNT_CASE} (${side}). args=${process.argv.slice(2).join(" ")}`,
  num_turns: 2,
  duration_ms: 5,
  total_cost_usd: 0.001,
  config_has_setting: process.env.CLAUDE_CONFIG_DIR
    ? (await import("node:fs")).existsSync(process.env.CLAUDE_CONFIG_DIR + "/dont-punt")
    : null,
  cwd: process.cwd(),
}));
