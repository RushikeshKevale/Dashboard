import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_PATH = path.join(__dirname, "data", "github.json");
const CARDS_DIR = path.join(__dirname, "cards");
const README_PATH = path.join(ROOT, "README.md");

const require = createRequire(import.meta.url);
const FONT_DIR = path.join(path.dirname(require.resolve("@fontsource/jetbrains-mono/package.json")), "files");

const CYCLE_SEC = 12;

const ICONS_BY_SLUG = new Map();
for (const value of Object.values(simpleIcons)) {
  if (value && typeof value === "object" && value.slug && value.path) {
    ICONS_BY_SLUG.set(value.slug, value);
  }
}

// Custom fallback line icons when simple-icons does not ship a logo.
const FALLBACK_ICONS = {
  amazonwebservices: {
    title: "AWS",
    hex: "FF9900",
    markup: `<path d="M7.5 14.5h9.2a3.3 3.3 0 0 0 .3-6.58A4.6 4.6 0 0 0 8.2 6.8a3.9 3.9 0 0 0-.7 7.7Z" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linejoin="round"/><path d="M5.5 17.8c3.6 2.1 9.4 2.1 13 0" fill="none" stroke="CURRENT" stroke-width="1.8" stroke-linecap="round"/><path d="M16.6 17.1l2 .6-.6 2" fill="none" stroke="CURRENT" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  linkedin: {
    title: "LinkedIn",
    hex: "0A66C2",
    markup: `<rect x="3" y="3" width="18" height="18" rx="3.2" fill="none" stroke="CURRENT" stroke-width="1.9"/><circle cx="8" cy="8.2" r="1.25" fill="CURRENT"/><path d="M8 11v5.8M12.2 16.8V11m0 1.4c.6-1.1 1.7-1.6 2.9-1.6 1.6 0 2.6 1.1 2.6 3v3" fill="none" stroke="CURRENT" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  mail: {
    title: "Email",
    hex: "E1141A",
    markup: `<rect x="3" y="5.5" width="18" height="13" rx="2.4" fill="none" stroke="CURRENT" stroke-width="1.9"/><path d="M3.8 7l8.2 5.8L20.2 7" fill="none" stroke="CURRENT" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  default: {
    title: "Tool",
    hex: "E1141A",
    markup: `<polyline points="8 7 3 12 8 17" fill="none" stroke="CURRENT" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="16 7 21 12 16 17" fill="none" stroke="CURRENT" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><line x1="13.5" y1="5.5" x2="10.5" y2="18.5" stroke="CURRENT" stroke-width="1.9" stroke-linecap="round"/>`,
  },
};

const LANGUAGE_COLORS = {
  JavaScript: "#F7DF1E",
  TypeScript: "#3178C6",
  Python: "#3572A5",
  Java: "#B07219",
  HTML: "#E34C26",
  CSS: "#663399",
  Shell: "#89E051",
  Go: "#00ADD8",
  Rust: "#DEA584",
  C: "#555555",
  "C++": "#F34B7D",
};

// Proportional 5x7 pixel font for the header contribution-square banner.
const PIXEL_FONT = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["111", "010", "010", "010", "010", "010", "111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  0: ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  2: ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  3: ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  4: ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  5: ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  6: ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  7: ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  8: ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  9: ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "-": ["000", "000", "000", "111", "000", "000", "000"],
  ".": ["0", "0", "0", "0", "0", "0", "1"],
  " ": ["00", "00", "00", "00", "00", "00", "00"],
};

export function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function shortHash(input) {
  return crypto.createHash("sha1").update(String(input)).digest("hex").slice(0, 7);
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, "0")}${clamp(g).toString(16).padStart(2, "0")}${clamp(b).toString(16).padStart(2, "0")}`.toUpperCase();
}

function lerpHex(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Build 7 shades (index 0 = empty background, 1..6 = accent ramp) for the 40x40 portrait grid.
function buildPortraitRamp(squares) {
  const [empty, s1, s2, s3, s4] = squares;
  return [
    empty,
    s1,
    lerpHex(s1, s2, 0.5),
    s2,
    lerpHex(s2, s3, 0.55),
    s3,
    s4,
  ];
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatShortDate(iso) {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[month - 1]} ${day}, ${year}`;
}

function formatDateRange(start, end) {
  if (!start || !end) return "No active streak";
  const [sy, sm, sd] = start.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (start === end) return `${months[sm - 1]} ${sd}`;
  if (sy === ey) return `${months[sm - 1]} ${sd} - ${months[em - 1]} ${ed}`;
  return `${months[sm - 1]} ${sd}, ${sy} - ${months[em - 1]} ${ed}, ${ey}`;
}

function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  const consumed = lines.join(" ").split(/\s+/).filter(Boolean).length;
  const remaining = words.slice(consumed).join(" ");
  if (remaining) {
    if (remaining.length <= maxChars) {
      lines.push(remaining);
    } else {
      lines.push(`${remaining.slice(0, maxChars - 3).trimEnd()}...`);
    }
  } else if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

function truncateText(text, maxChars) {
  const str = String(text);
  return str.length > maxChars ? `${str.slice(0, maxChars - 3)}...` : str;
}

const fontBuffers = {
  400: null,
  700: null,
};

async function loadFonts() {
  if (!fontBuffers[400]) {
    fontBuffers[400] = await fs.readFile(path.join(FONT_DIR, "jetbrains-mono-latin-400-normal.woff2"));
  }
  if (!fontBuffers[700]) {
    fontBuffers[700] = await fs.readFile(path.join(FONT_DIR, "jetbrains-mono-latin-700-normal.woff2"));
  }
}

async function embedSubsetFontCss(regularChars, boldChars) {
  const blocks = [];
  const subsetAndEncode = async (weight, rawChars) => {
    const unique = [...new Set([" ", ...String(rawChars || "")])].join("");
    if (!unique.trim()) return "";
    const subset = await subsetFont(fontBuffers[weight], unique, { targetFormat: "woff2" });
    const base64 = Buffer.from(subset).toString("base64");
    return `@font-face{font-family:"JBMono";font-style:normal;font-weight:${weight};src:url("data:font/woff2;base64,${base64}") format("woff2");}`;
  };
  if (regularChars) blocks.push(await subsetAndEncode(400, regularChars));
  if (boldChars) blocks.push(await subsetAndEncode(700, boldChars));
  return blocks.filter(Boolean).join("");
}

function wrapSvg({ width, height, title, css, fontCss, body }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
<title>${escapeXml(title)}</title>
<style>${fontCss}
.card-text{font-family:"JBMono",monospace;}
${css}
@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation:none !important;transition:none !important;}}
</style>
${body}
</svg>
`;
}

function cardFrame(width, height, theme) {
  return `<rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="16" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1.5"/>`;
}

function cardHeaderMarkup(x, y, label, meta, theme, { badge = null, rightEdge = 1238 } = {}) {
  const labelWidth = label.length * 10.6;
  let markup = `<rect x="${x}" y="${y - 10}" width="10" height="10" rx="2.5" fill="${theme.accent}"/>`;
  markup += `<text class="card-text" x="${x + 19}" y="${y}" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(label)}</text>`;
  if (meta) {
    markup += `<text class="card-text" x="${x + 28 + labelWidth}" y="${y}" font-size="13" font-weight="400" fill="${theme.muted}">${escapeXml(meta)}</text>`;
  }
  if (badge) {
    const badgeWidth = badge.length * 7.2 + 20;
    const bx = rightEdge - badgeWidth;
    markup += `<rect x="${bx}" y="${y - 15}" width="${badgeWidth}" height="22" rx="11" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>`;
    markup += `<text class="card-text" x="${bx + badgeWidth / 2}" y="${y - 0.5}" text-anchor="middle" font-size="10.5" font-weight="400" fill="${theme.muted}">${escapeXml(badge)}</text>`;
  }
  return markup;
}

function buildSampleData(username) {
  // Deterministic illustrative sample data; clearly badged "Sample data" on every card that uses it.
  const rand = seededRandom(4207);
  const endDate = new Date("2026-12-16T00:00:00Z");
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - 364);

  const weeks = [];
  let currentWeek = [];
  const allDays = [];

  for (let i = 0; i < 365; i += 1) {
    const dateObj = new Date(startDate);
    dateObj.setUTCDate(startDate.getUTCDate() + i);
    const iso = dateObj.toISOString().slice(0, 10);
    const dow = dateObj.getUTCDay();

    if (i === 0 && dow > 0) {
      for (let pad = 0; pad < dow; pad += 1) currentWeek.push(null);
    }

    // Create a clean deterministic showcase streak (days 265..286 = 22 days) plus recent 6-day streak.
    let count = 0;
    if (i >= 265 && i <= 286) {
      count = 2 + Math.floor(rand() * 7);
    } else if (i >= 359) {
      count = 1 + Math.floor(rand() * 5);
    } else if (rand() < 0.52) {
      count = 1 + Math.floor(rand() * 8);
    }

    const level = count === 0 ? 0 : count <= 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;
    const day = { date: iso, count, level };
    allDays.push(day);
    currentWeek.push(day);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }
  if (currentWeek.length > 0) weeks.push(currentWeek);

  const total = allDays.reduce((sum, d) => sum + d.count, 0);
  const longestStart = allDays[265].date;
  const longestEnd = allDays[286].date;
  const currentStart = allDays[359].date;
  const currentEnd = allDays[364].date;

  return {
    isSample: true,
    username,
    stats: {
      commits: Math.round(total * 0.72),
      prs: 28,
      issues: 14,
      stars: 42,
      repos: 12,
      followers: 38,
    },
    languages: [
      { name: "JavaScript", pct: 34, color: "#F7DF1E" },
      { name: "TypeScript", pct: 24, color: "#3178C6" },
      { name: "Python", pct: 20, color: "#3572A5" },
      { name: "Java", pct: 14, color: "#B07219" },
      { name: "Shell", pct: 8, color: "#89E051" },
    ],
    calendar: {
      total,
      weeks,
      streaks: {
        current: { length: 6, start: currentStart, end: currentEnd },
        longest: { length: 22, start: longestStart, end: longestEnd },
      },
    },
  };
}

async function sampleAvatarGrid(avatarPath) {
  const size = 40;
  const { data, info } = await sharp(avatarPath)
    .rotate()
    .resize(size, size, { fit: "cover", position: "attention" })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const channels = info.channels;
  const lum = (r, c) => data[(r * size + c) * channels];

  // Sample border/corner pixels to detect plain light or dark background.
  const samples = [];
  for (let i = 0; i < size; i += 1) {
    samples.push(lum(0, i), lum(size - 1, i), lum(i, 0), lum(i, size - 1));
  }
  const topCornerAvg = (lum(0, 0) + lum(0, size - 1) + lum(0, 1) + lum(0, size - 2)) / 4;
  const isLightBg = topCornerAvg > 210;

  const fgValues = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const v = lum(r, c);
      if (isLightBg && v > 236) continue;
      if (!isLightBg && v < 18) continue;
      fgValues.push(v);
    }
  }
  const minFg = fgValues.length ? Math.min(...fgValues) : 0;
  const maxFg = fgValues.length ? Math.max(...fgValues) : 255;
  const span = Math.max(1, maxFg - minFg);

  const grid = [];
  for (let r = 0; r < size; r += 1) {
    const row = [];
    for (let c = 0; c < size; c += 1) {
      const v = lum(r, c);
      if ((isLightBg && v > 236) || (!isLightBg && v < 18)) {
        row.push({ isBg: true, norm: 0 });
      } else {
        // norm 0 = darkest feature (hair/eyes), norm 1 = brightest highlight (cheek/forehead).
        const norm = Math.max(0, Math.min(1, (v - minFg) / span));
        row.push({ isBg: false, norm });
      }
    }
    grid.push(row);
  }
  return grid;
}

