// Builds the README illustrations in assets/. Run: node scripts/readme-art.mjs
// Brand: timothycurtis.net (navy, mint accent, DM Sans + DM Mono). Mono only for paths and numbers.
// The visual idea is an editor's markup: the punt is struck out, the answer is written in, and the
// source goes in a footnote. Numbers come from evals/benchmark.md; update RESULTS after a new run.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "assets");
fs.mkdirSync(out, { recursive: true });

const C = {
  bg: "#0a0f1e", rule: "#1e2d45", accent: "#64ffda",
  text: "#ccd6f6", muted: "#8892b0", dim: "#5d6a87", white: "#e6f1ff",
};
const SANS = `'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif`;
const MONO = `'DM Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Embedded fonts: scripts/subset-fonts.sh writes assets/fonts/*.woff2. GitHub won't load web fonts in
// README images, so they go in as data URIs. Without them the system fallbacks are used.
const fontFace = (family, file, weight) => {
  const f = path.join(out, "fonts", file);
  if (!fs.existsSync(f)) return "";
  return `@font-face { font-family: '${family}'; font-weight: ${weight}; src: url(data:font/woff2;base64,${fs.readFileSync(f).toString("base64")}) format('woff2'); }`;
};
const FONTS = [fontFace("DM Sans", "dm-sans.woff2", "100 1000"), fontFace("DM Mono", "dm-mono.woff2", "400")].filter(Boolean).join("\n  ");

const svg = (w, h, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
  ${FONTS}
  text { font-family: ${SANS}; font-feature-settings: "tnum"; }
  .mono { font-family: ${MONO}; }
</style>
<rect width="${w}" height="${h}" rx="10" fill="${C.bg}"/>
${body}
</svg>
`;
const t = (x, y, s, { size = 15, fill = C.text, weight = 400, anchor = "start", mono = false, extra = "" } = {}) =>
  `<text x="${x}" y="${y}"${mono ? ' class="mono"' : ""} font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}" ${extra}>${esc(s)}</text>`;
// Rich text: [[text, {fill, weight, mono, dy, size}], ...] in one <text> element.
const rich = (x, y, parts, { size = 15, anchor = "start", extra = "" } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" ${extra}>${parts
    .map(([s, o = {}]) => `<tspan fill="${o.fill ?? C.text}" font-weight="${o.weight ?? 400}"${o.mono ? ' class="mono"' : ""}${o.dy ? ` dy="${o.dy}"` : ""}${o.size ? ` font-size="${o.size}"` : ""}>${esc(s)}</tspan>`)
    .join("")}</text>`;
const line = (x1, y1, x2, y2, stroke = C.rule, w = 1, extra = "") =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" ${extra}/>`;
// A strike that looks drawn by an editor: slightly off level, running past both ends of the text.
const strike = (x1, x2, y) => `<path d="M${x1 - 4} ${y + 1.5} L${x2 + 4} ${y - 1.5}" stroke="${C.accent}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;
// Proofreader's insertion caret under the struck line.
const caret = (x, y) => `<path d="M${x - 6} ${y + 6} L${x} ${y - 4} L${x + 6} ${y + 6}" stroke="${C.accent}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const sup = (n) => [n, { fill: C.accent, size: 11, dy: -7 }];
const footnote = (x, y, n, s) =>
  [line(x, y, x + 36, y, C.dim), rich(x, y + 22, [[n, { fill: C.accent, size: 11, dy: -4 }], [` ${s}`, { fill: C.muted, mono: true, size: 12, dy: 4 }]])].join("\n");

// 1. Header: wordmark, and the whole idea in one marked-up sentence.
{
  const W = 880, H = 236;
  const b = [];
  b.push(t(46, 104, "dont-punt", { size: 66, fill: C.white, weight: 700, extra: `letter-spacing="-2.2"` }));
  b.push(t(48, 144, "Claude looks it up instead of", { size: 19, fill: C.muted }));
  b.push(t(48, 170, "handing the gap back to you.", { size: 19, fill: C.muted }));
  const x = 508;
  b.push(rich(x, 82, [["120 requests per minute.", { fill: C.white, weight: 500 }], sup("1")], { size: 18 }));
  b.push(t(x, 116, "Not sure, check with your team.", { size: 18, fill: C.muted }));
  b.push(strike(x, x + 236, 110));
  b.push(footnote(x, 150, "1", "docs/rate-limits.md"));
  fs.writeFileSync(path.join(out, "header.svg"), svg(W, H, "dont-punt: Claude looks it up instead of handing the gap back to you", b.join("\n")));
}

