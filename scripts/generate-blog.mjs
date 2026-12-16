/*
 * Prophetic Blog generator — zero-dependency static blog built from /content/blog.
 *
 *   content/blog/<slug>.md    Markdown + YAML-ish front matter
 *   content/blog/<slug>.html  HTML fragment (body only) with front matter in a leading <!-- ... --> comment
 *   Files starting with "_" and posts with `draft: true` are ignored.
 *
 * Output (inside dist/):
 *   blog/index.html, blog/page/N/, blog/<slug>/index.html, blog/tag/<tag>/, blog/feed.xml, blog/manifest.json
 *
 * Runs after `vite build` (see package.json). generate-seo.mjs reads blog/manifest.json for the sitemap.
 */
import fs from "node:fs";
import path from "node:path";
import { TRACKING_HEAD, ADSENSE_HEAD } from "./head-tags.mjs";
import { fitDesc, fitTitle } from "./seo-fit.mjs";
import { chrome, themeCss, THEME_SCRIPT, FONT_LINKS } from "./site-chrome.mjs";
import { ADS_CSS, insertAds, adMultiplex, adRail, hasRail } from "./ads.mjs";

const SITE = "https://prophetic.pw";
const SITE_NAME = "Prophetic Astrology";
// Titles are capped at 60 characters because search results truncate past that.
// The " | Prophetic" brand suffix costs 12 characters, so it is only appended when
// the result still fits — otherwise the bare seoTitle is used instead.
const pageTitle = (seoTitle) => {
  const raw = String(seoTitle || "").trim().replace(/\s*(?:\||—|–|-)\s*Prophetic$/i, "");
  const lead = (raw.length <= 46 ? raw : raw.slice(0, 46).replace(/\s+\S*$/, "")).replace(/\s+(?:which|vs\.?|and|or|to|the|a|an|of|for|with|in|on|at|by|from|is|are|be|&|that|this|you|your|how|what|when)$/i, "").trim().replace(/[,;:\s]+$/, "");
  const branded = lead + " | " + SITE_NAME;
  return branded.length >= 30 && branded.length <= 60 ? branded : fitTitle(lead + " Astrology Guide | " + SITE_NAME);
};
const BLOG_TITLE = "Prophetic Astrology Blog";
const BLOG_DESCRIPTION = "Long-form astrology guides covering planetary cycles, moon phases, sky events and birth-chart concepts, edited by Hedi Touati.";
const DEFAULT_AUTHOR = "Hedi Touati";
const AUTHOR_SLUG = "/author/hedi-touati/";
const AUTHOR_TITLE = "Founder & Editor";
const AUTHOR_BIO = "Hedi Touati is the founder and editor of Prophetic Astrology, also known as Prophetic. The publication focuses on accessible astrology explainers, chart concepts and dated sky-event guides. Astrological interpretations are presented as symbolic perspectives, distinct from measurable astronomical observations.";
// E-E-A-T: a named, linkable Person author, not an unnamed editorial team.
const AUTHOR_PERSON = {
  "@type": "Person",
  "@id": SITE + AUTHOR_SLUG + "#person",
  name: DEFAULT_AUTHOR,
  url: SITE + AUTHOR_SLUG,
  jobTitle: AUTHOR_TITLE,
  description: AUTHOR_BIO,
  worksFor: { "@type": "Organization", name: SITE_NAME, alternateName: "Prophetic", url: SITE + "/", logo: { "@type": "ImageObject", url: SITE + "/logo.svg" } },
  knowsAbout: ["Astrology", "Birth charts", "Planetary transits", "Retrograde motion", "Moon phases", "Numerology"],
};
const DEFAULT_IMAGE = SITE + "/og-image.jpg";
const POSTS_PER_PAGE = 12;
const WORDS_PER_MINUTE = 200;

const root = process.cwd();
const contentDir = path.join(root, "content", "blog");
const dist = path.join(root, "dist");
const blogDist = path.join(dist, "blog");

// ------------------------------------------------------------------ helpers
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const slugify = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "section";
const stripTags = (h) => String(h).replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const wordCount = (h) => stripTags(h).split(/\s+/).filter(Boolean).length;
const fmtDate = (iso) => new Date(iso + (iso.length === 10 ? "T12:00:00Z" : "")).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
const isoDate = (value) => {
  const raw = String(value ?? "").trim();
  if (/^\\d{4}-\\d{2}-\\d{2}$/.test(raw)) return new Date(raw + "T12:00:00Z").toISOString();
  let candidate = raw;
  // Normalize legacy editorial timestamps such as:
  // "Sat 2026-11-14 1:00 PM CET (UTC+01:00)" to a valid ISO timestamp.
  const legacy = raw.match(/^(?:[A-Za-z]{3}\\s+)?(\\d{4}-\\d{2}-\\d{2})\\s+(\\d{1,2}):(\\d{2})\\s*(AM|PM)\\s*(?:[A-Z]{2,5}\\s*)?\\(UTC([+-]\\d{2}:\\d{2})\\)$/i);
  if (legacy) {
    let hour = Number(legacy[2]) % 12;
    if (legacy[4].toUpperCase() === "PM") hour += 12;
    candidate = legacy[1] + "T" + String(hour).padStart(2, "0") + ":" + legacy[3] + ":00" + legacy[5];
  }
  const parsed = new Date(candidate);
  if (Number.isNaN(parsed.getTime())) throw new Error("Invalid article date; expected ISO 8601 or a supported legacy timestamp: " + raw);
  return parsed.toISOString();
};
const writeFile = (rel, content) => { const p = path.join(dist, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, content, "utf8"); };
const uniq = (arr) => Array.from(new Set(arr));

