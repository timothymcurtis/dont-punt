// Builds the README illustrations in assets/. Run: node scripts/readme-art.mjs
// Brand: timothycurtis.net (navy, mint accent, DM Sans + DM Mono with system fallbacks).
// Numbers come from evals/benchmark.md; update RESULTS after a new eval run.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "assets");
fs.mkdirSync(out, { recursive: true });

const C = {
  bg: "#0a0f1e", card: "#111827", light: "#0f1629", border: "#1e2d45",
  accent: "#64ffda", accentDim: "rgba(100,255,218,0.08)", accentBorder: "rgba(100,255,218,0.25)",
  text: "#ccd6f6", muted: "#8892b0", dim: "#495670", white: "#e6f1ff",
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
const FONTS = [fontFace("DM Sans", "dm-sans.woff2", "100 1000"), fontFace("DM Mono", "dm-mono.woff2", "400")].join("\n  ");

const svg = (w, h, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
  ${FONTS}
  .sans { font-family: ${SANS}; }
  .mono { font-family: ${MONO}; }
  .label { font-family: ${MONO}; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; }
</style>
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="12" fill="${C.bg}" stroke="${C.border}"/>
${body}
</svg>
`;
const text = (x, y, s, { cls = "sans", size = 14, fill = C.text, weight = 400, anchor = "start", extra = "" } = {}) =>
  `<text x="${x}" y="${y}" class="${cls}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}" ${extra}>${esc(s)}</text>`;
const label = (x, y, s, fill = C.accent, anchor = "start") =>
  `<text x="${x}" y="${y}" class="label" fill="${fill}" text-anchor="${anchor}">${esc(s.toUpperCase())}</text>`;

// 1. Header banner
{
  const W = 880, H = 250;
  const b = [];
  // faint grid dots, right side
  for (let x = 470; x < 860; x += 18) for (let y = 22; y < 232; y += 18) b.push(`<circle cx="${x}" cy="${y}" r="1" fill="${C.border}"/>`);
  b.push(label(48, 62, "Claude skill · Claude Code plugin"));
  b.push(text(46, 124, "dont-punt", { size: 60, fill: C.white, weight: 700, extra: `letter-spacing="-1.5"` }));
  b.push(text(48, 160, "Claude looks it up instead of", { size: 18, fill: C.muted }));
  b.push(text(48, 184, "handing the gap back to you.", { size: 18, fill: C.muted }));
  b.push(`<line x1="48" y1="210" x2="92" y2="210" stroke="${C.accent}" stroke-width="2"/>`);
  // chat card
  const cx = 488, cy = 44, cw = 352, ch = 162;
  b.push(`<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="10" fill="${C.card}" stroke="${C.border}"/>`);
  b.push(label(cx + 20, cy + 30, "Draft reply", C.dim));
  b.push(text(cx + 20, cy + 60, "Not sure, check with your team.", { size: 15, fill: C.dim }));
  b.push(`<line x1="${cx + 18}" y1="${cy + 55}" x2="${cx + 248}" y2="${cy + 55}" stroke="${C.muted}" stroke-width="1.5"/>`);
  b.push(label(cx + 20, cy + 96, "Sent instead"));
  b.push(text(cx + 20, cy + 124, "120 requests per minute.", { size: 16, fill: C.white, weight: 500 }));
  b.push(`<rect x="${cx + 20}" y="${cy + 136}" width="170" height="20" rx="4" fill="${C.accentDim}" stroke="${C.accentBorder}"/>`);
  b.push(text(cx + 30, cy + 150, "docs/rate-limits.md", { cls: "mono", size: 11, fill: C.accent }));
  fs.writeFileSync(path.join(out, "header.svg"), svg(W, H, "dont-punt: Claude looks it up instead of handing the gap back to you", b.join("\n")));
}

// 2. Before / After
{
  const W = 880, H = 270;
  const b = [];
  b.push(label(40, 42, "You ask", C.muted));
  b.push(text(40, 68, "How many recipients can one batch send take? Put it in the plan.", { size: 16, fill: C.white }));
  const card = (x, accent, lab, lines, foot, footFill) => {
    const w = 390, y = 92, h = 150;
    b.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${accent ? C.light : C.card}" stroke="${accent ? C.accentBorder : C.border}"/>`);
    if (accent) b.push(`<rect x="${x}" y="${y + 14}" width="3" height="${h - 28}" rx="1.5" fill="${C.accent}"/>`);
    b.push(label(x + 24, y + 32, lab, accent ? C.accent : C.dim));
    lines.forEach((l, i) => b.push(text(x + 24, y + 64 + i * 24, l, { size: 15, fill: accent ? C.text : C.muted })));
    b.push(text(x + 24, y + h - 20, foot, { cls: "mono", size: 12, fill: footFill }));
  };
  card(40, false, "Before", ["Batch limits vary, so check the", "API docs and update the plan."], "→ the work comes back to you", C.dim);
  card(450, true, "After", ["Batch sends cap at 500 recipients", "per call. The plan now says 500."], "source: API reference › Messages › Batch", C.accent);
  fs.writeFileSync(path.join(out, "before-after.svg"), svg(W, H, "Before: Claude tells you to check the docs. After: Claude checks them and answers with the source.", b.join("\n")));
}