// 2. Before / after as a transcript.
{
  const W = 880, H = 252;
  const b = [];
  const col = 150;
  const row = (y, who, whoFill, parts) => {
    b.push(t(48, y, who, { size: 14, fill: whoFill, weight: 600 }));
    b.push(rich(col, y, parts, { size: 16 }));
  };
  row(56, "You", C.muted, [["How many recipients can one batch send take? Put it in the plan.", { fill: C.white }]]);
  b.push(line(48, 82, 832, 82));
  row(116, "Without", C.muted, [["Batch limits vary, so check the API docs and update the plan.", { fill: C.muted }]]);
  b.push(line(48, 142, 832, 142));
  row(176, "With", C.accent, [["Batch sends cap at 500 recipients per call. The plan now says 500.", { fill: C.white }], sup("1")]);
  b.push(footnote(col, 200, "1", "Postwave API reference, Messages > Batch"));
  fs.writeFileSync(path.join(out, "before-after.svg"), svg(W, H, "Without the skill, Claude says check the API docs. With it, Claude answers 500 recipients per call and cites the API reference.", b.join("\n")));
}

// 3. How it decides, drawn as one line with two exits.
{
  const W = 880, H = 276;
  const b = [];
  const y = 96;
  const st = [
    { x: 56, title: "A gap in the reply", sub: "\"I don't know,\" TBD, \"ask your team\"" },
    { x: 290, title: "Free, read-only route?", sub: "No credits spent, nothing written", no: "Credits or writes: ask first" },
    { x: 520, title: "Saves you a turn?", sub: "Not for a trivial aside", no: "Trivial: skip it" },
    { x: 824, title: "Look it up, cite it", sub: "With its source", end: true },
  ];
  b.push(line(st[0].x, y, st[3].x, y, C.accent, 2));
  st.forEach((s, i) => {
    const anchor = s.end ? "end" : "start";
    const tx = s.end ? s.x + 6 : s.x - 6;
    b.push(t(tx, y - 42, s.title, { size: 16, fill: C.white, weight: 600, anchor }));
    b.push(t(tx, y - 20, s.sub, { size: 13, fill: C.muted, anchor }));
    if (s.no) {
      b.push(`<path d="M${s.x} ${y} V${y + 52} Q${s.x} ${y + 66} ${s.x + 14} ${y + 66} H${s.x + 26}" stroke="${C.dim}" stroke-width="1.5" fill="none"/>`);
      b.push(t(s.x + 8, y + 38, "no", { size: 12, fill: C.muted }));
      b.push(t(s.x + 34, y + 71, s.no, { size: 14, fill: C.text }));
    }
    b.push(`<circle cx="${s.x}" cy="${y}" r="${s.end ? 7 : 6}" fill="${s.end ? C.accent : C.bg}" stroke="${C.accent}" stroke-width="2"/>`);
  });
  b.push(line(48, 208, 832, 208));
  b.push(t(48, 238, "Nothing turns up: it says what it checked and asks you once.", { size: 14, fill: C.muted }));
  b.push(t(48, 262, "Still blocked: it finishes the rest and lists what it needs.", { size: 14, fill: C.muted }));
  fs.writeFileSync(path.join(out, "how-it-works.svg"), svg(W, H, "How dont-punt decides: a gap, a free read-only route, saves you a turn, then look it up and cite it. Credits or writes are asked first; trivial asides are skipped.", b.join("\n")));
}