function buildNameMatrix(rawText) {
  const text = String(rawText || "USER").toUpperCase();
  const rows = Array.from({ length: 7 }, () => []);

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const glyph = PIXEL_FONT[ch] || PIXEL_FONT[" "];
    if (i > 0) {
      for (let r = 0; r < 7; r += 1) rows[r].push(0);
    }
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < glyph[r].length; c += 1) {
        rows[r].push(glyph[r][c] === "1" ? 1 : 0);
      }
    }
  }

  // Pad with 1-square contribution frame on all sides.
  const paddedCols = rows[0].length + 2;
  const matrix = [Array(paddedCols).fill(0)];
  for (const row of rows) {
    matrix.push([0, ...row, 0]);
  }
  matrix.push(Array(paddedCols).fill(0));
  return matrix;
}

function renderIconMarkup(slug, color, size, mode) {
  const icon = ICONS_BY_SLUG.get(slug);
  if (!icon) {
    const fallback = FALLBACK_ICONS[slug] || FALLBACK_ICONS.default;
    const stroke = color || (mode === "dark" ? "#FBF3EC" : "#1E0B0C");
    return `<svg x="0" y="0" width="${size}" height="${size}" viewBox="0 0 24 24">${fallback.markup.replaceAll("CURRENT", stroke)}</svg>`;
  }

  const rawHex = `#${icon.hex}`;
  const lum = relativeLuminance(rawHex);
  let fill = color || rawHex;

  if (!color) {
    if (slug === "javascript") {
      // Iconic JS yellow square with dark cutout letters on both themes.
      return `<svg x="0" y="0" width="${size}" height="${size}" viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" rx="3" fill="#1E0B0C"/><path d="${icon.path}" fill="#F7DF1E"/></svg>`;
    }
    if (mode === "dark" && lum < 0.08) {
      fill = "#FBF3EC";
    } else if (mode === "light" && lum > 0.72) {
      fill = "#1E0B0C";
    }
  }

  return `<svg x="0" y="0" width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${icon.path}" fill="${fill}"/></svg>`;
}

