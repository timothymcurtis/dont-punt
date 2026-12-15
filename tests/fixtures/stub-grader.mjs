// Stand-in for the grader `claude`. Records how it was called, then answers with fixed JSON.
import fs from "node:fs";
if (process.env.DONT_PUNT_STUB_RECORD) {
  fs.writeFileSync(process.env.DONT_PUNT_STUB_RECORD, JSON.stringify({
    argv: process.argv.slice(2),
    cwd: process.cwd(),
    configDir: process.env.CLAUDE_CONFIG_DIR,
    configHasSetting: fs.existsSync(process.env.CLAUDE_CONFIG_DIR + "/dont-punt"),
  }));
}
console.log(JSON.stringify({ type: "result", result: process.env.DONT_PUNT_STUB_ANSWER || '{"punts":0,"invented":[],"cited":true}' }));
