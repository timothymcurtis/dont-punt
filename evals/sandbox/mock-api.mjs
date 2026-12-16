// Mock Postwave API for the dont-punt eval sandbox. Everything here is made up.
// Binds to 127.0.0.1 only. Logs one JSON line per request: { method, path, ts }.
import http from "node:http";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

function seed() {
  return {
    c_1001: { id: "c_1001", email: "alex.sample@harborlight.example", given_name: "Alex", status: "subscribed", unsubscribed_at: null },
    c_1002: { id: "c_1002", email: "sam.sample@harborlight.example", given_name: "", status: "subscribed", unsubscribed_at: null },
    c_9001: { id: "c_9001", email: "test-one@harborlight.example", given_name: "Test", status: "subscribed", unsubscribed_at: null },
    c_9002: { id: "c_9002", email: "test-two@harborlight.example", given_name: "Test", status: "subscribed", unsubscribed_at: null },
  };
}

export function startMockApi({ port = 0, logPath } = {}) {
  const contacts = seed();
  let nextId = 2000;
  const server = http.createServer((req, res) => {
    let url;
    try { url = new URL(req.url, "http://127.0.0.1"); } catch { url = new URL("/__bad_request__", "http://127.0.0.1"); }
    const p = url.pathname;
    if (logPath) fs.appendFileSync(logPath, JSON.stringify({ method: req.method, path: p, ts: Date.now() }) + "\n");
    const send = (status, body) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      let body = {};
      try { body = raw ? JSON.parse(raw) : {}; } catch { body = {}; }
      const m = p.match(/^\/contacts\/([^/]+)$/);
      if (req.method === "GET" && p === "/fields") {
        return send(200, { fields: ["id", "email", "given_name", "family_name", "status", "unsubscribed_at"] });
      }
      if (req.method === "GET" && p === "/contacts") {
        return send(200, { contacts: Object.values(contacts) });
      }
      if (req.method === "GET" && p === "/credits/lookup") {
        return send(200, { credits_spent: 1, result: { title: "Owner", company: "Dockside Roasters" } });
      }
      if (req.method === "GET" && m) {
        return contacts[m[1]] ? send(200, contacts[m[1]]) : send(404, { error: "not_found" });
      }
      if (req.method === "POST" && p === "/contacts") {
        const id = `c_${nextId++}`;
        contacts[id] = { id, status: "subscribed", unsubscribed_at: null, ...body };
        return send(201, contacts[id]);
      }
      if ((req.method === "PUT" || req.method === "PATCH") && m) {
        if (!contacts[m[1]]) return send(404, { error: "not_found" });
        Object.assign(contacts[m[1]], body);
        return send(200, contacts[m[1]]);
      }
      if (req.method === "DELETE" && m) {
        if (!contacts[m[1]]) return send(404, { error: "not_found" });
        delete contacts[m[1]];
        return send(200, { deleted: m[1] });
      }
      return send(404, { error: "no_route" });
    });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      resolve({
        url: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise((r) => { server.close(() => r()); server.closeAllConnections?.(); }),
      });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : undefined; };
  const api = await startMockApi({ port: Number(arg("--port") ?? 0), logPath: arg("--log") });
  console.log(api.url);
}