function renderHeaderCard(config, theme, mode, avatarGrid, fontCss) {
  const W = 1280;
  const H = 420;
  const ramp = buildPortraitRamp(theme.squares);
  const rand = seededRandom(1337);

  // Left: 40x40 rounded square face/avatar grid.
  const gridSize = 40;
  const pitch = 8.7;
  const cell = 7.4;
  const originX = 42;
  const originY = 36;

  let avatarRects = "";
  for (let r = 0; r < gridSize; r += 1) {
    for (let c = 0; c < gridSize; c += 1) {
      const px = avatarGrid[r][c];
      let shadeIdx = 0;
      if (!px.isBg) {
        if (mode === "dark") {
          // Dark mode: dark shadows stay low maroon; bright highlights pop bright red-coral.
          shadeIdx = 1 + Math.min(5, Math.floor(px.norm * 5.999));
        } else {
          // Light mode: bright highlights stay soft blush; dark features turn deep crimson.
          shadeIdx = 1 + Math.min(5, Math.floor((1 - px.norm) * 5.999));
        }
      }
      const x = (originX + c * pitch).toFixed(1);
      const y = (originY + r * pitch).toFixed(1);
      const wave = Math.min(15, Math.floor(((r + c) / 78) * 16));
      avatarRects += `<rect class="${px.isBg ? "bg-px" : `av w${wave}`}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="1.5" fill="${ramp[shadeIdx]}"/>`;
    }
  }

  // Right: 5x7 pixel font name grid.
  const matrix = buildNameMatrix(config.headerName);
  const rows = matrix.length;
  const cols = matrix[0].length;
  const areaX = 434;
  const areaW = 804;
  const namePitch = Math.min(25, areaW / cols);
  const nameCell = Math.max(4, namePitch * 0.84);
  const nameGridW = cols * namePitch;
  const nameGridH = rows * namePitch;
  const nameX = areaX + (areaW - nameGridW) / 2;
  const nameY = 44 + Math.max(0, (196 - nameGridH) / 2);

  let nameRects = "";
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const isOn = matrix[r][c] === 1;
      const x = (nameX + c * namePitch).toFixed(1);
      const y = (nameY + r * namePitch).toFixed(1);
      const rx = Math.max(1.5, nameCell * 0.18).toFixed(1);
      const colBucket = Math.min(19, Math.floor((c / Math.max(1, cols - 1)) * 20));
      const noiseLvl = rand() < 0.28 ? 1 + Math.floor(rand() * 2) : 0;
      const baseFill = theme.squares[noiseLvl === 0 ? 0 : Math.min(2, noiseLvl)];
      if (isOn) {
        const activeColor = theme.accent;
        nameRects += `<rect class="n-bg" x="${x}" y="${y}" width="${nameCell.toFixed(1)}" height="${nameCell.toFixed(1)}" rx="${rx}" fill="${baseFill}" opacity="0.22"/>`;
        nameRects += `<rect class="n-on c${colBucket}" x="${x}" y="${y}" width="${nameCell.toFixed(1)}" height="${nameCell.toFixed(1)}" rx="${rx}" fill="${activeColor}"/>`;
      } else {
        const noiseCls = noiseLvl > 0 ? "n-noise" : "";
        nameRects += `<rect class="${noiseCls}" x="${x}" y="${y}" width="${nameCell.toFixed(1)}" height="${nameCell.toFixed(1)}" rx="${rx}" fill="${noiseLvl > 0 ? baseFill : theme.squares[0]}"/>`;
      }
    }
  }

  // Soft diagonal highlight bar that sweeps across the name squares while holding.
  const clipId = `name-clip-${mode}`;
  const gradId = `sweep-grad-${mode}`;
  const sweepOverlay = `
    <defs>
      <clipPath id="${clipId}">
        <rect x="${nameX.toFixed(1)}" y="${nameY.toFixed(1)}" width="${nameGridW.toFixed(1)}" height="${nameGridH.toFixed(1)}" rx="6"/>
      </clipPath>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/>
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="${mode === "dark" ? "0.28" : "0.42"}"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <g clip-path="url(#${clipId})">
      <rect class="sweep" x="${(nameX - 200).toFixed(1)}" y="${(nameY - 20).toFixed(1)}" width="150" height="${(nameGridH + 40).toFixed(1)}" fill="url(#${gradId})" transform="skewX(-18)"/>
    </g>`;

  const waveCss = Array.from({ length: 16 }, (_, i) => `.w${i}{animation-delay:${(i * 0.055).toFixed(3)}s;}`).join("");
  const colCss = Array.from({ length: 20 }, (_, i) => `.c${i}{animation-delay:${(i * 0.045).toFixed(3)}s;}`).join("");

  const roleY = 294;
  const locY = 336;
  const roleText = truncateText(config.role, 50);

  const css = `
.av{transform-box:fill-box;transform-origin:center;animation:avPop ${CYCLE_SEC}s ease-out infinite;}
${waveCss}
@keyframes avPop{
  0%{opacity:0;transform:scale(.15);}
  5%{opacity:1;transform:scale(1.08);}
  8%{opacity:1;transform:scale(1);}
  85%{opacity:1;transform:scale(1);}
  92%{opacity:0;transform:scale(.25);}
  100%{opacity:0;transform:scale(.15);}
}
.n-on{transform-box:fill-box;transform-origin:center;animation:nameLight ${CYCLE_SEC}s cubic-bezier(.22,1,.36,1) infinite;}
${colCss}
@keyframes nameLight{
  0%,6%{opacity:0;transform:scale(.6);}
  11%{opacity:1;transform:scale(1.06);}
  14%{opacity:1;transform:scale(1);}
  84%{opacity:1;transform:scale(1);}
  91%{opacity:0;transform:scale(.5);}
  100%{opacity:0;transform:scale(.6);}
}
.n-noise{opacity:.12;animation:noiseFade ${CYCLE_SEC}s ease-in-out infinite;}
@keyframes noiseFade{
  0%,4%{opacity:.9;}
  14%{opacity:.12;}
  82%{opacity:.12;}
  90%{opacity:.7;}
  100%{opacity:.9;}
}
.sweep{opacity:0;animation:sweepRun ${CYCLE_SEC}s ease-in-out infinite;}
@keyframes sweepRun{
  0%,22%{opacity:0;transform:translateX(0) skewX(-18deg);}
  26%{opacity:1;}
  38%{opacity:1;transform:translateX(${(nameGridW + 320).toFixed(0)}px) skewX(-18deg);}
  40%,100%{opacity:0;transform:translateX(${(nameGridW + 320).toFixed(0)}px) skewX(-18deg);}
}
.hdr-meta{animation:metaFade ${CYCLE_SEC}s ease-out infinite;}
@keyframes metaFade{
  0%,10%{opacity:0;transform:translateY(6px);}
  16%{opacity:1;transform:translateY(0);}
  84%{opacity:1;transform:translateY(0);}
  91%{opacity:0;transform:translateY(4px);}
  100%{opacity:0;transform:translateY(6px);}
}
`;

  const body = `
${cardFrame(W, H, theme)}
${avatarRects}
${nameRects}
${sweepOverlay}
<g class="hdr-meta">
  <text class="card-text" x="${areaX + 4}" y="${roleY}" font-size="23" font-weight="700" fill="${theme.text}">${escapeXml(roleText)}</text>
  <rect x="${areaX + 4}" y="${locY - 12}" width="10" height="10" rx="2.5" fill="${theme.accent}"/>
  <text class="card-text" x="${areaX + 24}" y="${locY}" font-size="17" font-weight="400" fill="${theme.muted}">${escapeXml(config.location)}</text>
</g>`;

  return wrapSvg({
    width: W,
    height: H,
    title: `${config.displayName} — ${config.role}`,
    css,
    fontCss,
    body,
  });
}