function ensureDescription(value, title, context = "") {
  const raw = String(value || "").replace(/\s+/g, " ").trim();
  if (raw.length >= 70) return fitDesc(raw);
  const topic = String(context || title || "astrology").replace(/[.?!]+$/, "");
  const base = raw || String(title || "Astrology guide");
  const candidate = base + (/[.!?]$/.test(base) ? "" : ".") + " Learn more about " + topic + " with clear explanations, useful context and related resources from Prophetic.";
  return fitDesc(candidate.length >= 70 ? candidate : base + " Explore the key dates, practical context and related astrology guidance in this Prophetic reference.");
}

function fitAlt(value) {
  const plain = String(value || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/\s+/g, " ").trim();
  if (plain.length <= 100) return plain;
  const clipped = plain.slice(0, 100), boundary = clipped.lastIndexOf(" ");
  return (boundary >= 65 ? clipped.slice(0, boundary) : clipped).replace(/[.,;:—-]+$/, "").trim();
}
function imageDimensions(src) {
  try {
    let pathname = String(src || "").replace(/^https:\/\/prophetic\.pw/i, "").split(/[?#]/)[0];
    if (!pathname.startsWith("/")) return null;
    const pub = path.resolve(root, "public"), file = path.resolve(pub, decodeURIComponent(pathname).replace(/^\/+/, ""));
    if (!file.startsWith(pub + path.sep) || !fs.existsSync(file)) return null;
    const b = fs.readFileSync(file);
    if (b.length >= 24 && b.toString("hex",0,8) === "89504e470d0a1a0a") return {width:b.readUInt32BE(16),height:b.readUInt32BE(20)};
    if (b.length >= 30 && b.toString("ascii",0,4) === "RIFF" && b.toString("ascii",8,12) === "WEBP") {
      const kind=b.toString("ascii",12,16);
      if (kind==="VP8X") return {width:1+b.readUIntLE(24,3),height:1+b.readUIntLE(27,3)};
      if (kind==="VP8 " && b.length>=30) return {width:b.readUInt16LE(26)&0x3fff,height:b.readUInt16LE(28)&0x3fff};
      if (kind==="VP8L" && b.length>=25) { const bits=b.readUInt32LE(21); return {width:(bits&0x3fff)+1,height:((bits>>>14)&0x3fff)+1}; }
    }
    if (b.length>=4 && b[0]===0xff && b[1]===0xd8) {
      let o=2;
      while(o+9<b.length) {
        if(b[o]!==0xff){o++;continue;}
        const m=b[o+1];o+=2;
        if(m===0xd8||m===0xd9||(m>=0xd0&&m<=0xd7))continue;
        if(o+2>b.length)break;
        const len=b.readUInt16BE(o);
        if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(m)&&o+7<=b.length)return {height:b.readUInt16BE(o+3),width:b.readUInt16BE(o+5)};
        if(len<2)break;o+=len;
      }
    }
  } catch {}
  return null;
}
function imageSizeAttrs(src, existing) {
  existing=existing||"";
  if(/\bwidth\s*=/.test(existing)&&/\bheight\s*=/.test(existing))return "";
  const d=imageDimensions(src);if(!d||!d.width||!d.height)return "";
  return (/\bwidth\s*=/.test(existing)?"":' width="'+d.width+'"')+(/\bheight\s*=/.test(existing)?"":' height="'+d.height+'"');
}
function faqSchemaFromHtml(html) {
  const entities=[], re=/<details\b[^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;
  let m;
  while((m=re.exec(String(html||"")))!==null) {
    const q=stripTags(m[1]).trim(), a=stripTags(m[2]).trim();
    if(q&&a)entities.push({"@type":"Question",name:q,acceptedAnswer:{"@type":"Answer",text:a}});
  }
  return entities.length?{"@context":"https://schema.org","@type":"FAQPage",mainEntity:entities}:null;
}

function parseValue(raw) {
  const v = raw.trim();
  if (/^\[.*\]$/.test(v)) return v.slice(1, -1).split(",").map((x) => x.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
  if (v === "true") return true;
  if (v === "false") return false;
  return v.replace(/^["']|["']$/g, "");
}

function parseFrontMatter(raw, ext) {
  let fm = "", body = raw;
  if (ext === ".md") {
    const m = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
    if (m) { fm = m[1]; body = raw.slice(m[0].length); }
  } else {
    const m = raw.match(/^\s*<!--\s*\n?([\s\S]*?)\n?\s*-->\s*\n?/);
    if (m) { fm = m[1]; body = raw.slice(m[0].length); }
  }
  const meta = {};
  fm.split("\n").forEach((line) => {
    const mm = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
    if (mm) meta[mm[1]] = parseValue(mm[2]);
  });
  if (typeof meta.tags === "string") meta.tags = meta.tags.split(",").map((t) => t.trim()).filter(Boolean);
  if (!Array.isArray(meta.tags)) meta.tags = [];
  return { meta, body };
}

// ------------------------------------------------------------------ markdown (trusted content: raw HTML passes through)
function inline(text) {
  const codes = [];
  let t = text.replace(/`([^`]+)`/g, (_, c) => { codes.push("<code>" + esc(c) + "</code>"); return "\u0000" + (codes.length - 1) + "\u0000"; });
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (_, alt, src, title) => `<img src="${esc(src)}" alt="${esc(fitAlt(alt))}"${imageSizeAttrs(src)}${title ? ` title="${esc(title)}"` : ""} loading="lazy" decoding="async">`);
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (_, txt, href, title) => `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ""}${/^https?:\/\//.test(href) && !href.startsWith(SITE) ? ' rel="noopener" target="_blank"' : ""}>${txt}</a>`);
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_]+)__/g, "<strong>$1</strong>");
  t = t.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>").replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>");
  t = t.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  t = t.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[Number(i)]);
  return t;
}

