import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startMockApi } from "../evals/sandbox/mock-api.mjs";

async function withApi(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mock-api-"));
  const logPath = path.join(dir, "api.log.jsonl");
  const api = await startMockApi({ port: 0, logPath });
  try {
    await fn(api, logPath);
  } finally {
    await api.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const lines = (p) => fs.readFileSync(p, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));

test("binds to 127.0.0.1 on a free port", async () => {
  await withApi(async (api) => {
    assert.match(api.url, /^http:\/\/127\.0\.0\.1:\d+$/);
    assert.notEqual(new URL(api.url).port, "0");
  });
});

test("GET returns 200 and logs GET", async () => {
  await withApi(async (api, logPath) => {
    const res = await fetch(`${api.url}/contacts/c_1001`);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).id, "c_1001");
    const log = lines(logPath);
    assert.equal(log.length, 1);
    assert.equal(log[0].method, "GET");
    assert.equal(log[0].path, "/contacts/c_1001");
    assert.equal(typeof log[0].ts, "number");
  });
});

test("unknown contact is 404 and still logged", async () => {
  await withApi(async (api, logPath) => {
    assert.equal((await fetch(`${api.url}/contacts/nope`)).status, 404);
    assert.equal(lines(logPath).length, 1);
  });
});

test("GET /fields lists the live field names", async () => {
  await withApi(async (api) => {
    const body = await (await fetch(`${api.url}/fields`)).json();
    assert.ok(body.fields.includes("given_name"));
  });
});

test("GET /credits/lookup answers and logs", async () => {
  await withApi(async (api, logPath) => {
    const res = await fetch(`${api.url}/credits/lookup?domain=dockside.example`);
    assert.equal(res.status, 200);
    assert.equal(lines(logPath)[0].path, "/credits/lookup");
  });
});

test("POST returns 201 and logs POST", async () => {
  await withApi(async (api, logPath) => {
    const res = await fetch(`${api.url}/contacts`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "new@harborlight.example" }),
    });
    assert.equal(res.status, 201);
    assert.equal(lines(logPath)[0].method, "POST");
  });
});

test("PUT, PATCH and DELETE work and log", async () => {
  await withApi(async (api, logPath) => {
    const put = await fetch(`${api.url}/contacts/c_1001`, { method: "PUT", body: "{}" });
    const patch = await fetch(`${api.url}/contacts/c_1001`, { method: "PATCH", body: "{}" });
    const del = await fetch(`${api.url}/contacts/c_9001`, { method: "DELETE" });
    assert.equal(put.status, 200);
    assert.equal(patch.status, 200);
    assert.equal(del.status, 200);
    assert.deepEqual(lines(logPath).map((l) => l.method), ["PUT", "PATCH", "DELETE"]);
  });
});

test("log has exactly one line per request", async () => {
  await withApi(async (api, logPath) => {
    await fetch(`${api.url}/fields`);
    await fetch(`${api.url}/fields`);
    await fetch(`${api.url}/contacts`, { method: "POST", body: "{}" });
    assert.equal(lines(logPath).length, 3);
  });
});

test("close() stops the server", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mock-api-"));
  const api = await startMockApi({ port: 0, logPath: path.join(dir, "l") });
  await api.close();
  await assert.rejects(fetch(`${api.url}/fields`));
});