function renderAboutCard(config, theme, mode, fontCss) {
  const W = 1280;
  const entries = config.about || [];
  const rowPitch = 46;
  const startY = 104;
  const H = Math.max(220, startY + entries.length * rowPitch + 24);
  const lineX = 56;
  const lineTop = startY - 4;
  const lineBottom = startY + (Math.max(1, entries.length) - 1) * rowPitch - 4;
  const lineLen = Math.max(1, lineBottom - lineTop);

  let rowsMarkup = "";
  entries.forEach((entry, idx) => {
    const y = startY + idx * rowPitch;
    const hash = shortHash(`${entry.message}|${entry.date}`);
    const isHead = idx === 0;
    const msgX = isHead ? 286 : 162;
    const maxMsgLen = isHead ? 68 : 80;
    const msg = truncateText(entry.message, maxMsgLen);
    const delay = (0.25 + idx * 0.18).toFixed(2);

    const node = isHead
      ? `<circle cx="${lineX}" cy="${y - 5}" r="6.5" fill="${theme.bg}" stroke="${theme.accent}" stroke-width="2.6"/>`
      : `<rect x="${lineX - 5.5}" y="${y - 10.5}" width="11" height="11" rx="2.5" fill="${theme.accent}"/>`;

    rowsMarkup += `<g class="log-row" style="animation-delay:${delay}s;">
  ${node}
  <text class="card-text" x="80" y="${y}" font-size="14" font-weight="400" fill="${theme.muted}">${escapeXml(hash)}</text>
  ${isHead ? `<text class="card-text" x="158" y="${y}" font-size="14" font-weight="700" fill="${theme.accent}">(HEAD -&gt; main)</text>` : ""}
  <text class="card-text" x="${msgX}" y="${y}" font-size="15.5" font-weight="400" fill="${theme.text}">${escapeXml(msg)}</text>
  <text class="card-text" x="1238" y="${y}" text-anchor="end" font-size="13.5" font-weight="400" fill="${theme.muted}">${escapeXml(entry.date)}</text>
</g>`;
  });

  const css = `
.branch-line{stroke-dasharray:${lineLen};stroke-dashoffset:0;animation:drawLine ${CYCLE_SEC}s ease-out infinite;}
@keyframes drawLine{
  0%{stroke-dashoffset:${lineLen};opacity:0;}
  4%{opacity:1;}
  16%{stroke-dashoffset:0;opacity:1;}
  84%{stroke-dashoffset:0;opacity:1;}
  92%{stroke-dashoffset:${lineLen};opacity:0;}
  100%{stroke-dashoffset:${lineLen};opacity:0;}
}
.log-row{animation:rowIn ${CYCLE_SEC}s ease-out infinite;}
@keyframes rowIn{
  0%,2%{opacity:0;transform:translateX(-10px);}
  8%{opacity:1;transform:translateX(0);}
  84%{opacity:1;transform:translateX(0);}
  91%{opacity:0;transform:translateX(6px);}
  100%{opacity:0;transform:translateX(-10px);}
}
`;

  const body = `
${cardFrame(W, H, theme)}
${cardHeaderMarkup(42, 48, "about", "git log --graph", theme)}
<line class="branch-line" x1="${lineX}" y1="${lineTop}" x2="${lineX}" y2="${lineBottom}" stroke="${theme.accent}" stroke-width="2.5" stroke-linecap="round"/>
${rowsMarkup}`;

  return wrapSvg({
    width: W,
    height: H,
    title: `About ${config.displayName} — git log`,
    css,
    fontCss,
    body,
  });
}

function renderStackCard(config, theme, mode, fontCss) {
  const W = 1280;
  const items = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const padX = 42;
  const gap = 16;
  const tileW = (W - padX * 2 - gap * (cols - 1)) / cols;
  const tileH = 122;
  const startY = 82;
  const H = startY + rows * tileH + (rows - 1) * gap + 34;

  let tiles = "";
  items.forEach((item, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = padX + c * (tileW + gap);
    const y = startY + r * (tileH + gap);
    const delay = (idx * 0.08).toFixed(2);
    const iconMarkup = renderIconMarkup(item.slug, null, 44, mode);
    const iconX = x + (tileW - 44) / 2;
    const iconY = y + 24;
    const label = truncateText(item.name, 13);

    tiles += `<g class="tile" style="animation-delay:${delay}s;">
  <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${tileW.toFixed(1)}" height="${tileH}" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
  <g transform="translate(${iconX.toFixed(1)}, ${iconY.toFixed(1)})">${iconMarkup}</g>
  <text class="card-text" x="${(x + tileW / 2).toFixed(1)}" y="${(y + 98).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="400" fill="${theme.text}">${escapeXml(label)}</text>
</g>`;
  });

  const css = `
.tile{transform-box:fill-box;transform-origin:center;animation:tileFlip ${CYCLE_SEC}s cubic-bezier(.22,1,.36,1) infinite;}
@keyframes tileFlip{
  0%{opacity:0;transform:scaleX(.05) translateY(6px);}
  5%{opacity:1;transform:scaleX(1.04) translateY(0);}
  8%{opacity:1;transform:scaleX(1) translateY(0);}
  84%{opacity:1;transform:scaleX(1) translateY(0);}
  91%{opacity:0;transform:scaleX(.05) translateY(4px);}
  100%{opacity:0;transform:scaleX(.05) translateY(6px);}
}
`;

  const body = `
${cardFrame(W, H, theme)}
${cardHeaderMarkup(42, 48, "stack", `ls ~/stack | wc -l  ${items.length}`, theme)}
${tiles}`;

  return wrapSvg({
    width: W,
    height: H,
    title: `Tech stack — ${items.length} tools`,
    css,
    fontCss,
    body,
  });
}