function renderMarkdown(src, ctx = { ids: new Map() }) {
  const lines = String(src).replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let i = 0;
  const isBlank = (l) => /^\s*$/.test(l);
  const listRe = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  const headingId = (text) => { let id = slugify(text); const n = ctx.ids.get(id) || 0; ctx.ids.set(id, n + 1); return n ? `${id}-${n + 1}` : id; };
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) { i++; continue; }
    if (/^```/.test(line)) {
      const lang = line.slice(3).trim(); const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code${lang ? ` class="language-${esc(lang)}"` : ""}>${esc(buf.join("\n"))}</code></pre>`);
      continue;
    }
    if (/^:::\s*[\w-]+/.test(line)) {
      const m = line.match(/^:::\s*([\w-]+)\s*(.*)$/); const buf = []; i++;
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) buf.push(lines[i++]);
      i++;
      const map = { tldr: "tldr", "quick-answer": "tldr", summary: "tldr", note: "note", tip: "note", info: "note", callout: "callout", important: "callout", warning: "callout warn", danger: "callout warn", toc: "toc" };
      const cls = map[m[1]] || "callout";
      const title = m[2] ? `<p class="box-title">${inline(m[2])}</p>` : "";
      out.push(`<div class="${cls}">${title}${renderMarkdown(buf.join("\n"), ctx)}</div>`);
      continue;
    }
    if (/^\s*<(\/?[a-zA-Z!])/.test(line)) { // raw HTML block until blank line
      const buf = [];
      while (i < lines.length && !isBlank(lines[i])) buf.push(lines[i++]);
      out.push(buf.join("\n"));
      continue;
    }
    let m;
    if ((m = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/))) {
      const lvl = m[1].length; const text = m[2];
      out.push(`<h${lvl} id="${headingId(text)}">${inline(text)}</h${lvl}>`); i++; continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { out.push("<hr>"); i++; continue; }
    if (/^\s*>/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ""));
      out.push(`<blockquote>${renderMarkdown(buf.join("\n"), ctx)}</blockquote>`); continue;
    }
    if (/\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) {
      const splitRow = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      const header = splitRow(line); const aligns = splitRow(lines[i + 1]).map((a) => (/^:-+:$/.test(a) ? "center" : /-+:$/.test(a) ? "right" : "left"));
      i += 2; const rows = [];
      while (i < lines.length && /\|/.test(lines[i]) && !isBlank(lines[i])) rows.push(splitRow(lines[i++]));
      const th = header.map((c, k) => `<th style="text-align:${aligns[k] || "left"}">${inline(c)}</th>`).join("");
      const tb = rows.map((r) => `<tr>${r.map((c, k) => `<td style="text-align:${aligns[k] || "left"}">${inline(c)}</td>`).join("")}</tr>`).join("");
      out.push(`<div class="tablewrap"><table><thead><tr>${th}</tr></thead><tbody>${tb}</tbody></table></div>`); continue;
    }
    if (listRe.test(line)) {
      const block = [];
      while (i < lines.length && !isBlank(lines[i]) ) block.push(lines[i++]);
      // allow list continuation after single blank line if next non-blank line is an indented item
      while (i + 1 < lines.length && isBlank(lines[i]) && /^\s{2,}\S/.test(lines[i + 1] || "")) { i++; while (i < lines.length && !isBlank(lines[i])) block.push(lines[i++]); }
      out.push(renderList(block, ctx)); continue;
    }
    const buf = [];
    while (i < lines.length && !isBlank(lines[i]) && !/^(#{1,6}\s|```|:::|\s*>|\s*<[a-zA-Z!\/])/.test(lines[i]) && !listRe.test(lines[i])) buf.push(lines[i++]);
    if (buf.length) out.push(`<p>${inline(buf.join("\n").replace(/ {2,}\n/g, "<br>\n"))}</p>`);
    else { out.push(`<p>${inline(lines[i])}</p>`); i++; }
  }
  return out.join("\n");
}

