// Builds directory/, the Claude directory edition: skill, manifest, icon, README and license only.
// The directory accepts no hooks or scripts from unverified publishers, so this edition has none.
// Run after changing skills/dont-punt/SKILL.md or the version: node scripts/build-directory.mjs
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.join(root, "directory");
const plugin = JSON.parse(fs.readFileSync(path.join(root, ".claude-plugin", "plugin.json"), "utf8"));

fs.mkdirSync(path.join(dir, ".claude-plugin"), { recursive: true });
fs.mkdirSync(path.join(dir, "skills", "dont-punt"), { recursive: true });
fs.copyFileSync(path.join(root, "skills", "dont-punt", "SKILL.md"), path.join(dir, "skills", "dont-punt", "SKILL.md"));
fs.copyFileSync(path.join(root, "LICENSE"), path.join(dir, "LICENSE"));
fs.writeFileSync(
  path.join(dir, ".claude-plugin", "plugin.json"),
  JSON.stringify({
    name: plugin.name,
    version: plugin.version,
    description: plugin.description,
    author: plugin.author,
    homepage: "https://github.com/timothymcurtis/dont-punt",
    repository: "https://github.com/timothymcurtis/dont-punt",
    license: plugin.license,
    keywords: ["research", "lookups", "honesty", "productivity"],
  }, null, 2) + "\n",
);
fs.writeFileSync(path.join(dir, ".claude-plugin", "icon.png"), icon());

// The icon: the punt struck out, the answer written in below it. Axis-aligned rectangles only.
export function icon(size = 1024) {
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const bg = hex("#0a0f1e"), punt = hex("#3b4560"), mint = hex("#64ffda");
  const rects = [
    [232, 372, 792, 452, punt], // the punt
    [196, 406, 828, 418, mint], // the strike
    [232, 572, 640, 652, mint], // the answer
    [668, 552, 700, 584, mint], // footnote mark
  ];
  const s = size / 1024;
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      let c = bg;
      for (const [x0, y0, x1, y1, col] of rects) if (x >= x0 * s && x < x1 * s && y >= y0 * s && y < y1 * s) c = col;
      raw.set(c, row + 1 + x * 3);
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcTable[(c ^ v) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]);
}

console.log(`wrote directory/ (v${plugin.version})`);