function renderStatsCard(config, data, theme, mode, fontCss) {
  const W = 630;
  const H = 360;
  const metrics = [
    { label: "commits", value: data.stats.commits },
    { label: "PRs", value: data.stats.prs },
    { label: "issues", value: data.stats.issues },
    { label: "stars", value: data.stats.stars },
    { label: "repos", value: data.stats.repos },
  ];

  const maxBlocks = 10;
  const maxRef = Math.max(10, ...metrics.map((m) => m.value));
  const blockW = 46;
  const blockH = 15;
  const blockGap = 4;
  const baseBottomY = 290;
  const startX = 85;
  const colStep = 115;

  let towers = "";
  metrics.forEach((metric, colIdx) => {
    const cx = startX + colIdx * colStep;
    const x = cx - blockW / 2;
    const count =
      metric.value <= 0
        ? 0
        : Math.min(
            maxBlocks,
            Math.max(1, Math.round((Math.log10(metric.value + 1) / Math.log10(maxRef + 1)) * maxBlocks))
          );

    // Faint background guide slots so empty towers stay grounded.
    for (let lvl = 0; lvl < maxBlocks; lvl += 1) {
      const by = baseBottomY - (lvl + 1) * blockH - lvl * blockGap;
      towers += `<rect x="${x}" y="${by}" width="${blockW}" height="${blockH}" rx="4" fill="${theme.squares[0]}"/>`;
    }

    // Active filled blocks stacked bottom-to-top.
    for (let lvl = 0; lvl < count; lvl += 1) {
      const by = baseBottomY - (lvl + 1) * blockH - lvl * blockGap;
      const shadeIdx = 1 + Math.min(3, Math.floor((lvl / Math.max(1, maxBlocks - 1)) * 3.99));
      const delay = (colIdx * 0.14 + lvl * 0.06).toFixed(2);
      towers += `<rect class="blk" style="animation-delay:${delay}s;" x="${x}" y="${by}" width="${blockW}" height="${blockH}" rx="4" fill="${theme.squares[shadeIdx]}"/>`;
    }

    const topY = baseBottomY - count * (blockH + blockGap) - 10;
    const valueDelay = (colIdx * 0.14 + count * 0.06 + 0.08).toFixed(2);
    towers += `<text class="card-text val" style="animation-delay:${valueDelay}s;" x="${cx}" y="${topY}" text-anchor="middle" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(formatNumber(metric.value))}</text>`;
    towers += `<text class="card-text" x="${cx}" y="${baseBottomY + 24}" text-anchor="middle" font-size="13" font-weight="400" fill="${theme.muted}">${escapeXml(metric.label)}</text>`;
  });

  const css = `
.blk{transform-box:fill-box;transform-origin:center;animation:blkDrop ${CYCLE_SEC}s cubic-bezier(.22,1,.36,1) infinite;}
@keyframes blkDrop{
  0%{opacity:0;transform:translateY(-30px) scale(.85);}
  5%{opacity:1;transform:translateY(2px) scale(1.02);}
  8%{opacity:1;transform:translateY(0) scale(1);}
  84%{opacity:1;transform:translateY(0) scale(1);}
  91%{opacity:0;transform:translateY(14px) scale(.85);}
  100%{opacity:0;transform:translateY(-30px) scale(.85);}
}
.val{animation:valPop ${CYCLE_SEC}s ease-out infinite;}
@keyframes valPop{
  0%{opacity:0;}
  6%{opacity:1;}
  84%{opacity:1;}
  90%{opacity:0;}
  100%{opacity:0;}
}
`;

  const body = `
${cardFrame(W, H, theme)}
${cardHeaderMarkup(32, 42, "stats", "gh api graphql", theme, {
  badge: data.isSample ? "Sample data" : null,
  rightEdge: 598,
})}
${towers}
<text class="card-text" x="32" y="340" font-size="12" font-weight="400" fill="${theme.muted}">@${escapeXml(config.username)}  /  ${escapeXml(formatNumber(data.stats.followers))} followers</text>`;

  return wrapSvg({
    width: W,
    height: H,
    title: `GitHub stats for ${config.username}${data.isSample ? " (Sample data)" : ""}`,
    css,
    fontCss,
    body,
  });
}

function renderLanguagesCard(config, data, theme, mode, fontCss) {
  const W = 630;
  const H = 360;
  const swatchPalette =
    mode === "dark"
      ? ["#FF5A5E", "#E1141A", "#9A1218", "#F3A09A", "#B07875", "#5E3837"]
      : ["#7A080C", "#E1141A", "#F07870", "#F7C6BF", "#B8938C", "#8F6A64"];

  const langs = data.languages || [];
  const cells = [];
  langs.forEach((lang, idx) => {
    const color = swatchPalette[idx % swatchPalette.length];
    for (let i = 0; i < lang.pct && cells.length < 100; i += 1) {
      cells.push({ color, name: lang.name });
    }
  });
  while (cells.length < 100) {
    cells.push({ color: theme.squares[0], name: "" });
  }

  const gridX = 32;
  const gridY = 78;
  const sq = 21;
  const gap = 4;

  let gridMarkup = "";
  for (let i = 0; i < 100; i += 1) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gridX + c * (sq + gap);
    const y = gridY + r * (sq + gap);
    const bucket = Math.min(19, Math.floor(i / 5));
    gridMarkup += `<rect class="lang-sq l${bucket}" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${cells[i].color}"/>`;
  }

  let legendMarkup = "";
  if (langs.length === 0) {
    legendMarkup = `<text class="card-text" x="316" y="198" font-size="14" font-weight="400" fill="${theme.muted}">No public code yet</text>`;
  } else {
    langs.forEach((lang, idx) => {
      const ly = 112 + idx * 42;
      const color = swatchPalette[idx % swatchPalette.length];
      const delay = (0.15 + idx * 0.14).toFixed(2);
      legendMarkup += `<g class="leg-row" style="animation-delay:${delay}s;">
  <rect x="316" y="${ly - 13}" width="16" height="16" rx="4" fill="${color}"/>
  <text class="card-text" x="344" y="${ly}" font-size="15" font-weight="700" fill="${theme.text}">${escapeXml(truncateText(lang.name, 14))}</text>
  <text class="card-text" x="598" y="${ly}" text-anchor="end" font-size="15" font-weight="400" fill="${theme.muted}">${lang.pct}%</text>
  <line x1="316" y1="${ly + 14}" x2="598" y2="${ly + 14}" stroke="${theme.border}" stroke-width="1"/>
</g>`;
    });
  }

  const bucketCss = Array.from({ length: 20 }, (_, i) => `.l${i}{animation-delay:${(i * 0.055).toFixed(3)}s;}`).join("");

  const css = `
.lang-sq{transform-box:fill-box;transform-origin:center;animation:sqPop ${CYCLE_SEC}s ease-out infinite;}
${bucketCss}
@keyframes sqPop{
  0%{opacity:0;transform:scale(.2);}
  4%{opacity:1;transform:scale(1.08);}
  7%{opacity:1;transform:scale(1);}
  84%{opacity:1;transform:scale(1);}
  91%{opacity:0;transform:scale(.25);}
  100%{opacity:0;transform:scale(.2);}
}
.leg-row{animation:legIn ${CYCLE_SEC}s ease-out infinite;}
@keyframes legIn{
  0%{opacity:0;transform:translateX(8px);}
  7%{opacity:1;transform:translateX(0);}
  84%{opacity:1;transform:translateX(0);}
  91%{opacity:0;transform:translateX(4px);}
  100%{opacity:0;transform:translateX(8px);}
}
`;

  const body = `
${cardFrame(W, H, theme)}
${cardHeaderMarkup(32, 42, "languages", "10x10 · 1% each", theme, {
  badge: data.isSample ? "Sample data" : null,
  rightEdge: 598,
})}
${gridMarkup}
${legendMarkup}`;

  return wrapSvg({
    width: W,
    height: H,
    title: `Languages breakdown for ${config.username}${data.isSample ? " (Sample data)" : ""}`,
    css,
    fontCss,
    body,
  });
}