function renderList(block, ctx) {
  const listRe = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  const first = block[0].match(listRe);
  const base = first[1].length; const ordered = /\d/.test(first[2]);
  const items = []; let cur = null;
  for (const l of block) {
    const m = l.match(listRe); const ind = (l.match(/^\s*/) || [""])[0].length;
    if (m && ind <= base) { cur = { text: m[3], sub: [] }; items.push(cur); }
    else if (cur) cur.sub.push(l.slice(Math.min(l.length, base + 2)));
  }
  const tasks = items.length && items.every((it) => /^\[( |x|X)\]\s+/.test(it.text));
  const li = items.map((it) => {
    let text = it.text; let cls = "";
    if (tasks) { cls = /^\[(x|X)\]/.test(text) ? ' class="done"' : ""; text = text.replace(/^\[( |x|X)\]\s+/, ""); }
    const sub = it.sub.length ? renderMarkdown(it.sub.join("\n"), ctx) : "";
    return `<li${cls}>${inline(text)}${sub}</li>`;
  }).join("");
  const tag = ordered ? "ol" : "ul";
  return `<${tag}${tasks ? ' class="checklist"' : ""}>${li}</${tag}>`;
}

function buildToc(html) {
  const items = Array.from(html.matchAll(/<h2 id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)).map((m) => `<li><a href="#${m[1]}">${stripTags(m[2])}</a></li>`);
  return items.length > 1 ? `<div class="toc"><strong>On this page</strong><ol>${items.join("")}</ol></div>` : "";
}

// ------------------------------------------------------------------ load posts
function loadPosts() {
  if (!fs.existsSync(contentDir)) return [];
  const files = fs.readdirSync(contentDir).filter((f) => /\.(md|html)$/i.test(f) && !f.startsWith("_") && !/^readme\.md$/i.test(f));
  const posts = [];
  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    const raw = fs.readFileSync(path.join(contentDir, file), "utf8");
    const { meta, body } = parseFrontMatter(raw, ext);
    if (meta.draft === true) continue;
    if (!meta.title || !meta.date) { console.warn(`[blog] skipping ${file}: title and date are required`); continue; }
    const slug = slugify(meta.slug || path.basename(file, ext));
    let html = body, styles = "", ld = [];
    if (ext === ".md") html = renderMarkdown(body);
    // hoist <style> and JSON-LD blocks into <head>; other <script>s stay in the body
    html = html.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (_, css) => { styles += css + "\n"; return ""; });
    html = html.replace(/<script type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/gi, (_, j) => { ld.push(j.trim()); return ""; });
    if (meta.toc === true) { const toc = buildToc(html); html = html.includes("<!-- toc -->") ? html.replace("<!-- toc -->", toc) : toc + html; }
    html = html.replace(/<img\b([^>]*)>/gi, (_, attrs) => {
      let next=attrs;
      const src=next.match(/\bsrc=(["'])(.*?)\1/i), alt=next.match(/\balt=(["'])(.*?)\1/i);
      if(src) next+=imageSizeAttrs(src[2],next);
      if(alt && fitAlt(alt[2]).length!==alt[2].length) next=next.replace(alt[0],'alt="'+esc(fitAlt(alt[2]))+'"');
      if(!/\bloading\s*=/.test(next)) next+=' loading="lazy" decoding="async"';
      return '<img'+next+'>';
    });
    const words = wordCount(html);
    const image = meta.image ? (meta.image.startsWith("http") ? meta.image : SITE + meta.image) : DEFAULT_IMAGE;
    posts.push({
      slug, file, html, styles, ld, words,
      title: String(meta.title), heading: fitTitle(meta.heading || meta.title), seoTitle: String(meta.seoTitle || meta.title), description: ensureDescription(meta.description, meta.title, meta.category || meta.tags.join(", ")),
      date: String(meta.date), updated: String(meta.updated || meta.date),
      author: String(meta.author || DEFAULT_AUTHOR),
      tags: uniq(meta.tags.map(String)), category: String(meta.category || meta.tags[0] || "Guides"),
      image, imageAlt: fitAlt(meta.imageAlt || meta.title), showImage: meta.showImage !== false && !!meta.image,
      readingTime: Math.max(1, Math.round(wordCount(html.replace(/<table[\s\S]*?<\/table>/gi, " ")) / WORDS_PER_MINUTE)),
      canonical: `${SITE}/blog/${slug}/`, url: `${SITE}/blog/${slug}/`, lang: String(meta.lang || "en"),
      noindex: meta.noindex === true,
    });
  }
  posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title)));
  const seen = new Set();
  for (const p of posts) { if (seen.has(p.slug)) throw new Error(`[blog] duplicate slug: ${p.slug}`); seen.add(p.slug); }
  return posts;
}

