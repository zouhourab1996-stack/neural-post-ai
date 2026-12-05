// Applies the shared site layout (scripts/site-chrome.mjs + scripts/blog/blog.css) to the
// hand-written pages that are copied verbatim from public/ into dist/. Each source page
// marks where the shared pieces go with <!--pb:head-->, <!--pb:header--> and <!--pb:footer-->.
// Only those markers are replaced; titles, meta, canonical, JSON-LD, scripts and body copy
// stay exactly as written in public/.
import fs from "node:fs";
import path from "node:path";
import { chrome, FONT_LINKS, THEME_SCRIPT, themeCss } from "./site-chrome.mjs";

const PAGES = [
  ["profection-year-calculator/index.html", "calculator"],
  ["saturn-return-in-aries-2026/index.html", null],
];

for (const [rel, active] of PAGES) {
  const file = path.join(process.cwd(), "dist", rel);
  let html = fs.readFileSync(file, "utf8");
  const c = chrome(active);
  const parts = {
    "<!--pb:head-->": `${FONT_LINKS}${THEME_SCRIPT}<style>${themeCss}</style>`,
    "<!--pb:header-->": c.header,
    "<!--pb:footer-->": c.footer,
  };
  for (const [marker, value] of Object.entries(parts)) {
    if (html.split(marker).length !== 2) throw new Error(`[static-chrome] ${rel}: expected exactly one ${marker}`);
    html = html.replace(marker, () => value);
  }
  fs.writeFileSync(file, html, "utf8");
  console.log(`[static-chrome] applied site layout → dist/${rel}`);
}