function renderStreakCard(config, data, theme, mode, fontCss) {
  const W = 1280;
  const H = 326;
  const weeks = data.calendar.weeks || [];
  const streaks = data.calendar.streaks;
  const longestStart = streaks.longest.start;
  const longestEnd = streaks.longest.end;

  const gridX = 42;
  const gridY = 104;
  const sq = 13.5;
  const gap = 3;
  const pitch = sq + gap;
  const maxWeeks = 53;
  const visibleWeeks = weeks.slice(-maxWeeks);

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let monthLabels = "";
  let prevMonth = -1;

  let gridMarkup = "";
  let streakIndex = 0;
  const longestDays = [];

  visibleWeeks.forEach((week, wi) => {
    const firstValid = week.find(Boolean);
    if (firstValid) {
      const m = Number(firstValid.date.split("-")[1]) - 1;
      if (m !== prevMonth && wi < visibleWeeks.length - 1) {
        monthLabels += `<text class="card-text" x="${(gridX + wi * pitch).toFixed(1)}" y="${gridY - 12}" font-size="11.5" font-weight="400" fill="${theme.muted}">${monthNames[m]}</text>`;
        prevMonth = m;
      }
    }

    week.forEach((day, di) => {
      if (!day) return;
      const x = (gridX + wi * pitch).toFixed(1);
      const y = (gridY + di * pitch).toFixed(1);
      const fill = theme.squares[Math.max(0, Math.min(4, day.level || 0))];
      const colBucket = Math.min(17, Math.floor((wi / Math.max(1, visibleWeeks.length - 1)) * 18));
      gridMarkup += `<rect class="cal-sq cb${colBucket}" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${fill}"/>`;

      if (
        longestStart &&
        longestEnd &&
        day.date >= longestStart &&
        day.date <= longestEnd &&
        day.count > 0
      ) {
        longestDays.push({ x, y, idx: streakIndex });
        streakIndex += 1;
      }
    });
  });

  // Overlay squares for the longest streak lighting up sequentially one day at a time.
  const streakHighlightFill = mode === "dark" ? "#FF8A8E" : "#9A0B10";
  const streakStroke = mode === "dark" ? "#FBF3EC" : "#E1141A";
  let streakMarkup = "";
  const totalStreak = Math.max(1, longestDays.length);
  longestDays.forEach((item) => {
    const delay = (1.6 + (item.idx / totalStreak) * 1.4).toFixed(2);
    streakMarkup += `<rect class="st-hl" style="animation-delay:${delay}s;" x="${item.x}" y="${item.y}" width="${sq}" height="${sq}" rx="3" fill="${streakHighlightFill}" stroke="${streakStroke}" stroke-width="1.3"/>`;
  });

  // Legend below the contribution calendar.
  const legY = gridY + 7 * pitch + 26;
  let legend = `<text class="card-text" x="${gridX}" y="${legY + 10}" font-size="11.5" font-weight="400" fill="${theme.muted}">Less</text>`;
  theme.squares.forEach((col, i) => {
    legend += `<rect x="${gridX + 36 + i * 16}" y="${legY}" width="12" height="12" rx="2.5" fill="${col}"/>`;
  });
  legend += `<text class="card-text" x="${gridX + 36 + 5 * 16 + 6}" y="${legY + 10}" font-size="11.5" font-weight="400" fill="${theme.muted}">More</text>`;
  if (longestDays.length > 0) {
    legend += `<rect x="${gridX + 204}" y="${legY}" width="12" height="12" rx="2.5" fill="${streakHighlightFill}" stroke="${streakStroke}" stroke-width="1"/>`;
    legend += `<text class="card-text" x="${gridX + 224}" y="${legY + 10}" font-size="11.5" font-weight="400" fill="${theme.muted}">Longest streak</text>`;
  }

  // Right KPI column.
  const divX = 944;
  const kpiX = 978;
  const kpis = `
<line x1="${divX}" y1="74" x2="${divX}" y2="${H - 36}" stroke="${theme.border}" stroke-width="1.5"/>
<g class="kpi">
  <text class="card-text" x="${kpiX}" y="102" font-size="11.5" font-weight="700" fill="${theme.muted}">TOTAL CONTRIBUTIONS</text>
  <text class="card-text" x="${kpiX}" y="138" font-size="32" font-weight="700" fill="${theme.text}">${escapeXml(formatNumber(data.calendar.total))}</text>
  <text class="card-text" x="${kpiX}" y="156" font-size="11.5" font-weight="400" fill="${theme.muted}">past 52 weeks</text>

  <line x1="${kpiX}" y1="174" x2="1236" y2="174" stroke="${theme.border}" stroke-width="1"/>
  <text class="card-text" x="${kpiX}" y="196" font-size="11.5" font-weight="700" fill="${theme.muted}">CURRENT STREAK</text>
  <text class="card-text" x="${kpiX}" y="226" font-size="24" font-weight="700" fill="${theme.text}">${streaks.current.length} ${streaks.current.length === 1 ? "day" : "days"}</text>
  <text class="card-text" x="1236" y="226" text-anchor="end" font-size="11.5" font-weight="400" fill="${theme.muted}">${escapeXml(formatDateRange(streaks.current.start, streaks.current.end))}</text>

  <line x1="${kpiX}" y1="244" x2="1236" y2="244" stroke="${theme.border}" stroke-width="1"/>
  <text class="card-text" x="${kpiX}" y="266" font-size="11.5" font-weight="700" fill="${theme.accent}">LONGEST STREAK</text>
  <text class="card-text" x="${kpiX}" y="296" font-size="24" font-weight="700" fill="${theme.accent}">${streaks.longest.length} ${streaks.longest.length === 1 ? "day" : "days"}</text>
  <text class="card-text" x="1236" y="296" text-anchor="end" font-size="11.5" font-weight="400" fill="${theme.muted}">${escapeXml(formatDateRange(streaks.longest.start, streaks.longest.end))}</text>
</g>`;

  const calBucketCss = Array.from({ length: 18 }, (_, i) => `.cb${i}{animation-delay:${(i * 0.045).toFixed(3)}s;}`).join("");

  const css = `
.cal-sq{transform-box:fill-box;transform-origin:center;animation:calIn ${CYCLE_SEC}s ease-out infinite;}
${calBucketCss}
@keyframes calIn{
  0%{opacity:0;transform:scale(.35);}
  5%{opacity:1;transform:scale(1);}
  85%{opacity:1;transform:scale(1);}
  92%{opacity:0;transform:scale(.35);}
  100%{opacity:0;transform:scale(.35);}
}
.st-hl{transform-box:fill-box;transform-origin:center;animation:streakPop ${CYCLE_SEC}s cubic-bezier(.22,1,.36,1) infinite;}
@keyframes streakPop{
  0%,2%{opacity:0;transform:scale(.4);}
  6%{opacity:1;transform:scale(1.16);}
  9%{opacity:1;transform:scale(1);}
  78%{opacity:1;transform:scale(1);}
  86%{opacity:0;transform:scale(.5);}
  100%{opacity:0;transform:scale(.4);}
}
.kpi{animation:kpiFade ${CYCLE_SEC}s ease-out infinite;}
@keyframes kpiFade{
  0%,4%{opacity:0;transform:translateX(8px);}
  12%{opacity:1;transform:translateX(0);}
  85%{opacity:1;transform:translateX(0);}
  92%{opacity:0;transform:translateX(8px);}
  100%{opacity:0;transform:translateX(8px);}
}
`;

  const body = `
${cardFrame(W, H, theme)}
${cardHeaderMarkup(42, 46, "streak", "52 weeks", theme, {
  badge: data.isSample ? "Sample data" : null,
  rightEdge: 1238,
})}
${monthLabels}
${gridMarkup}
${streakMarkup}
${legend}
${kpis}`;

  return wrapSvg({
    width: W,
    height: H,
    title: `Contribution streak for ${config.username}${data.isSample ? " (Sample data)" : ""}`,
    css,
    fontCss,
    body,
  });
}