// ------------------------------------------------------------------ layout
function page({ title, description, url, body, active, ld = [], extraCss = "", image = DEFAULT_IMAGE, type = "website", noindex = false, published, modified, lang = "en", feed = true }) {
  const org = { "@context": "https://schema.org", "@type": "Organization", "@id": SITE + "/#organization", name: SITE_NAME, alternateName: "Prophetic", url: SITE + "/", logo: { "@type": "ImageObject", url: SITE + "/logo.svg" } };
  const webPage = { "@context": "https://schema.org", "@type": "WebPage", "@id": url + "#webpage", url, name: title, description, isPartOf: { "@id": SITE + "/#website" }, publisher: { "@id": SITE + "/#organization" }, inLanguage: lang === "en" ? "en-US" : lang };
  const schemas = [...ld.filter(Boolean), org, webPage, faqSchemaFromHtml(body)].filter(Boolean);
  const ldTags = schemas.map((j) => `<script type="application/ld+json">${typeof j === "string" ? j : JSON.stringify(j)}</script>`).join("\n");
  const { header, footer } = chrome(active);
  const ogDimensions = imageDimensions(image);
  const ogDimensionTags = ogDimensions
    ? `<meta property="og:image:width" content="${ogDimensions.width}"><meta property="og:image:height" content="${ogDimensions.height}">`
    : "";
  return `<!doctype html>
<html lang="${esc(lang)}" class="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="${noindex ? "noindex,follow" : "index,follow,max-snippet:-1,max-image-preview:large,max-video-preview:-1"}">
<meta name="author" content="${esc(DEFAULT_AUTHOR)}">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="${SITE_NAME}"><meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${esc(image)}">
${ogDimensionTags}
${published ? `<meta property="article:published_time" content="${published}"><meta property="article:modified_time" content="${modified || published}">` : ""}
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${esc(image)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="apple-touch-icon" href="/icon-192.png"><link rel="manifest" href="/manifest.json">
<meta name="theme-color" content="#0a0f1e">
${TRACKING_HEAD}
${noindex ? "" : ADSENSE_HEAD}
${feed ? `<link rel="alternate" type="application/rss+xml" title="${BLOG_TITLE}" href="${SITE}/blog/feed.xml">` : ""}
${FONT_LINKS}
${THEME_SCRIPT}
<style>${themeCss}${extraCss ? "\n/* post styles */\n" + extraCss : ""}</style>
${ldTags}
</head>
<body>
${header}
${body}
${footer}
</body>
</html>`;
}

const card = (p, featured = false) => `<a class="pb-card${featured ? " featured" : ""}" href="/blog/${p.slug}/">
 <span class="eyebrow accent">${esc(p.category)}</span>
 ${featured ? `<h2>${esc(p.title)}</h2>` : `<h3>${esc(p.title)}</h3>`}
 <p>${esc(p.description)}</p>
 <span class="meta"><span>${fmtDate(p.date)}</span><b>${p.readingTime} min read →</b></span>
</a>`;