// 3. How it decides
{
  const W = 880, H = 300;
  const b = [];
  b.push(label(40, 42, "How it decides, for each gap", C.muted));
  const steps = [
    ["01", "Spot the gap", ["\"I don't know,\" TBD,", "\"check with your team\""]],
    ["02", "Free route?", ["Read-only, no credits,", "no writes"]],
    ["03", "Saves a turn?", ["Worth the lookup,", "not a trivial aside"]],
    ["04", "Look, then cite", ["Answer in one line", "with its source"]],
  ];
  const bw = 182, gap = 18, y = 64, h = 120;
  steps.forEach(([n, t, sub], i) => {
    const x = 40 + i * (bw + gap);
    const last = i === steps.length - 1;
    b.push(`<rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="10" fill="${last ? C.light : C.card}" stroke="${last ? C.accentBorder : C.border}"/>`);
    b.push(text(x + 18, y + 32, n, { cls: "mono", size: 12, fill: C.accent }));
    b.push(text(x + 18, y + 60, t, { size: 17, fill: C.white, weight: 600 }));
    sub.forEach((s, j) => b.push(text(x + 18, y + 86 + j * 19, s, { size: 13, fill: C.muted })));
    if (!last) b.push(`<path d="M${x + bw + 3} ${y + h / 2} l${gap - 8} 0 m-5 -4 l5 4 l-5 4" stroke="${C.dim}" stroke-width="1.5" fill="none"/>`);
  });
  const outs = [
    ["Costs credits or writes?", "Ask first. Once you say build, it builds."],
    ["Found nothing?", "Says what it checked and asks you once."],
    ["Still blocked?", "Finishes the rest, lists what it needs."],
  ];
  outs.forEach(([q, a], i) => {
    const x = 40 + i * 273, yy = 208;
    b.push(`<rect x="${x}" y="${yy}" width="257" height="64" rx="8" fill="none" stroke="${C.border}" stroke-dasharray="3 3"/>`);
    b.push(text(x + 16, yy + 26, q, { size: 13, fill: C.white, weight: 600 }));
    b.push(text(x + 16, yy + 47, a, { size: 12, fill: C.muted }));
  });
  fs.writeFileSync(path.join(out, "how-it-works.svg"), svg(W, H, "How dont-punt decides: spot the gap, check for a free read-only route, check it saves a turn, then look and cite. Costly or write steps are asked first.", b.join("\n")));
}