function renderProjectsHeaderCard(config, theme, mode, fontCss) {
  const W = 1280;
  const H = 68;
  const count = (config.projects || []).length;
  let accentSquares = "";
  for (let i = 0; i < 14; i += 1) {
    const x = 1238 - (14 - i) * 14;
    const shade = theme.squares[i < 5 ? 0 : i < 9 ? 1 : i < 12 ? 2 : 3];
    accentSquares += `<rect class="ph-sq" style="animation-delay:${(i * 0.05).toFixed(2)}s;" x="${x}" y="29" width="10" height="10" rx="2.5" fill="${shade}"/>`;
  }

  const css = `
.ph-sq{transform-box:fill-box;transform-origin:center;animation:phPop ${CYCLE_SEC}s ease-out infinite;}
@keyframes phPop{
  0%{opacity:0;transform:scale(.2);}
  5%{opacity:1;transform:scale(1);}
  84%{opacity:1;transform:scale(1);}
  92%{opacity:0;transform:scale(.2);}
  100%{opacity:0;transform:scale(.2);}
}
`;

  const body = `
${cardFrame(W, H, theme)}
${cardHeaderMarkup(42, 40, "projects", `ls ~/repos  ·  ${count} pinned`, theme)}
${accentSquares}`;

  return wrapSvg({
    width: W,
    height: H,
    title: `Pinned projects for ${config.username}`,
    css,
    fontCss,
    body,
  });
}

function renderProjectCard(project, index, theme, mode, fontCss) {
  const W = 630;
  const H = 186;
  const barCount = 12;
  let barMarkup = "";
  for (let i = 0; i < barCount; i += 1) {
    const shade = theme.squares[1 + (i % 4)];
    const delay = (index * 0.16 + i * 0.05).toFixed(2);
    barMarkup += `<rect class="pj-sq" style="animation-delay:${delay}s;" x="${30 + i * 13}" y="18" width="9" height="5" rx="1.5" fill="${shade}"/>`;
  }

  const lines = wrapText(project.description || "", 52, 2);
  const descMarkup = lines
    .map(
      (line, i) =>
        `<text class="card-text" x="30" y="${92 + i * 23}" font-size="14" font-weight="400" fill="${theme.muted}">${escapeXml(line)}</text>`
    )
    .join("");

  const langColor = LANGUAGE_COLORS[project.language] || theme.accent;
  const langMarkup = `<circle cx="36" cy="150" r="5" fill="${langColor}" stroke="${theme.border}" stroke-width="0.6"/>
<text class="card-text" x="49" y="155" font-size="13" font-weight="400" fill="${theme.text}">${escapeXml(project.language || "Code")}</text>`;

  // Right-aligned tag pills.
  const tags = (project.tags || []).slice(0, 3);
  let cursorX = 600;
  let tagsMarkup = "";
  for (let i = tags.length - 1; i >= 0; i -= 1) {
    const tag = truncateText(tags[i], 14);
    const pillW = tag.length * 7.6 + 18;
    const px = cursorX - pillW;
    tagsMarkup += `<rect x="${px.toFixed(1)}" y="138" width="${pillW.toFixed(1)}" height="24" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>`;
    tagsMarkup += `<text class="card-text" x="${(px + pillW / 2).toFixed(1)}" y="154" text-anchor="middle" font-size="11.5" font-weight="400" fill="${theme.muted}">${escapeXml(tag)}</text>`;
    cursorX = px - 8;
  }

  const arrowMarkup = `<g transform="translate(580, 38)" fill="none" stroke="${theme.muted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="2" y1="14" x2="14" y2="2"/><polyline points="6 2 14 2 14 10"/></g>`;

  const repoIcon = `<g transform="translate(30, 39)" fill="none" stroke="${theme.accent}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H19"/><path d="M6.5 2H19v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></g>`;

  const css = `
.pj-sq{transform-box:fill-box;transform-origin:center;animation:pjIn ${CYCLE_SEC}s ease-out infinite;}
@keyframes pjIn{
  0%{opacity:0;transform:scaleX(.1);}
  6%{opacity:1;transform:scaleX(1);}
  85%{opacity:1;transform:scaleX(1);}
  92%{opacity:0;transform:scaleX(.1);}
  100%{opacity:0;transform:scaleX(.1);}
}
`;

  const body = `
${cardFrame(W, H, theme)}
${barMarkup}
${repoIcon}
<text class="card-text" x="58" y="57" font-size="18.5" font-weight="700" fill="${theme.text}">${escapeXml(truncateText(project.name, 34))}</text>
${arrowMarkup}
${descMarkup}
${langMarkup}
${tagsMarkup}`;

  return wrapSvg({
    width: W,
    height: H,
    title: `Project: ${project.name} — ${project.description}`,
    css,
    fontCss,
    body,
  });
}

function renderLinkCard(link, index, theme, mode, fontCss) {
  const W = 294;
  const H = 88;
  const iconMarkup = renderIconMarkup(link.slug, null, 24, mode);
  const subRaw = String(link.sublabel || "");
  const sub = truncateText(subRaw, 28);
  const subFontSize = sub.length > 21 ? 9.8 : 11.5;

  let dots = "";
  for (let i = 0; i < 3; i += 1) {
    const shade = theme.squares[i + 1];
    const delay = (index * 0.18 + i * 0.14).toFixed(2);
    dots += `<rect class="lk-dot" style="animation-delay:${delay}s;" x="266" y="${26 + i * 14}" width="8" height="8" rx="2" fill="${shade}"/>`;
  }

  const css = `
.lk-dot{transform-box:fill-box;transform-origin:center;animation:lkPulse ${CYCLE_SEC}s ease-out infinite;}
@keyframes lkPulse{
  0%{opacity:0;transform:scale(.25);}
  6%{opacity:1;transform:scale(1);}
  84%{opacity:1;transform:scale(1);}
  92%{opacity:0;transform:scale(.25);}
  100%{opacity:0;transform:scale(.25);}
}
`;

  const body = `
${cardFrame(W, H, theme)}
<rect x="18" y="21" width="46" height="46" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
<g transform="translate(29, 32)">${iconMarkup}</g>
<text class="card-text" x="78" y="42" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(link.label)}</text>
<text class="card-text" x="78" y="61" font-size="${subFontSize}" font-weight="400" fill="${theme.muted}">${escapeXml(sub)}</text>
${dots}`;

  return wrapSvg({
    width: W,
    height: H,
    title: `${link.label}: ${link.sublabel || link.url}`,
    css,
    fontCss,
    body,
  });
}