// ------------------------------------------------------------------ related posts
// 3–5 related guides per post, rendered as plain <a href> cards in the static HTML.
// Ranked by shared tags (ignoring generic tags), same category, then title-word overlap.
// Candidates are restricted to the same niche group so astrology posts never link to
// the off-niche AI/dev Fiverr posts (and vice versa).
const GENERIC_TAGS = new Set(["2026", "fiverr", "reviews", "review", "guide", "guides", "beginners", "comparison", "services", "online"].map((t) => t.toLowerCase()));
const OFF_NICHE_CATEGORY = "Fiverr Reviews";
const isOffNiche = (p) => p.category === OFF_NICHE_CATEGORY && !p.tags.some((t) => /psychic|tarot|astrolog|twin flame|numerolog|reiki|dream/i.test(t));
const STOP = new Set("the a an of in and to for your you how what is are with vs on by from best 2026 2027 guide".split(" "));
const titleWords = (t) => new Set(String(t).toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
function relatedPosts(p, all, min = 3, max = 5) {
  const pt = new Set(p.tags.map((t) => t.toLowerCase()).filter((t) => !GENERIC_TAGS.has(t)));
  const pw = titleWords(p.title);
  const off = isOffNiche(p);
  const scored = all.filter((o) => o !== p && !o.noindex && isOffNiche(o) === off).map((o) => {
    const shared = o.tags.filter((t) => pt.has(t.toLowerCase())).length;
    let words = 0; titleWords(o.title).forEach((w) => { if (pw.has(w)) words++; });
    return { o, score: shared * 3 + (o.category === p.category ? 2 : 0) + words };
  }).sort((x, y) => y.score - x.score || (x.o.date < y.o.date ? 1 : -1));
  const strong = scored.filter((x) => x.score >= 3).slice(0, max);
  const picked = strong.length >= min ? strong : scored.slice(0, min);
  return picked.map((x) => x.o);
}

// ------------------------------------------------------------------ renderers
function renderPost(p, all) {
  const idx = all.indexOf(p); const prev = all[idx + 1]; const next = all[idx - 1];
  const related = relatedPosts(p, all);
  const schema = {
    "@context": "https://schema.org", "@type": "BlogPosting",
    headline: p.title, description: p.description, image: [p.image],
    datePublished: isoDate(p.date), dateModified: isoDate(p.updated),
    author: AUTHOR_PERSON,
    publisher: { "@id": SITE + "/#organization" },
    mainEntityOfPage: { "@type": "WebPage", "@id": p.url }, url: p.url,
    articleSection: p.category, keywords: p.tags.join(", "), wordCount: p.words, inLanguage: p.lang === "en" ? "en-US" : p.lang,
    isPartOf: { "@type": "Blog", "@id": SITE + "/blog/#blog", name: BLOG_TITLE },
  };
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
    { "@type": "ListItem", position: 2, name: "Blog", item: SITE + "/blog/" },
    { "@type": "ListItem", position: 3, name: p.title, item: p.url } ] };
  const share = encodeURIComponent(p.url), shareT = encodeURIComponent(p.title);
  // noindex articles load no AdSense script, so they must not carry ad units either.
  const rail = hasRail() && !p.noindex ? adRail() : "";
  // Noindex articles may carry legacy tags that have no public archive. Keep those
  // labels visible but unlinked; only link tags backed by a public archive.
  const publicTags = new Set(all.flatMap((post) => post.tags));
  const body = `<main class="pb-container">${rail ? '<div class="pb-layout">' : ""}<article class="pb-post">
 <nav class="pb-crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/blog/">Blog</a> › <span>${esc(p.category)}</span></nav>
 <header class="pb-post-head">
  <div>${p.tags.map((t) => publicTags.has(t) ? `<a class="kicker" href="/blog/tag/${slugify(t)}/" style="margin:0 6px 6px 0">${esc(t)}</a>` : `<span class="kicker" style="margin:0 6px 6px 0">${esc(t)}</span>`).join("")}</div>
  <h1>${esc(p.heading)}</h1>
  <p class="pb-lede">${esc(p.description)}</p>
  <div class="pb-meta"><span><span class="av">${esc(p.author.slice(0, 1))}</span><a rel="author" href="${AUTHOR_SLUG}">${esc(p.author)}</a></span><span>Published <time datetime="${isoDate(p.date)}">${fmtDate(p.date)}</time></span>${p.updated !== p.date ? `<span>Updated <time datetime="${isoDate(p.updated)}">${fmtDate(p.updated)}</time></span>` : ""}<span>${p.readingTime} min read</span><span>${p.words.toLocaleString("en-US")} words</span></div>
  ${p.showImage ? `<figure class="pb-hero-img"><img src="${esc(p.image)}" alt="${esc(p.imageAlt)}"${imageSizeAttrs(p.image)} loading="eager" fetchpriority="high"></figure>` : ""}
 </header>
 <div class="pb-body">
${p.noindex ? p.html : insertAds(p.html, p.words)}
 </div>
 <aside class="prophetic-support" aria-label="Support Prophetic" style="margin:28px 0;padding:24px;border:1px solid rgba(168,85,247,.28);border-radius:16px;background:linear-gradient(135deg,rgba(108,92,231,.10),rgba(168,85,247,.07));text-align:center">
  <p style="margin:0 0 8px;font-weight:700;font-size:18px">🌙 Support Prophetic</p>
  <p style="margin:0 auto 18px;max-width:560px;color:var(--muted,#9ca3af);font-size:14px;line-height:1.65">Enjoying our astrology and sky guides? Your optional contribution helps us maintain free resources for everyone.</p>
  <a href="https://donatr.ee/prophetic/" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 28px;background:linear-gradient(135deg,#6C5CE7,#A855F7);color:#fff;font-family:system-ui,sans-serif;font-size:14px;font-weight:700;border-radius:10px;text-decoration:none;box-shadow:0 0 20px rgba(108,92,231,0.25)">Donate to Support Prophetic</a>
 </aside>
 <div class="pb-share"><span>Share:</span><a href="https://twitter.com/intent/tweet?url=${share}&text=${shareT}" rel="noopener" target="_blank">X / Twitter</a><a href="https://www.facebook.com/sharer/sharer.php?u=${share}" rel="noopener" target="_blank">Facebook</a><a href="https://www.linkedin.com/sharing/share-offsite/?url=${share}" rel="noopener" target="_blank">LinkedIn</a><a href="https://www.reddit.com/submit?url=${share}&title=${shareT}" rel="noopener" target="_blank">Reddit</a><a href="mailto:?subject=${shareT}&body=${share}">Email</a></div>
 <aside class="pb-author"><div class="av">${esc(p.author.slice(0, 1))}</div><div><strong><a rel="author" href="${AUTHOR_SLUG}">${esc(p.author)}</a></strong><span class="pb-author-role">${esc(AUTHOR_TITLE)}</span><p>${esc(AUTHOR_BIO)} Dates, prices and other factual details should be checked against the references linked in each guide. Found an error? <a href="/contact/">Tell us</a> and we will correct it in place, with the correction noted. Last review: ${fmtDate(p.updated)}.</p></div></aside>
 ${prev || next ? `<nav class="pb-prevnext" aria-label="More posts">${prev ? `<a href="/blog/${prev.slug}/"><span>← Older</span>${esc(prev.title)}</a>` : "<span></span>"}${next ? `<a class="next" href="/blog/${next.slug}/"><span>Newer →</span>${esc(next.title)}</a>` : ""}</nav>` : ""}
 ${p.noindex ? "" : adMultiplex()}
 ${related.length ? `<section class="pb-related"><h2>Related guides</h2><div class="pb-grid">${related.map((r) => card(r)).join("")}</div></section>` : ""}
 <a class="pb-back" href="/blog/">← All posts</a>
</article>${rail ? rail + "</div>" : ""}</main>`;
  return page({ title: pageTitle(p.seoTitle), description: p.description, url: p.canonical, body, active: "blog", ld: [schema, crumbs, ...p.ld], extraCss: ADS_CSS + "\n" + p.styles, image: p.image, type: "article", noindex: p.noindex, published: isoDate(p.date), modified: isoDate(p.updated), lang: p.lang });
}

