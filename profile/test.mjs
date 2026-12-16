import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { computeStreaks, normalizePercentages } from "./fetch.mjs";
import { escapeXml, shortHash } from "./render.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CARDS_DIR = path.join(__dirname, "cards");

const EXPECTED_CARDS = [
  "header",
  "about",
  "stack",
  "stats",
  "languages",
  "streak",
  "projects-header",
  "project-0",
  "project-1",
  "project-2",
  "project-3",
  "link-0",
  "link-1",
  "link-2",
  "link-3",
  "footer",
];

function validateXmlWellFormed(svgContent, fileName) {
  // Use macOS/Linux python3 stdlib XML parser for authoritative well-formedness checking.
  execFileSync(
    "python3",
    [
      "-c",
      "import sys, xml.etree.ElementTree as ET; ET.fromstring(sys.stdin.read())",
    ],
    { input: svgContent, encoding: "utf8" }
  );
  assert.ok(svgContent.includes("<svg "), `${fileName} missing <svg>`);
  assert.ok(svgContent.includes("</svg>"), `${fileName} missing </svg>`);
}

test("computeStreaks handles empty, active, and yesterday-ending streaks", () => {
  const empty = computeStreaks([]);
  assert.equal(empty.current.length, 0);
  assert.equal(empty.longest.length, 0);

  const days = [
    { date: "2026-12-10", count: 1 },
    { date: "2026-12-11", count: 3 },
    { date: "2026-12-12", count: 2 },
    { date: "2026-12-13", count: 0 },
    { date: "2026-12-14", count: 4 },
    { date: "2026-12-15", count: 1 },
    { date: "2026-12-16", count: 0 },
  ];
  const res = computeStreaks(days);
  assert.deepEqual(res.longest, { length: 3, start: "2026-12-10", end: "2026-12-12" });
  assert.deepEqual(res.current, { length: 2, start: "2026-12-14", end: "2026-12-15" });
});

test("normalizePercentages sums cleanly to 100", () => {
  const result = normalizePercentages([
    { name: "JS", size: 333, color: "#F7DF1E" },
    { name: "TS", size: 333, color: "#3178C6" },
    { name: "Py", size: 334, color: "#3572A5" },
  ]);
  const total = result.reduce((sum, item) => sum + item.pct, 0);
  assert.equal(total, 100);
});

test("escapeXml and shortHash are deterministic and safe", () => {
  assert.equal(escapeXml(`<a & "b" 'c'>`), "&lt;a &amp; &quot;b&quot; &#39;c&#39;&gt;");
  assert.equal(shortHash("test"), shortHash("test"));
  assert.equal(shortHash("test").length, 7);
});

test("fetch.mjs exits cleanly with code 0 when GITHUB_TOKEN is unset", () => {
  const env = { ...process.env };
  delete env.GITHUB_TOKEN;
  const output = execFileSync(process.execPath, [path.join(__dirname, "fetch.mjs")], {
    env,
    encoding: "utf8",
  });
  assert.match(output, /No GITHUB_TOKEN/i);
});

test("all light and dark SVG cards are valid, self-contained, animated, and accessible", async () => {
  const files = await fs.readdir(CARDS_DIR);
  for (const name of EXPECTED_CARDS) {
    for (const mode of ["light", "dark"]) {
      const fileName = `${name}-${mode}.svg`;
      assert.ok(files.includes(fileName), `Missing generated card ${fileName}`);

      const content = await fs.readFile(path.join(CARDS_DIR, fileName), "utf8");
      validateXmlWellFormed(content, fileName);

      // GitHub rules: no JS, no hover, no external URLs (allow xmlns).
      assert.doesNotMatch(content, /<script/i, `${fileName} must not contain <script>`);
      assert.doesNotMatch(content, /\son[a-z]+\s*=/i, `${fileName} must not contain inline event handlers`);
      assert.doesNotMatch(content, /:hover/i, `${fileName} must not contain :hover`);

      const strippedXmlns = content.replaceAll("http://www.w3.org/2000/svg", "");
      assert.doesNotMatch(strippedXmlns, /https?:\/\//i, `${fileName} must not reference external URLs`);

      // Embedded subset JetBrains Mono font + reduced motion + 10-14s animation loop.
      assert.match(content, /data:font\/woff2;base64,/, `${fileName} must embed subsetted woff2 font`);
      assert.match(content, /prefers-reduced-motion:\s*reduce/, `${fileName} must respect prefers-reduced-motion`);
      assert.match(content, /12s\s+.*infinite/, `${fileName} must loop in 10-14s`);
    }
  }
});

test("README.md uses responsive picture tags, alt text, exact widths, and clickable links", async () => {
  const readme = await fs.readFile(path.join(ROOT, "README.md"), "utf8");
  assert.match(readme, /prefers-color-scheme:\s*dark/);
  assert.match(readme, /prefers-color-scheme:\s*light/);
  assert.match(readme, /width="100%"/);
  assert.match(readme, /width="49%"/);
  assert.match(readme, /width="23%"/);

  const imgs = [...readme.matchAll(/<img\b[^>]*>/g)];
  assert.equal(imgs.length, EXPECTED_CARDS.length);
  for (const [imgTag] of imgs) {
    assert.match(imgTag, /alt="[^"]+"/);
  }

  for (let i = 0; i < 4; i += 1) {
    assert.match(readme, new RegExp(`<a href="[^"]+"><picture>.*project-${i}-dark\\.svg`));
    assert.match(readme, new RegExp(`<a href="[^"]+"><picture>.*link-${i}-dark\\.svg`));
  }
});