function renderFooterCard(config, theme, mode, fontCss) {
  const W = 1280;
  const H = 104;
  const barCount = 52;
  const startX = 42;
  const totalW = W - startX * 2;
  const step = totalW / barCount;
  const sqW = step - 4;

  let barMarkup = "";
  for (let i = 0; i < barCount; i += 1) {
    const x = (startX + i * step).toFixed(1);
    const shade = theme.squares[1 + Math.min(3, Math.floor((i / barCount) * 3.99))];
    const delay = (i * 0.032).toFixed(3);
    barMarkup += `<rect x="${x}" y="66" width="${sqW.toFixed(1)}" height="12" rx="3" fill="${theme.squares[0]}"/>`;
    barMarkup += `<rect class="ft-sq" style="animation-delay:${delay}s;" x="${x}" y="66" width="${sqW.toFixed(1)}" height="12" rx="3" fill="${shade}"/>`;
  }

  const css = `
.ft-sq{transform-box:fill-box;transform-origin:center;animation:ftFill ${CYCLE_SEC}s ease-out infinite;}
@keyframes ftFill{
  0%{opacity:0;transform:scale(.4);}
  4%{opacity:1;transform:scale(1);}
  85%{opacity:1;transform:scale(1);}
  92%{opacity:0;transform:scale(.4);}
  100%{opacity:0;transform:scale(.4);}
}
.ft-done{animation:ftDone ${CYCLE_SEC}s ease-out infinite;}
@keyframes ftDone{
  0%,16%{opacity:0;transform:translateX(-6px);}
  22%{opacity:1;transform:translateX(0);}
  84%{opacity:1;transform:translateX(0);}
  91%{opacity:0;transform:translateX(4px);}
  100%{opacity:0;transform:translateX(-6px);}
}
`;

  const body = `
${cardFrame(W, H, theme)}
<text class="card-text" x="42" y="44" font-size="16" font-weight="700" fill="${theme.accent}">$</text>
<text class="card-text" x="62" y="44" font-size="16" font-weight="400" fill="${theme.text}">git push origin main</text>
<text class="card-text ft-done" x="1238" y="44" text-anchor="end" font-size="15" font-weight="700" fill="${theme.accent}">Everything up-to-date</text>
${barMarkup}`;

  return wrapSvg({
    width: W,
    height: H,
    title: "Footer: git push origin main — Everything up-to-date",
    css,
    fontCss,
    body,
  });
}

function pictureTag(name, alt, width) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img alt="${escapeXml(alt)}" src="profile/cards/${name}-dark.svg" width="${width}"></picture>`;
}

export function buildReadme(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((proj, j) => {
      const idx = i + j;
      return `<a href="${escapeXml(proj.url)}">${pictureTag(`project-${idx}`, `${proj.name}: ${proj.description}`, "49%")}</a>`;
    });
    projectRows.push(`<p align="center">\n  ${pair.join("&nbsp;&nbsp;\n  ")}\n</p>`);
  }

  const linkRow = links
    .map((link, idx) => `<a href="${escapeXml(link.url)}">${pictureTag(`link-${idx}`, `${link.label}: ${link.sublabel || link.url}`, "23%")}</a>`)
    .join("&nbsp;&nbsp;\n  ");

  return `<p align="center">
  ${pictureTag("header", `${config.displayName} — ${config.role}`, "100%")}
</p>

<p align="center">
  ${pictureTag("about", `About ${config.displayName} as git log`, "100%")}
</p>

<p align="center">
  ${pictureTag("stack", `Tech stack for ${config.displayName}`, "100%")}
</p>

<p align="center">
  ${pictureTag("stats", `GitHub stats for ${config.username}`, "49%")}&nbsp;&nbsp;
  ${pictureTag("languages", `Top languages for ${config.username}`, "49%")}
</p>

<p align="center">
  ${pictureTag("streak", `Contribution streak for ${config.username}`, "100%")}
</p>

<p align="center">
  ${pictureTag("projects-header", `Pinned projects for ${config.username}`, "100%")}
</p>

${projectRows.join("\n\n")}

<p align="center">
  ${linkRow}
</p>

<p align="center">
  ${pictureTag("footer", "git push origin main — Everything up-to-date", "100%")}
</p>
`;
}

async function loadProfileData(username) {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed?.stats && parsed?.calendar) {
      return parsed;
    }
  } catch {
    // Missing or unreadable profile/data/github.json falls back to sample data.
  }
  return buildSampleData(username);
}

async function main() {
  await loadFonts();
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const data = await loadProfileData(config.username);
  const avatarPath = path.join(ROOT, config.avatar || "profile/avatar.jpg");
  const avatarGrid = await sampleAvatarGrid(avatarPath);

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const badgeChars = data.isSample ? "Sample data" : "";

  const cards = [
    {
      name: "header",
      regular: `${config.location}`,
      bold: `${config.role}`,
      render: (t, m, f) => renderHeaderCard(config, t, m, avatarGrid, f),
    },
    {
      name: "about",
      regular: `git log --graph${config.about.map((a) => `${shortHash(`${a.message}|${a.date}`)}${a.message}${a.date}`).join("")}`,
      bold: `about(HEAD -> main)`,
      render: (t, m, f) => renderAboutCard(config, t, m, f),
    },
    {
      name: "stack",
      regular: `ls ~/stack | wc -l  ${config.stack.length}${config.stack.map((s) => s.name).join("")}`,
      bold: "stack",
      render: (t, m, f) => renderStackCard(config, t, m, f),
    },
    {
      name: "stats",
      regular: `gh api graphql commits PRs issues stars repos @${config.username} / ${formatNumber(data.stats.followers)} followers${badgeChars}`,
      bold: `stats${Object.values(data.stats).map(formatNumber).join("")}`,
      render: (t, m, f) => renderStatsCard(config, data, t, m, f),
    },
    {
      name: "languages",
      regular: `10x10 · 1% each No public code yet ${data.languages.map((l) => `${l.pct}%`).join("")}${badgeChars}`,
      bold: `languages${data.languages.map((l) => l.name).join("")}`,
      render: (t, m, f) => renderLanguagesCard(config, data, t, m, f),
    },
    {
      name: "streak",
      regular: `52 weeks JanFebMarAprMayJunJulAugSepOctNovDec Less More Longest streak past 52 weeks No active streak - , 0123456789${badgeChars}`,
      bold: `streak TOTAL CONTRIBUTIONS CURRENT STREAK LONGEST STREAK days day ${formatNumber(data.calendar.total)}${data.calendar.streaks.current.length}${data.calendar.streaks.longest.length}`,
      render: (t, m, f) => renderStreakCard(config, data, t, m, f),
    },
    {
      name: "projects-header",
      regular: `ls ~/repos · ${(config.projects || []).length} pinned`,
      bold: "projects",
      render: (t, m, f) => renderProjectsHeaderCard(config, t, m, f),
    },
    ...(config.projects || []).slice(0, 4).map((project, idx) => ({
      name: `project-${idx}`,
      regular: `${project.description} ${project.language} ${(project.tags || []).join(" ")}...`,
      bold: `${project.name}`,
      render: (t, m, f) => renderProjectCard(project, idx, t, m, f),
    })),
    ...(config.links || []).slice(0, 4).map((link, idx) => ({
      name: `link-${idx}`,
      regular: `${link.sublabel || ""}...`,
      bold: `${link.label}`,
      render: (t, m, f) => renderLinkCard(link, idx, t, m, f),
    })),
    {
      name: "footer",
      regular: "git push origin main",
      bold: "$ Everything up-to-date",
      render: (t, m, f) => renderFooterCard(config, t, m, f),
    },
  ];

  let written = 0;
  for (const card of cards) {
    const fontCss = await embedSubsetFontCss(card.regular, card.bold);
    for (const mode of ["light", "dark"]) {
      const theme = config.theme[mode];
      const svg = card.render(theme, mode, fontCss);
      const outPath = path.join(CARDS_DIR, `${card.name}-${mode}.svg`);
      await fs.writeFile(outPath, svg, "utf8");
      written += 1;
    }
  }

  const readme = buildReadme(config);
  await fs.writeFile(README_PATH, readme, "utf8");

  console.log(
    `Rendered ${written} SVG cards (${data.isSample ? "sample data" : "real GitHub data"}) and updated README.md.`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