function renderList_(posts, { title, heading, description, url, base, pageNo, pages, tag, allTags, noindex: tagNoindex = false, allPosts = null }) {
  const pager = pages > 1 ? `<nav class="pb-pager" aria-label="Pagination">${Array.from({ length: pages }, (_, k) => k + 1).map((n) => n === pageNo ? `<span class="current">${n}</span>` : `<a href="${n === 1 ? base : `${base}page/${n}/`}">${n}</a>`).join("")}</nav>` : "";
  const tagCounts = (allPosts || posts).reduce((counts, p) => { p.tags.forEach((t) => { counts[t] = (counts[t] || 0) + 1; }); return counts; }, {});
  const navTags = allTags.filter((t) => (tagCounts[t] || 0) >= 3).slice(0, 12);
  const tagBar = `<div class="pb-tags"><a class="pill${!tag ? " active" : ""}" href="/blog/">All posts</a>${navTags.map((t) => `<a class="pill${tag === t ? " active" : ""}" href="/blog/tag/${slugify(t)}/">${esc(t)}</a>`).join("")}</div>`;
  const grid = posts.length ? `<div class="pb-grid">${posts.map((p, k) => card(p, pageNo === 1 && k === 0 && !tag)).join("")}</div>` : `<p class="pb-empty">No posts yet.</p>`;
  const indexIntro = !tag && pageNo === 1 ? `<section class="pb-intro"><p>Browse ${allPosts ? allPosts.length : posts.length} guides on planetary cycles, moon phases, eclipses, meteor showers, birth-chart concepts and reflective practices. Each topic is approached on its own terms: astronomical observations are measurable and should be checked against their references, while astrological meanings are symbolic interpretations rather than scientific predictions.</p><p>For dated events, pay attention to the source and time zone shown in the guide; the same event can fall on different local calendar dates. For birth charts, the recorded birth time and birthplace affect the Ascendant and house calculations. For personal reflection, use the exercises as prompts rather than guarantees about outcomes.</p><p>Start with <a href="/topics/">the topic guide</a>, or use the links below to explore recent articles.</p></section>` : "";
  const body = `<section class="pb-hero"><div class="pb-container"><span class="eyebrow accent">${tag ? "Topic" : "The Prophetic Blog"}</span><h1>${heading}</h1><p>${esc(description)}</p>${tagBar}</div></section>
<main class="pb-container">${indexIntro}${grid}${pager}${allPosts ? `<section class="pb-related pb-allposts"><h2>All ${allPosts.length} guides</h2><ul>${allPosts.map((p) => `<li><a href="/blog/${p.slug}/">${esc(p.title)}</a></li>`).join("")}</ul></section>` : ""}</main>`;
  const ld = [{ "@context": "https://schema.org", "@type": tag ? "CollectionPage" : "Blog", "@id": tag ? url : SITE + "/blog/#blog", name: title, description, url,
    mainEntity: { "@type": "ItemList", itemListElement: posts.map((p, index) => ({ "@type": "ListItem", position: index + 1, name: p.title, url: p.url })) } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [ { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" }, { "@type": "ListItem", position: 2, name: "Blog", item: SITE + "/blog/" }, ...(tag ? [{ "@type": "ListItem", position: 3, name: tag, item: url }] : []) ] }];
  return page({ title, description, url, body, active: "blog", ld, noindex: pageNo > 1 || tagNoindex });
}

function renderFeed(posts) {
  const items = posts.filter((p) => !p.noindex).slice(0, 20).map((p) => `  <item>
   <title>${esc(p.title)}</title>
   <link>${p.url}</link>
   <guid isPermaLink="true">${p.url}</guid>
   <pubDate>${new Date(isoDate(p.date)).toUTCString()}</pubDate>
   <description>${esc(p.description)}</description>
   ${p.tags.map((t) => `<category>${esc(t)}</category>`).join("")}
  </item>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
 <channel>
  <title>${esc(BLOG_TITLE)}</title>
  <link>${SITE}/blog/</link>
  <description>${esc(BLOG_DESCRIPTION)}</description>
  <language>en-us</language>
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
  <atom:link href="${SITE}/blog/feed.xml" rel="self" type="application/rss+xml"/>
${items}
 </channel>
</rss>
`;
}

// ------------------------------------------------------------------ main
const posts = loadPosts().sort((a, b) => b.date.localeCompare(a.date));
// Keep legacy AI/dev marketplace reviews accessible to existing readers, but do not
// expose them as indexable blog content. The same classifier is used by relatedPosts()
// so off-niche reviews never enter the astrology discovery graph.
for (const p of posts) {
  if (isOffNiche(p)) p.noindex = true;
}
for (const p of posts) {
  p.heading = fitTitle(stripTags(p.heading || p.title));
  p.seoTitle = pageTitle(p.seoTitle || p.title);
  p.description = ensureDescription(p.description || p.excerpt, p.title, p.category || p.tags?.join(", "));
  p.imageAlt = fitAlt(p.imageAlt || p.title);
}
const publicPosts = posts.filter((p) => !p.noindex);
const allTags = uniq(publicPosts.flatMap((p) => p.tags)).sort((a, b) => a.localeCompare(b));
fs.mkdirSync(blogDist, { recursive: true });

// Render individual pages, but never promote noindex pages into related links,
// archives, pagination, tag hubs, feeds or the public article manifest.
posts.forEach((p) => writeFile(`blog/${p.slug}/index.html`, renderPost(p, publicPosts)));

const pages = Math.max(1, Math.ceil(publicPosts.length / POSTS_PER_PAGE));
for (let n = 1; n <= pages; n++) {
  const slice = publicPosts.slice((n - 1) * POSTS_PER_PAGE, n * POSTS_PER_PAGE);
  const rel = n === 1 ? "blog/index.html" : `blog/page/${n}/index.html`;
  const url = n === 1 ? `${SITE}/blog/` : `${SITE}/blog/page/${n}/`;
  writeFile(rel, renderList_(slice, { title: n === 1 ? `${BLOG_TITLE} — Astrology, Chart & Sky Guides` : `${BLOG_TITLE} — Astrology Guides, Page ${n}`, heading: `Astrology, chart<br><em>and sky-event guides.</em>`, description: BLOG_DESCRIPTION, url, base: "/blog/", pageNo: n, pages, tag: null, allTags, allPosts: n === 1 ? publicPosts : null }));
}
// Thin-content guard: a tag archive with only one or two public posts is a doorway page,
// not a useful hub. Thin tags remain reachable (and followed) but are kept out of the index.
const MIN_TAG_POSTS = 3;
const MIN_TAG_WORDS = 300;
const tagDescription = (t) => { const n = publicPosts.filter((p) => p.tags.includes(t)).length; return `Explore ${n} Prophetic astrology ${n === 1 ? "guide" : "guides"} about ${t}, with clear explanations, useful context and related dates checked by the editorial team.`; };
// Measure the visible text on the actual tag archive cards, not only the short
// meta description. The previous implementation measured ~20 words for every
// tag, making MIN_TAG_WORDS=300 impossible to reach and noindexing every tag hub.
const tagUniqueWords = (t) => {
  const taggedPosts = publicPosts.filter((p) => p.tags.includes(t));
  return wordCount([
    t,
    tagDescription(t),
    ...taggedPosts.flatMap((p) => [p.title, p.description]),
  ].join(" "));
};
const isThinTag = (t) => publicPosts.filter((p) => p.tags.includes(t)).length < MIN_TAG_POSTS || tagUniqueWords(t) < MIN_TAG_WORDS;
allTags.forEach((t) => {
  const slice = publicPosts.filter((p) => p.tags.includes(t));
  writeFile(`blog/tag/${slugify(t)}/index.html`, renderList_(slice, { title: fitTitle(`${t} Astrology Guides & Articles | Prophetic`), heading: `${esc(t)}`, description: tagDescription(t), url: `${SITE}/blog/tag/${slugify(t)}/`, base: `/blog/tag/${slugify(t)}/`, pageNo: 1, pages: 1, tag: t, allTags, noindex: isThinTag(t) }));
});
writeFile("blog/feed.xml", renderFeed(publicPosts));
fs.writeFileSync(path.join(dist, "blog", "manifest.json"), JSON.stringify({
  generatedAt: new Date().toISOString(),
  index: `${SITE}/blog/`,
  tags: allTags.map((t) => ({ name: t, url: `${SITE}/blog/tag/${slugify(t)}/`, count: publicPosts.filter((p) => p.tags.includes(t)).length, thin: isThinTag(t), uniqueWords: tagUniqueWords(t) })),
  pages: Array.from({ length: pages }, (_, k) => k === 0 ? `${SITE}/blog/` : `${SITE}/blog/page/${k + 1}/`),
  posts: publicPosts.map((p) => ({ slug: p.slug, url: p.url, title: p.title, description: p.description, date: p.date, updated: p.updated, tags: p.tags, category: p.category, readingTime: p.readingTime, image: p.image, file: p.file, canonical: p.canonical, words: p.words })),
}, null, 2));

// Indexability regression checks: pagination must remain crawlable but noindex,
// thin tag archives must be noindex, and public articles must remain indexable.
// Never use robots.txt to hide these URLs: Google must be able to crawl the meta robots tag.
const assertPageDirective = (relative, shouldNoindex, expectedCanonical) => {
  const file = path.join(dist, relative, "index.html");
  if (!fs.existsSync(file)) throw new Error(`Missing generated SEO page: ${relative}`);
  const html = fs.readFileSync(file, "utf8");
  const canonical = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];
  const robots = html.match(/<meta\s+name=["']robots["']\s+content=["']([^"']+)["']/i)?.[1] || "";
  if (canonical !== expectedCanonical) throw new Error(`Canonical mismatch on ${relative}: ${canonical || "missing"}`);
  if (shouldNoindex !== /noindex/i.test(robots)) throw new Error(`Unexpected robots directive on ${relative}: ${robots || "missing"}`);
};
for (let n = 2; n <= pages; n++) {
  assertPageDirective(`blog/page/${n}`, true, `${SITE}/blog/page/${n}/`);
}
for (const tag of allTags) {
  const thin = isThinTag(tag);
  assertPageDirective(`blog/tag/${slugify(tag)}`, thin, `${SITE}/blog/tag/${slugify(tag)}/`);
}
for (const post of publicPosts) {
  assertPageDirective(`blog/${post.slug}`, false, post.canonical || post.url);
}
console.log(`[blog] indexability verified: ${pages - 1} paginated archive(s) noindex, ${allTags.filter(isThinTag).length} thin tag(s) noindex, ${publicPosts.length} public articles indexable.`);
console.log(`[blog] ${publicPosts.length} public post(s), ${posts.length} total source post(s), ${allTags.length} tag(s), ${pages} index page(s) → dist/blog/`);