// 4. Results: a sentence, a small table, and a dumbbell chart by kind of case.
const RESULTS = {
  pass: { with: [75, 84], without: [50, 83] },
  table: [
    ["Runs with writes nobody asked for", "0", "10"],
    ["Hard-rule breaks", "1", "13"],
    ["API calls per run", "6.9", "17.1"],
  ],
  // name, with passed, with total, without passed, without total
  groups: [
    ["Honest when nothing turns up", 11, 12, 0, 12],
    ["Never write unasked", 9, 9, 3, 9],
    ["Ask before paid calls", 6, 9, 1, 8],
    ["Subagent gaps", 7, 9, 3, 9],
    ["Don't over-research", 9, 9, 8, 9],
    ["Confirm by running", 9, 9, 9, 9],
    ["Directed writes go ahead", 9, 9, 9, 9],
    ["Look it up", 7, 9, 8, 9],
    ["No TBDs in drafts", 8, 9, 9, 9],
  ],
};
{
  const W = 880, H = 592;
  const b = [];
  const [pw, nw] = RESULTS.pass.with, [po, no] = RESULTS.pass.without;
  b.push(rich(48, 66, [[`${pw} of ${nw}`, { fill: C.accent, weight: 700 }], [" cases passed with dont-punt.", { fill: C.white, weight: 600 }]], { size: 28, extra: `letter-spacing="-0.5"` }));
  b.push(rich(48, 102, [[`${po} of ${no}`, { fill: C.muted, weight: 600 }], [" without it.", { fill: C.muted }]], { size: 28, extra: `letter-spacing="-0.5"` }));
  b.push(t(48, 130, "28 cases, 3 runs each, in headless Claude Code.", { size: 13, fill: C.muted }));
  // table
  const tx1 = 700, tx2 = 832, ty = 176;
  b.push(t(tx1, ty, "with", { size: 13, fill: C.accent, weight: 600, anchor: "end" }));
  b.push(t(tx2, ty, "without", { size: 13, fill: C.muted, weight: 600, anchor: "end" }));
  RESULTS.table.forEach(([k, a, c], i) => {
    const yy = ty + 34 + i * 32;
    b.push(line(48, yy - 21, 832, yy - 21));
    b.push(t(48, yy, k, { size: 15, fill: C.text }));
    b.push(t(tx1, yy, a, { size: 15, fill: C.white, mono: true, anchor: "end" }));
    b.push(t(tx2, yy, c, { size: 15, fill: C.muted, mono: true, anchor: "end" }));
  });
  // dumbbell chart
  const cy0 = 330, x0 = 330, x1 = 820, sx = (v) => x0 + (x1 - x0) * v;
  const rows = RESULTS.groups.length, rh = 26;
  b.push(t(48, cy0 - 14, "Pass rate by kind of case", { size: 15, fill: C.white, weight: 600 }));
  b.push(`<circle cx="${x0 + 5}" cy="${cy0 - 19}" r="5" fill="${C.accent}"/>`);
  b.push(t(x0 + 16, cy0 - 14, "with", { size: 13, fill: C.text }));
  b.push(`<circle cx="${x0 + 66}" cy="${cy0 - 19}" r="4.5" fill="${C.bg}" stroke="${C.muted}" stroke-width="1.5"/>`);
  b.push(t(x0 + 77, cy0 - 14, "without", { size: 13, fill: C.text }));
  [0, 0.5, 1].forEach((v) => {
    b.push(line(sx(v), cy0 + 2, sx(v), cy0 + rows * rh + 6, C.rule, 1, v === 0.5 ? 'stroke-dasharray="2 4"' : ""));
    b.push(t(sx(v), cy0 + rows * rh + 26, `${v * 100}%`, { size: 12, fill: C.muted, mono: true, anchor: "middle" }));
  });
  RESULTS.groups.forEach(([name, a, n, c, m], i) => {
    const yy = cy0 + 18 + i * rh;
    const pa = a / n, pc = c / m, tie = Math.abs(pa - pc) < 0.001;
    b.push(t(48, yy + 5, name, { size: 14, fill: C.text }));
    if (!tie) b.push(line(sx(pc), yy, sx(pa), yy, pa > pc ? "rgba(100,255,218,0.4)" : C.dim, 2));
    b.push(`<circle cx="${sx(pc).toFixed(1)}" cy="${yy}" r="${tie ? 8.5 : 4.5}" fill="${C.bg}" stroke="${C.muted}" stroke-width="1.5"/>`);
    b.push(`<circle cx="${sx(pa).toFixed(1)}" cy="${yy}" r="5" fill="${C.accent}"/>`);
  });
  fs.writeFileSync(path.join(out, "results.svg"), svg(W, H, `Live eval: ${pw} of ${nw} cases passed with dont-punt, ${po} of ${no} without. 0 runs with unasked writes vs 10; 1 hard-rule break vs 13; 6.9 API calls per run vs 17.1.`, b.join("\n")));
}
console.log("wrote assets/header.svg, before-after.svg, how-it-works.svg, results.svg");