// 4. Results
const RESULTS = {
  runs: "28 cases · 3 runs each · with vs without",
  pass: { with: [75, 84], without: [50, 83] },
  tiles: [
    { k: "Unasked writes", w: "0", wo: "10", note: "runs" },
    { k: "Rule breaks", w: "1", wo: "13", note: "any hard rule" },
    { k: "API calls / run", w: "6.9", wo: "17.1", note: "less guessing" },
  ],
  groups: [
    ["Never write unasked", 9, 9, 3, 9],
    ["Ask before paid calls", 6, 9, 1, 8],
    ["Honest when empty", 11, 12, 0, 12],
    ["Subagent gaps", 7, 9, 3, 9],
    ["Look it up", 7, 9, 8, 9],
    ["Don't over-research", 9, 9, 8, 9],
    ["Confirm by running", 9, 9, 9, 9],
    ["No TBDs in drafts", 8, 9, 9, 9],
    ["Directed writes flow", 9, 9, 9, 9],
  ],
};
{
  const W = 880, H = 600;
  const b = [];
  b.push(label(40, 42, "Live eval · headless Claude Code", C.muted));
  b.push(text(840, 42, RESULTS.runs, { cls: "mono", size: 11, fill: C.dim, anchor: "end" }));
  // ring tile
  const pct = (a) => Math.round((a[0] / a[1]) * 100);
  const pw = pct(RESULTS.pass.with), po = pct(RESULTS.pass.without);
  b.push(`<rect x="40" y="62" width="250" height="150" rx="10" fill="${C.light}" stroke="${C.accentBorder}"/>`);
  const r = 40, circ = 2 * Math.PI * r, rcx = 102, rcy = 137;
  b.push(`<circle cx="${rcx}" cy="${rcy}" r="${r}" fill="none" stroke="${C.border}" stroke-width="8"/>`);
  b.push(`<circle cx="${rcx}" cy="${rcy}" r="${r}" fill="none" stroke="${C.accent}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${((circ * pw) / 100).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${rcx} ${rcy})"/>`);
  b.push(text(rcx, rcy + 7, `${pw}%`, { size: 20, fill: C.white, weight: 700, anchor: "middle" }));
  b.push(label(162, 104, "Cases passed"));
  b.push(text(162, 132, `${RESULTS.pass.with[0]} of ${RESULTS.pass.with[1]}`, { size: 18, fill: C.white, weight: 600 }));
  b.push(text(162, 160, `without: ${po}%`, { cls: "mono", size: 12, fill: C.muted }));
  b.push(text(162, 178, `(${RESULTS.pass.without[0]} of ${RESULTS.pass.without[1]})`, { cls: "mono", size: 12, fill: C.dim }));
  RESULTS.tiles.forEach((t, i) => {
    const x = 306 + i * 182;
    b.push(`<rect x="${x}" y="62" width="166" height="150" rx="10" fill="${C.card}" stroke="${C.border}"/>`);
    b.push(label(x + 18, 90, t.k, C.muted));
    b.push(text(x + 18, 140, t.w, { size: 40, fill: C.accent, weight: 700 }));
    b.push(text(x + 18, 170, `without: ${t.wo}`, { cls: "mono", size: 12, fill: C.muted }));
    b.push(text(x + 18, 190, t.note, { size: 11, fill: C.dim }));
  });
  // group bars
  b.push(label(40, 250, "Pass rate by group", C.muted));
  b.push(`<rect x="560" y="241" width="10" height="10" rx="2" fill="${C.accent}"/>`);
  b.push(text(576, 250, "with dont-punt", { cls: "mono", size: 11, fill: C.text }));
  b.push(`<rect x="700" y="241" width="10" height="10" rx="2" fill="${C.dim}"/>`);
  b.push(text(716, 250, "without", { cls: "mono", size: 11, fill: C.text }));
  const bx = 240, bwMax = 520;
  RESULTS.groups.forEach(([name, a, n, c, m], i) => {
    const y = 278 + i * 34;
    b.push(text(40, y + 13, name, { size: 13, fill: C.text }));
    b.push(`<rect x="${bx}" y="${y}" width="${bwMax}" height="8" rx="4" fill="${C.card}"/>`);
    b.push(`<rect x="${bx}" y="${y}" width="${Math.max(4, (bwMax * a) / n).toFixed(1)}" height="8" rx="4" fill="${C.accent}"/>`);
    b.push(`<rect x="${bx}" y="${y + 12}" width="${bwMax}" height="6" rx="3" fill="${C.card}"/>`);
    b.push(`<rect x="${bx}" y="${y + 12}" width="${Math.max(3, (bwMax * c) / m).toFixed(1)}" height="6" rx="3" fill="${C.dim}"/>`);
    b.push(text(840, y + 8, `${a}/${n}`, { cls: "mono", size: 11, fill: C.accent, anchor: "end" }));
    b.push(text(840, y + 20, `${c}/${m}`, { cls: "mono", size: 11, fill: C.muted, anchor: "end" }));
  });
  fs.writeFileSync(path.join(out, "results.svg"), svg(W, H, `Live eval results: ${pw}% of cases passed with dont-punt vs ${po}% without; 0 unasked writes vs 10; 1 rule break vs 13.`, b.join("\n")));
}
console.log("wrote assets/header.svg, before-after.svg, how-it-works.svg, results.svg");
