import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { TRACKING_HEAD, ADSENSE_HEAD } from "./head-tags.mjs";
import { fitDesc, fitTitle } from "./seo-fit.mjs";
import { chrome, themeCss, THEME_SCRIPT, FONT_LINKS } from "./site-chrome.mjs";

import { STATIC_FAQ } from "./static-faq.mjs";

const dist = path.resolve("dist");
const SITE = "https://prophetic.pw";

const staticPages = [
  ["/", "Prophetic Astrology — Astrology Guides & Free Profection Calculator", "Explore astrology guides, moon phases, eclipses and birth-chart tools. Use our free annual profection calculator to find your house, zodiac sign and Time Lord."],
  ["/about/", "About Prophetic — Our Editorial Approach", "Who publishes Prophetic, how we distinguish astronomy from astrological interpretation, how we handle sources and corrections, and our editorial standards."],
  ["/contact/", "Contact the Prophetic Editorial Team", "Contact the Prophetic editorial team with corrections, sourcing questions, feedback, or a carefully researched pitch."],
  ["/support-us/", "Support Prophetic — Help Keep Our Guides Free", "Support Prophetic with an optional contribution to help maintain free astrology and sky-event guides."],
  ["/privacy/", "Prophetic Privacy Policy & Data Practices", "Read Prophetic's privacy policy, including the limited data collected by the site, analytics, advertising, and your available choices."],
  ["/terms/", "Prophetic Website Terms of Service", "Read the terms that apply when you use Prophetic's astrology guides, calculators, and other published content."],
  ["/disclaimer/", "Prophetic Disclaimer", "Read Prophetic's disclaimer about astrology, general information, AI-assisted publishing, editorial independence, and professional advice boundaries."],
  ["/editorial/", "Prophetic Editorial Policy & Standards", "Learn how Prophetic distinguishes observable astronomy from astrological interpretation, identifies sources, handles corrections, and protects editorial independence."],
  ["/ai-policy/", "Prophetic AI Content Policy & Human Review", "Learn where automation may assist site operations and why sources, factual claims, dates and safety must be checked before publication."],
  ["/sitemap/", "Prophetic HTML Sitemap & Article Index", "Browse Prophetic's public pages, astrology guides, dated event explainers, calculators, and the latest published articles."],
  ["/topics/", "Astrology Topics: Retrogrades, Moons & Charts | Prophetic", "Every Prophetic astrology guide grouped by topic: retrogrades, zodiac seasons, moon phases and sky events, birth charts, numerology and tarot, and reading costs."],
  ["/profection-year-calculator/", "Profection Year Calculator: Find Your Time Lord", "Calculate your annual profection year by age and rising sign. Find the activated whole-sign house, profected zodiac sign and traditional year lord."],
  ["/author/hedi-touati/", "Meet Hedi Touati, Prophetic Founder & Editor", "Meet Hedi Touati, founder and editor of Prophetic, an independent publication about astrology, birth-chart concepts and sky events."]
];

const reviewPages = []; // Retired review pages are not generated.

// Off-topic / thin pages: kept live for readers and existing links, but kept OUT of
// Google's index and OUT of the sitemap so prophetic.pw reads as one topical site
// (astrology). `follow` keeps internal link equity flowing to the astrology cluster.
// Legacy off-topic routes are not generated.
const NOINDEX = [];
const isNoindex = (route) => NOINDEX.includes(route) || route.startsWith("/review/");

function esc(v) {
  return String(v || "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
}

// Static pages are pure static HTML — no SPA bundle. (Until 2026-11-14 they loaded the
// old Vite/React app, whose createRoot() replaced this astrology content with the
// retired "The Signal" software-comparison site and rendered "Page Not Found" on
// /author/, /editorial/, /ai-policy/ and /sitemap/.)
function html(url,title,description,body,json,robots,active) {
  title = fitTitle(title);
  var d = fitDesc(description || title);
  var jsonList = Array.isArray(json) ? json.slice() : (json ? [json] : []);
  var orgSchema = {"@context":"https://schema.org","@type":"Organization","@id":SITE + "/#organization","name":"Prophetic Astrology","alternateName":"Prophetic","url":SITE + "/","logo":{"@type":"ImageObject","url":SITE + "/logo.svg"},"contactPoint":{"@type":"ContactPoint","contactType":"editorial","email":"anistouati74@gmail.com","url":SITE + "/contact/"}};
  if (!jsonList.some(function(j){ return j && j["@type"] === "Organization"; })) jsonList.push(orgSchema);
  if (!jsonList.some(function(j){ return j && j["@type"] === "WebSite" && j["@id"] === SITE + "/#website"; })) jsonList.push({"@context":"https://schema.org","@type":"WebSite","@id":SITE + "/#website","name":"Prophetic Astrology","alternateName":"Prophetic","url":SITE + "/","publisher":{"@id":SITE + "/#organization"},"inLanguage":"en-US"});
  jsonList.push({"@context":"https://schema.org","@type":"WebPage","@id":url + "#webpage","url":url,"name":title,"description":d,"isPartOf":{"@id":SITE + "/#website"},"publisher":{"@id":SITE + "/#organization"},"inLanguage":"en-US"});
  var faqRows = STATIC_FAQ[new URL(url).pathname] || [];
  if (faqRows.length) jsonList.push({"@context":"https://schema.org","@type":"FAQPage","mainEntity":faqRows.map(function(row){ return {"@type":"Question","name":row[0],"acceptedAnswer":{"@type":"Answer","text":row[1]}}; })});
  var schemaTag = jsonList.map(function(j){ return '<script type="application/ld+json">' + JSON.stringify(j) + "</script>"; }).join("");
  var c = chrome(active);
  var faqHtml = faqRows.length ? '<section class="pb-faq"><h2>Frequently asked questions</h2>' + faqRows.map(function(row){ return '<details><summary>' + esc(row[0]) + '</summary><p>' + esc(row[1]) + '</p></details>'; }).join('') + '</section>' : '';
  return '<!doctype html><html lang="en" class="dark"><head>' +
    '<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">' +
    '<title>' + esc(title) + '</title>' +
    '<meta name="description" content="' + esc(d) + '">' +
    '<meta name="robots" content="' + (robots || "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1") + '">' +
    '<meta name="author" content="Hedi Touati">' +
    '<meta name="msvalidate.01" content="DF3557B334AD60DC263293F8F0967114">' +
    '<link rel="canonical" href="' + url + '">' +
    '<meta property="og:type" content="website"><meta property="og:url" content="' + url + '">' +
    '<meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(d) + '">' +
    '<meta property="og:image" content="' + SITE + '/og-image.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:site_name" content="Prophetic Astrology">' +
    '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + esc(title) + '">' +
    '<meta name="twitter:description" content="' + esc(d) + '"><meta name="twitter:image" content="' + SITE + '/og-image.jpg">' +
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="apple-touch-icon" href="/icon-192.png"><link rel="manifest" href="/manifest.json">' +
    '<meta name="theme-color" content="#0a0f1e">' +
    TRACKING_HEAD +
    ([SITE + "/topics/", SITE + "/profection-year-calculator/"].includes(url) ? ADSENSE_HEAD : "") +
    '<link rel="alternate" type="application/rss+xml" title="Prophetic Blog" href="' + SITE + '/blog/feed.xml">' +
    (url === SITE + "/" ? '<link rel="preload" as="image" href="/images/home-hero-sky.webp" type="image/webp" fetchpriority="high">' : "") + FONT_LINKS + THEME_SCRIPT +
    '<style>' + themeCss + '</style>' + schemaTag + '</head><body>' + c.header +
    (url === SITE + "/" ? '<main class="astro-home">' + body + (faqHtml ? '<div class="pb-container"><div class="pb-body astro-home-faq">' + faqHtml + '</div></div>' : '') + '</main>' : '<main class="pb-container"><article class="pb-post"><div class="pb-body">' + body + faqHtml + '</div></article></main>') +
    c.footer + '</body></html>';
}

function writeRoute(route, content) {
  var clean = route.replace(/^\//,"").replace(/\/$/,"");
  var dir = clean ? path.join(dist,clean) : dist;
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,"index.html"),content,"utf8");
}

fs.mkdirSync(dist,{recursive:true});
// All public articles are maintained as static source files in content/blog/.
var articles = [];

// Blog pages are generated by scripts/generate-blog.mjs (runs before this script) and
// described in dist/blog/manifest.json. They are real static files, so writeRoute() must not touch them.
var blogManifestPath = path.join(dist, "blog", "manifest.json");
var blog = fs.existsSync(blogManifestPath) ? JSON.parse(fs.readFileSync(blogManifestPath, "utf8")) : { posts: [], tags: [], pages: [] };

// ---- Static page content (pure static HTML; no client-side app) ----
function postsList(withDesc) {
  var latest = blog.posts.filter(function(p){ return !p.noindex && p.category !== 'Fiverr Reviews'; }).sort(function(a,b){ return String(b.date||'').localeCompare(String(a.date||'')); }).slice(0, withDesc ? 7 : 6);
  return '<ul>' + latest.map(function(p){
    var loc = String(p.url||'').replace(SITE,'');
    return '<li><a href="' + loc + '">' + esc(p.title) + '</a>' + (withDesc && p.description ? ' — ' + esc(String(p.description).slice(0,150)) : '') + '</li>';
  }).join('') + '</ul>';
}
var EXPLORE_LIST = '<ul>' + [
  ['/blog/','All astrology articles'], ['/topics/','Guides by topic'], ['/support-us/','Support Prophetic'], ['/about/','About Prophetic'], ['/editorial/','Editorial policy'],
  ['/ai-policy/','AI content policy'], ['/contact/','Contact'], ['/profection-year-calculator/','Annual profection calculator'], ['/sitemap/','HTML sitemap']
].map(function(x){ return '<li><a href="' + x[0] + '">' + x[1] + '</a></li>'; }).join('') + '</ul>';
// ---- Homepage (2026-12-05 astrology layout): hero → about → 12 signs → free sign guide
// form → topic "services" → latest articles. Full-width sections; all links are existing routes.
var ORN = '<div class="orn" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.5l2.2 7.3 7.3 2.2-7.3 2.2L12 22.5l-2.2-9.3L2.5 11l7.3-2.2z"/></svg></div>';
function secTitle(kick, h, p) { return '<div class="astro-title"><span class="kick">' + kick + '</span><h2>' + h + '</h2>' + ORN + (p ? '<p>' + p + '</p>' : '') + '</div>'; }
var livePosts = function(){ return blog.posts.filter(function(p){ return !p.noindex && p.category !== 'Fiverr Reviews'; }); };
function postHref(slug) { return livePosts().some(function(p){ return p.slug === slug; }) ? '/blog/' + slug + '/' : null; }
function firstHref(slugs) { for (var i = 0; i < slugs.length; i++) { var h = postHref(slugs[i]); if (h) return h; } return postHref('zodiac-sign-dates-2026') || '/blog/'; }
// [key, name, glyph, dates (tropical, approximate — the Sun's ingress shifts by a day some years), line, preferred article slugs]
var SIGNS = [
  ["aries","Aries","\u2648","Mar 21 – Apr 19","Fire · cardinal · ruled by Mars",["aries-sun-sign-guide","saturn-return-in-aries-2026"]],
  ["taurus","Taurus","\u2649","Apr 20 – May 20","Earth · fixed · ruled by Venus",["taurus-sun-sign-guide","full-moon-taurus-hunters-moon-october-2026"]],
  ["gemini","Gemini","\u264A","May 21 – Jun 20","Air · mutable · ruled by Mercury",["gemini-sun-sign-guide","full-moon-gemini-november-24-2026"]],
  ["cancer","Cancer","\u264B","Jun 21 – Jul 22","Water · cardinal · ruled by the Moon",["cancer-sun-sign-guide"]],
  ["leo","Leo","\u264C","Jul 23 – Aug 22","Fire · fixed · ruled by the Sun",["leo-sun-sign-guide"]],
  ["virgo","Virgo","\u264D","Aug 23 – Sep 22","Earth · mutable · ruled by Mercury",["virgo-sun-sign-guide","mars-enters-virgo-november-2026"]],
  ["libra","Libra","\u264E","Sep 23 – Oct 22","Air · cardinal · ruled by Venus",["libra-sun-sign-guide"]],
  ["scorpio","Scorpio","\u264F","Oct 23 – Nov 21","Water · fixed · ruled by Mars (modern: Pluto)",["scorpio-sun-sign-guide","scorpio-season-2026","venus-returns-scorpio-december-2026","new-moon-scorpio-november-2026"]],
  ["sagittarius","Sagittarius","\u2650","Nov 22 – Dec 21","Fire · mutable · ruled by Jupiter",["sagittarius-sun-sign-guide","sagittarius-season-2026","new-moon-sagittarius-december-2026"]],
  ["capricorn","Capricorn","\u2651","Dec 22 – Jan 19","Earth · cardinal · ruled by Saturn",["capricorn-sun-sign-guide","capricorn-season-2026","new-moon-capricorn-january-2027"]],
  ["aquarius","Aquarius","\u2652","Jan 20 – Feb 18","Air · fixed · ruled by Saturn (modern: Uranus)",["aquarius-sun-sign-guide"]],
  ["pisces","Pisces","\u2653","Feb 19 – Mar 20","Water · mutable · ruled by Jupiter (modern: Neptune)",["pisces-sun-sign-guide"]]
];
function signHref(s) { return firstHref(s[5]); }
var ICONS = {
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5"/><path d="M12 2.5v4.5M12 17v4.5M2.5 12H7M17 12h4.5M5.3 5.3l3.2 3.2M15.5 15.5l3.2 3.2M18.7 5.3l-3.2 3.2M8.5 15.5l-3.2 3.2"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z"/><path d="M17 3v3M15.5 4.5h3"/></svg>',
  retro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12c3-6 6-6 9 0s6 6 9 0"/><path d="M12 12c-2-4 2-6 3-3"/><path d="m18 9 3 3-3 3"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m12 13 .9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1L9 15.2l2.1-.3z"/></svg>',
  eclipse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="5.5"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/><circle cx="13.5" cy="11" r="5.5" fill="currentColor" opacity=".55" stroke="none"/></svg>',
  tarot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="12" height="18" rx="2"/><path d="m12 8 1.2 2.6 2.8.3-2.1 1.9.6 2.8L12 14.2l-2.5 1.4.6-2.8L8 10.9l2.8-.3z"/></svg>'
};
// Topic "services": each card links to an existing topic anchor and counts the live guides it covers.
var SERVICES = [
  ["chart","Birth chart basics","Planets, houses, aspects and the big three — how to read a natal chart, and what changes without a birth time.","/topics/#birth-chart",/natal|planets-mean|sun-moon-rising|birth-chart|chart-generator|aspects|houses|solar-return|profection/],
  ["moon","Moon phases","Full and new moon dates with their sign, time zone and source, plus the astronomy behind each phase.","/topics/#moon-sky",/moon/],
  ["retro","Retrogrades","Mercury, Venus, Mars and Jupiter retrogrades: station dates, apparent motion and the astrological reading.","/topics/#retrogrades",/retrograde/],
  ["calendar","Zodiac seasons & calendars","When the Sun changes sign, month-by-month astrology calendars and dated transits.","/topics/#seasons",/season|zodiac-sign-dates|astrology-calendar|enters|returns/],
  ["eclipse","Eclipses & sky events","Solar and lunar eclipses, meteor showers, solstices and oppositions — what you can actually see, and when.","/topics/#moon-sky",/eclipse|meteor|solstice|opposition|portal/],
  ["tarot","Numerology & tarot","Life path numbers and beginner tarot spreads, explained as reflective practices rather than predictions.","/topics/#numerology-tarot",/life-path|tarot/]
];
function servicesHtml() {
  return SERVICES.map(function(s){
    var n = livePosts().filter(function(p){ return s[4].test(p.slug); }).length;
    return '<a class="svc" href="' + s[3] + '"><span class="svc-ic">' + ICONS[s[0]] + '</span><h3>' + esc(s[1]) + '</h3><p>' + esc(s[2]) + '</p>' + (n ? '<span class="count">' + n + ' guide' + (n === 1 ? '' : 's') + ' →</span>' : '<span class="count">Explore →</span>') + '</a>';
  }).join('');
}
function fmtDay(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); if (!m) return ''; return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+m[2]-1] + ' ' + (+m[3]) + ', ' + m[1]; }
function latestHtml() {
  return livePosts().sort(function(a,b){ return String(b.date||'').localeCompare(String(a.date||'')); }).slice(0, 6).map(function(p){
    var img = String(p.image || '');
    var hasImg = img && !/\/og-image\.jpg$/.test(img);
    var loc = String(p.url||'').replace(SITE,'');
    return '<a class="lat" href="' + loc + '"><div class="lat-img">' + (hasImg ? '<img src="' + esc(img) + '" alt="' + esc(p.imageAlt || p.title) + '" loading="lazy" decoding="async">' : '<span class="glyph" aria-hidden="true">✦</span>') + '</div><div class="lat-body"><span class="lat-meta">' + esc(p.category || 'Astrology') + (p.date ? ' · ' + fmtDay(p.date) : '') + '</span><h3>' + esc(p.title) + '</h3>' + (p.description ? '<p>' + esc(String(p.description).slice(0,150)) + (String(p.description).length > 150 ? '…' : '') + '</p>' : '') + '</div></a>';
  }).join('');
}
var SIGN_FORM_SCRIPT = '<script>(function(){var f=document.getElementById("astro-sign-form");if(!f)return;var CUT=[20,19,21,20,21,21,23,23,23,23,22,22];var START=["aquarius","pisces","aries","taurus","gemini","cancer","leo","virgo","libra","scorpio","sagittarius","capricorn"];function fromDate(v){var m=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(v||"");if(!m)return"";var mo=+m[2],d=+m[3];if(mo<1||mo>12)return"";return d>=CUT[mo-1]?START[mo-1]:START[(mo+10)%12];}var bd=f.querySelector("#astro-birth"),sel=f.querySelector("#astro-sign"),msg=document.getElementById("astro-form-msg");bd.addEventListener("change",function(){var s=fromDate(bd.value);if(s)sel.value=s;});f.addEventListener("submit",function(e){e.preventDefault();var s=sel.value||fromDate(bd.value);if(!s){msg.textContent="Choose your sign or enter your birth date.";return;}var o=sel.querySelector("option[value=\\""+s+"\\"]");var nm=(f.querySelector("#astro-name").value||"").trim();msg.textContent=(nm?nm+", ":"")+"opening the "+(o?o.textContent:s)+" guide…";window.location.href=o.getAttribute("data-href");});})();</script>';
// Sign from date: before the cut-off day of month M the Sun is still in the previous sign.
var HOMEPAGE_BODY = ''
 + '<section class="astro-hero"><div class="pb-container"><div class="astro-hero-in">'
 + '<span class="kick">Welcome to Prophetic Astrology</span>'
 + '<h1>Astrology guides with <span>context and sources</span></h1>'
 + '<p>An independent guide to astrology, birth-chart concepts and observable sky events — with dates, time zones and references you can check.</p>'
 + '<ul class="astro-tags"><li>Horoscopes</li><li>Moon phases</li><li>Astrology guides</li></ul>'
 + '<div class="astro-cta"><a class="astro-btn" href="/blog/">Read the latest guides</a><a class="astro-btn ghost" href="/profection-year-calculator/">Free profection calculator</a></div>'
 + '</div></div></section>'
 + '<section class="astro-sec"><div class="pb-container astro-about"><div>'
 + '<div class="astro-title"><span class="kick">Know about astrology</span><h2>The sky, explained with care</h2><div class="orn left" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.5l2.2 7.3 7.3 2.2-7.3 2.2L12 22.5l-2.2-9.3L2.5 11l7.3-2.2z"/></svg></div></div>'
 + '<p>Prophetic is an independent guide to astrology, birth-chart concepts and observable sky events. We distinguish astronomical observations from symbolic astrological interpretations, link to references where available, and explain uncertainty and time zones.</p>'
 + '<ul class="astro-checks"><li>Dated retrogrades, eclipses, moon phases and meteor showers</li><li>Plain-language birth chart explainers: planets, houses and aspects</li><li>A free <a href="/profection-year-calculator/">annual profection year calculator</a> that finds your house, profected sign and Lord of the Year</li></ul>'
 + '<a class="astro-btn" href="/about/">About Prophetic</a>'
 + '</div><div class="astro-pics"><img class="p1" src="/images/home-intro-astrolabe.webp" alt="Brass astrolabe engraved with the twelve zodiac signs" width="480" height="480" loading="lazy" decoding="async"><img class="p2" src="/images/home-intro-moon.webp" alt="Crescent moon over still water with faint constellation lines" width="480" height="480" loading="lazy" decoding="async"></div></div></section>'
 + '<section class="astro-sec alt" id="zodiac-signs"><div class="pb-container">'
 + secTitle('Zodiac signs', 'Choose your sign', 'The twelve signs of the tropical zodiac, with their usual Sun-sign dates. Open a sign for our most relevant guide.')
 + '<div class="zod-grid">' + SIGNS.map(function(s){ return '<a class="zod" href="' + signHref(s) + '"><span class="zod-ic"><span aria-hidden="true">' + s[2] + '\uFE0E</span></span><h3>' + s[1] + '</h3><span class="dates">' + s[3] + '</span><p>' + s[4] + '</p><span class="more">Read more</span></a>'; }).join('') + '</div>'
 + '<p class="zod-note">Sun-sign boundaries can shift by a day from year to year. Check exact dates in our <a href="' + (postHref('zodiac-sign-dates-2026') || '/blog/') + '">zodiac sign dates guide</a>.</p>'
 + '</div></section>'
 + '<section class="astro-band" id="free-sign-guide"><div class="pb-container">'
 + secTitle('Free and private', 'Get your free sign guide', 'Enter your birth date or pick your sign and we will open the guide that fits it best.')
 + '<form class="astro-form" id="astro-sign-form" action="/blog/" method="get" autocomplete="off">'
 + '<div><label for="astro-name">Your name</label><input id="astro-name" type="text" placeholder="Optional"></div>'
 + '<div><label for="astro-birth">Birth date</label><input id="astro-birth" type="date"></div>'
 + '<div><label for="astro-sign">Zodiac sign</label><select id="astro-sign"><option value="">Select your sign</option>' + SIGNS.map(function(s){ return '<option value="' + s[0] + '" data-href="' + signHref(s) + '">' + s[1] + '</option>'; }).join('') + '</select></div>'
 + '<button class="astro-btn" type="submit">Show my guide</button></form>'
 + '<div id="astro-form-msg" role="status" aria-live="polite"></div>'
 + '<p class="astro-form-note">Runs entirely in your browser: nothing you type is sent or stored.</p>'
 + '</div></section>'
 + '<section class="astro-sec"><div class="pb-container">'
 + secTitle('What we cover', 'Our guides', 'Practical explainers across the topics readers ask about most.')
 + '<div class="svc-grid">' + servicesHtml() + '</div>'
 + '</div></section>'
 + '<section class="astro-sec alt"><div class="pb-container">'
 + secTitle('Fresh from the blog', 'Latest astrology guides', '')
 + '<div class="lat-grid">' + latestHtml() + '</div>'
 + '<div class="astro-center"><a class="astro-btn" href="/blog/">View all articles</a></div>'
 + '</div></section>'
 + SIGN_FORM_SCRIPT
 ;
// ---- /topics/: the topic hub. Every indexable post appears under exactly one cluster.
var CLUSTERS = [
  ["retrogrades", "Retrogrades", /retrograde/, "Mercury and other planetary retrogrades: apparent motion, date references and astrological interpretation."],
  ["saturn", "Saturn and major transits", /saturn/, "Slow-moving transits and the traditional idea of the Saturn return."],
  ["seasons", "Zodiac seasons and calendars", /season|zodiac-sign-dates|astrology-calendar/, "Zodiac seasons and month-by-month astrology calendars."],
  ["moon-sky", "Moon phases and sky events", /moon|meteor|eclipse|solstice|portal|gardening/, "Full and new moons, eclipses, meteor showers and other dated sky events."],
  ["birth-chart", "Birth chart basics", /natal|planets-mean|sun-moon-rising|read-birth-chart|chart-generator|astro-com|horoscope-platform|compatibility/, "How to read a natal chart: planets, houses, aspects, the big three and birth-time limitations."],
  ["numerology-tarot", "Numerology and tarot", /life-path|tarot-spreads/, "Life path numbers and beginner tarot spreads, explained as reflective practices."],
  ["readings", "Readings and services", /reading|compatibility|cost|service|astrologer|platform/, "What to expect from a reading, how to compare services and which questions to ask before paying."],
  ["other-guides", "Other guides", /./, "Additional astrology and sky-event explainers from the Prophetic editorial archive."]
];
function topicsBody() {
  var groups = CLUSTERS.map(function(c){ return { c: c, posts: [] }; });
  blog.posts.filter(function(p){ return !p.noindex; }).forEach(function(p){
    for (var i = 0; i < groups.length; i++) { if (groups[i].c[2].test(p.slug)) { groups[i].posts.push(p); return; } }
  });
  var nav = '<ul>' + groups.filter(function(g){ return g.posts.length; }).map(function(g){ return '<li><a href="#' + g.c[0] + '">' + esc(g.c[1]) + '</a> (' + g.posts.length + ')</li>'; }).join('') + '</ul>';
  return '<h1>Astrology topics</h1><p>Guides grouped by subject, with context on astronomical observations and symbolic astrological interpretations.</p>' + nav
    + groups.filter(function(g){ return g.posts.length; }).map(function(g){
      return '<section><h2 id="' + g.c[0] + '">' + esc(g.c[1]) + '</h2><p>' + esc(g.c[3]) + '</p><ul>'
        + g.posts.sort(function(a,b){ return String(b.date).localeCompare(String(a.date)); }).map(function(p){
          return '<li><a href="' + String(p.url).replace(SITE,'') + '">' + esc(p.title) + '</a>' + (p.description ? ' — ' + esc(String(p.description).slice(0,160)) : '') + '</li>';
        }).join('') + '</ul></section>';
    }).join('')
    + '<section><h2>Explore Prophetic</h2>' + EXPLORE_LIST + '</section>';
}

function sitemapBody() {
  var posts = blog.posts.filter(function(p) { return !p.noindex && p.category !== "Fiverr Reviews"; })
    .sort(function(a, b) { return String(b.date || "").localeCompare(String(a.date || "")); });
  var rows = posts.map(function(p) {
    var date = String(p.date || "").slice(0, 10);
    return '<li><a href="/blog/' + esc(p.slug) + '/">' + esc(p.title) + '</a>' +
      (date ? ' <time datetime="' + esc(date) + '">' + esc(date) + '</time>' : '') + '</li>';
  }).join("");
  return '<h1>All Prophetic astrology and astronomy guides</h1>' +
    '<p>Browse the complete public article archive. Guides are grouped by publication date; each page links to its related topic cluster and source references.</p>' +
    '<p><strong>' + posts.length + ' published guides</strong></p><ol class="pb-sitemap-list">' + rows + '</ol>' +
    '<p><a href="/topics/">Browse guides by topic</a> · <a href="/blog/">Open the blog archive</a></p>';
}

var PAGE_INTRO = {
 "/about/": '<p>Prophetic is an independent publication about astrology, birth-chart concepts and sky events. We distinguish astronomical observations that can be checked against external references from astrological interpretations, which are symbolic traditions rather than scientifically established predictions. Each guide should identify its sources, explain relevant time zones and make clear when information was last checked.</p>'
   + '<h2>What we publish</h2><p>Three things: dated sky-event explainers (retrogrades, eclipses, moon phases and meteor showers), chart explainers (planets, houses and aspects), and reflective-practice guides that distinguish tradition from evidence.</p>'
   + '<h2>How we work</h2><p>We aim to explain where dates and factual claims come from and link to primary references where available. We do not claim that astrological interpretations are scientific findings. If a source or detail cannot be verified, we say so rather than inventing an answer.</p>'
   + '<h2>Independence and corrections</h2><p>Prophetic carries no affiliate links and accepts no payment for coverage. Errors are corrected in place and the correction is noted in the article it affects — email the editor and the fix is published with the next update.</p>'
   + '<h2>What astrology is — and is not</h2><p>We treat astrology as a symbolic and reflective practice with a long history, not as a prediction engine and not as a substitute for medical, legal or financial advice. That boundary is stated on every page that touches health, money or major life decisions.</p>',
 "/support-us/": '<p>Enjoying Prophetic’s astrology and sky-event guides? You can make an optional contribution to help us maintain the site and keep our educational resources freely available. Contributions are voluntary; all guides remain free to read.</p><p style="margin:24px 0"><a href="https://donatr.ee/prophetic/" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 28px;background:linear-gradient(135deg,#6C5CE7,#A855F7);color:#fff;font-family:system-ui,sans-serif;font-size:14px;font-weight:700;border-radius:10px;text-decoration:none;box-shadow:0 0 20px rgba(108,92,231,.25)">Donate to Support Prophetic</a></p><p>Donations are optional and do not affect access to any content. Thank you for supporting independent publishing.</p>',
 "/contact/": '<p>The fastest way to reach the Prophetic editorial team is email: <a href="mailto:anistouati74@gmail.com">anistouati74@gmail.com</a>. We read everything and usually reply within two working days.</p><h2>What to write about</h2><p>Corrections (include the page address and the source you are relying on), questions about a guide, privacy requests, and advertising or partnership enquiries. Corrections are published with the next update of the article they concern.</p><h2>Who you are writing to</h2><p>Prophetic is edited by <a href="/author/hedi-touati/">Hedi Touati</a>. Read more <a href="/about/">about Prophetic</a> and our <a href="/editorial/">editorial policy</a>.</p>',
 "/editorial/": '<p>Our editorial standards: distinguish observable astronomy from astrological interpretation, identify sources for factual claims, explain uncertainty, date meaningful updates and correct verified errors transparently.</p>',
 "/ai-policy/": '<p>Automation and AI tools may assist parts of research, drafting or site operations. They are not evidence or independent verification. Content should be checked for factual accuracy, sources, dates and safety before publication; we do not claim a human review occurred unless it actually did.</p>',
 "/sitemap/": '<p>The complete list of pages and articles on Prophetic.</p>',
 "/privacy/": '<p>Last updated: November 16, 2026. Prophetic (prophetic.pw) is a static astrology publication. There are no accounts, no comment forms and no newsletter sign-up, so we do not ask you for personal information. This policy explains what data is collected when you read the site, by whom, and the choices you have.</p><h2>Information collected automatically</h2><p>Like any website, our hosting providers (GitHub Pages and Cloudflare) receive standard technical data such as your IP address, browser type, the page requested and the time of the request. This is used to deliver pages, keep the site secure and stop abuse, and is kept only as long as those providers need it.</p><h2>Analytics</h2><p>We use Google Analytics to understand which guides are read and how visitors find them. Google Analytics uses cookies and collects data such as pages viewed, approximate location and device type. We do not use it to identify individual visitors. You can opt out with the <a href="https://tools.google.com/dlpage/gaoptout" rel="noopener">Google Analytics opt-out browser add-on</a>.</p><h2>Advertising and cookies</h2><p>Prophetic is free to read and is funded by advertising. Ads are served by Google AdSense and our authorised advertising partner Advergic, as listed in our public <a href="/ads.txt">ads.txt</a> file.</p><p>Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this website or other websites. Google&rsquo;s use of advertising cookies enables it and its partners to serve ads to you based on your visit to this site and/or other sites on the Internet. You can read <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">how Google uses information from sites or apps that use its services</a>.</p><p>You can opt out of personalised advertising in <a href="https://adssettings.google.com" rel="noopener">Google Ads Settings</a>, or opt out of some third-party vendors&rsquo; use of cookies for personalised advertising at <a href="https://www.aboutads.info/choices/" rel="noopener">aboutads.info</a>. Blocking third-party cookies in your browser has a similar effect; every page still works without them.</p><h2>Regional advertising choices</h2><p>Ad serving and the availability of consent controls may vary by location and applicable law. You can manage Google personalised-ad preferences in <a href="https://adssettings.google.com" rel="noopener">Google Ads Settings</a> and control cookies through your browser. We do not claim that a consent prompt is active in every region; the publisher must verify the certified consent-management configuration before enabling personalised advertising where required.</p><h2>US state privacy rights</h2><p>Residents of California and other US states with privacy laws can opt out of the sale or sharing of personal information for targeted advertising through the opt-out tools above or by emailing us.</p><h2>Children</h2><p>Prophetic is a general-audience site and is not directed at children under 13. We do not knowingly collect personal information from children.</p><h2>Your rights</h2><p>Because we hold no accounts, we normally have no personal data to access, correct or delete. If you are in a jurisdiction with data protection rights and want to exercise them, email us and we will reply within 30 days. You can also complain to your local data protection authority.</p><h2>Changes and contact</h2><p>If our practices change, this page and its date change with them. Questions about privacy: <a href="mailto:anistouati74@gmail.com">anistouati74@gmail.com</a>.</p>',
 "/terms/": '<p>Last updated: November 16, 2026. These terms apply when you use prophetic.pw (&ldquo;Prophetic&rdquo;). By using the site you agree to them; if you do not, please do not use it.</p><h2>What the site is</h2><p>Prophetic publishes astrology and sky-event guides: dates of retrogrades, eclipses, moon phases and meteor showers, and explanations of astrological concepts. Astrology is presented as a symbolic and reflective practice, not as prediction or professional advice. See our <a href="/disclaimer/">disclaimer</a>.</p><h2>Use of content</h2><p>All articles, tables and images are owned by Prophetic or used under licence. You may read, link to and share our pages and quote short extracts with a link back. You may not copy articles in bulk, scrape the site automatically, or republish our content as your own.</p><h2>Accuracy</h2><p>Dates and event details can vary by source, calculation method and time zone. Where available, consult the references linked in each guide and independently verify time-critical information. Corrections are welcome through our <a href="/contact/">contact page</a>.</p><h2>Advertising</h2><p>The site shows advertising from Google and our authorised partner Advergic. Advertisers have no influence over editorial content. Please do not click ads to support us: artificial clicks break advertisers&rsquo; rules. Details are in our <a href="/privacy/">privacy policy</a>.</p><h2>External links</h2><p>We link to outside sources for reference. We are not responsible for their content or practices.</p><h2>No warranty and limitation of liability</h2><p>The site is provided &ldquo;as is&rdquo; without warranties of any kind. To the extent the law allows, Prophetic is not liable for any loss arising from use of, or reliance on, the site.</p><h2>Changes and contact</h2><p>We may update these terms; the current version always appears here with its date. Questions: <a href="mailto:anistouati74@gmail.com">anistouati74@gmail.com</a>.</p>',
 "/disclaimer/": '<p>Astrology is a symbolic, reflective practice: not a prediction engine and not professional advice. This page explains what that means for how you use Prophetic.</p><h2>Not professional advice</h2><p>Nothing on Prophetic is medical, psychological, legal, financial or relationship advice. Do not make health, money, legal or safety decisions based on astrology. If you need advice, speak to a qualified professional.</p><h2>Astronomy versus astrology</h2><p>Astronomical events are measurable, but the exact details should be checked against the references linked in the relevant guide. Their astrological meaning is interpretation, offered for reflection and entertainment, and other astrologers may read the same sky differently.</p><h2>Accuracy of dates</h2><p>Event times may differ by source, calculation method and time zone. Check the source and time zone stated in each guide, and verify time-critical details independently.</p><h2>Advertising</h2><p>The site is supported by advertising from Google and our partner Advergic. Ads are labelled and are not endorsements; advertisers do not see or approve our articles. Prophetic carries no affiliate links.</p><h2>Questions</h2><p>Email <a href="mailto:anistouati74@gmail.com">anistouati74@gmail.com</a>.</p>',
 "/author/hedi-touati/": "<p>Hedi Touati is the founder and editor of Prophetic, an independent publication about astrology, birth-chart concepts and sky events. This profile identifies the person responsible for the publication's editorial direction.</p>"
   + '<h2>What he does here</h2><p>Prophetic covers retrograde stations, eclipses, moon phases, meteor showers and birth-chart concepts. Astronomical observations and dates should be checked against the cited external references; astrological meanings are presented as interpretations, not established scientific conclusions.</p>'
   + ''
   + '<h2>How content is produced</h2><p>Automation and AI tools may assist research, drafting and site operations. They are not a source of truth, and the editor is responsible for what is published. See the <a href="/ai-policy/">AI content policy</a> for the full statement.</p><h2>Standards and independence</h2><p>Prophetic is supported by display advertising. Advertising does not constitute an editorial endorsement. Any commercial relationships or sponsored links should be clearly disclosed where they appear. Corrections are published on the article they affect, with the date of the change. The full standards are in the <a href="/editorial/">editorial policy</a>.</p>'
   + '<h2>Contact</h2><p>Corrections, questions and pitches go through the <a href="/contact/">contact page</a>. Everything is read, and verified corrections are published with the next update of the article.</p>',
};

// ---- Sitemaps (sitemap.xml + sitemap.txt) ----
// Only canonical, indexable, 200-serving URLs, all in trailing-slash form.
// lastmod is the page's real last-modified date — never the build date:
//   * blog posts: front-matter `updated` (falls back to `date`) — the same value
//     emitted as BlogPosting.dateModified; falls back to the source file's last git
//     commit when the front-matter date is missing or in the future.
//   * static pages: STATIC_LASTMOD below — bump it only when their copy changes.
//   * homepage and /blog/: newest of STATIC_LASTMOD and the newest post (they list posts).
// No changefreq/priority (Google ignores both).
var STATIC_LASTMOD = "2026-11-23"; // editorial identity and methodology copy updated
var today = new Date().toISOString().slice(0,10);
var dayOnly = function(d){ return String(d || "").slice(0,10); };
function gitDate(file) {
  try {
    var out = execFileSync("git", ["log", "-1", "--format=%cI", "--", file], { encoding: "utf8" }).trim();
    return /^\d{4}-\d{2}-\d{2}/.test(out) ? out.slice(0,10) : "";
  } catch (e) { return ""; }
}
function postLastmod(p) {
  var d = dayOnly(p.updated || p.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d > today) d = (p.file && gitDate(path.join("content","blog",p.file))) || "";
  return d;
}
var maxDate = function(list){ return list.filter(Boolean).sort().pop() || ""; };

var indexable = staticPages.filter(function(p){ return !isNoindex(p[0]); });
var sitemapUrls = []; // [loc, lastmod]
var indexablePosts = blog.posts.filter(function(p){ return !p.noindex && (!p.canonical || p.canonical === p.url) && /\/$/.test(p.url); });
var newestPost = maxDate(indexablePosts.map(postLastmod));
indexable.forEach(function(p){
  sitemapUrls.push([p[0], (p[0] === "/" || p[0] === "/topics/") ? maxDate([STATIC_LASTMOD, newestPost]) : STATIC_LASTMOD]);
});
if (indexablePosts.length) {
  sitemapUrls.push(["/blog/", maxDate([STATIC_LASTMOD, newestPost])]);
  indexablePosts.forEach(function(p){ sitemapUrls.push([p.url.replace(SITE, ""), postLastmod(p)]); });
  // Tag archives are listed only if not thin (see generate-blog.mjs isThinTag); thin ones are noindex,follow.
  blog.tags.filter(function(t){ return !t.thin; }).forEach(function(t){
    var tagPosts = indexablePosts.filter(function(p){ return p.tags.indexOf(t.name) !== -1; });
    sitemapUrls.push([t.url.replace(SITE, ""), maxDate(tagPosts.map(postLastmod))]);
  });
}
// Legacy off-niche "The Signal" news pages (/article/*) are removed (410 Gone, 2026-11-16); never listed.

var seenLoc = {};
sitemapUrls = sitemapUrls.filter(function(u){ if (seenLoc[u[0]] || (!/^https:\/\//.test(u[0]) && !/\/$/.test(u[0]))) return false; seenLoc[u[0]] = 1; return true; });
var urls = sitemapUrls.map(function(u){ return u[0]; });
// Archive pagination is navigational only. Keep it crawlable for discovery,
// but never advertise /blog/page/N/ as an indexable sitemap destination.
if (urls.some(function(u){ return /\/blog\/page\/\d+\/$/.test(u); })) {
  throw new Error("Sitemap validation failed: paginated blog archives must not be listed.");
}

var sitemapXml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  sitemapUrls.map(function(u){
    return "  <url><loc>" + esc(/^https:\/\//.test(u[0]) ? u[0] : SITE + u[0]) + "</loc>" + (u[1] ? "<lastmod>" + u[1] + "</lastmod>" : "") + "</url>";
  }).join("\n") + '\n</urlset>\n';
var sitemapLocs = Array.from(sitemapXml.matchAll(/<loc>(.*?)<\/loc>/g), function(m) { return m[1]; });
if (sitemapLocs.length !== sitemapUrls.length) throw new Error("Sitemap validation failed: URL count mismatch.");
if (new Set(sitemapLocs).size !== sitemapLocs.length) throw new Error("Sitemap validation failed: duplicate URLs.");
if (sitemapLocs.some(function(u) { return !u.startsWith(SITE + "/") || !u.endsWith("/") || /[?#]/.test(u); })) throw new Error("Sitemap validation failed: non-canonical host, query string, fragment or trailing slash.");

indexablePosts.forEach(function(p) {
  if (!fs.existsSync(path.join(dist, "blog", p.slug, "index.html"))) throw new Error("Sitemap URL has no generated article file: " + p.url);
});
if (sitemapLocs.length > 50000) throw new Error("Sitemap validation failed: URL limit exceeded.");
fs.writeFileSync(path.join(dist,"sitemap.xml"), sitemapXml, "utf8");
fs.writeFileSync(path.join(dist,"sitemap.txt"), sitemapUrls.map(function(u){ return /^https:\/\//.test(u[0]) ? u[0] : SITE + u[0]; }).join("\n") + "\n", "utf8");

// Preserve the hand-written robots.txt from public/ (explicit Allow rules for AI
// crawlers); make sure both sitemaps are referenced.
var robotsSrc = path.join("public","robots.txt");
var robotsTxt = fs.existsSync(robotsSrc)
  ? fs.readFileSync(robotsSrc,"utf8")
  : "User-agent: *\nAllow: /\nDisallow: /api/\n";
robotsTxt = robotsTxt.replace(/^\s*Sitemap:.*$/gim, "").replace(/\s*$/,"");
// Keep one authoritative, same-host XML sitemap. A second cross-host sitemap
// endpoint on sitemaps.prophetic.pw is unnecessary and can complicate property
// verification and fetch diagnostics in Search Console.
robotsTxt += "\n\n# Machine-readable guidance: " + SITE + "/llms.txt  |  entity map: " + SITE + "/entitymap.json\nSitemap: " + SITE + "/sitemap.xml\n";
fs.writeFileSync(path.join(dist,"robots.txt"), robotsTxt,"utf8");

var AUTHOR_SCHEMA = {
  "@context":"https://schema.org","@type":"Person","@id":SITE + "/author/hedi-touati/#person",
  name:"Hedi Touati", url:SITE + "/author/hedi-touati/", jobTitle:"Founder & Editor",
  description:"Founder and editor of Prophetic Astrology (also known as Prophetic), an independent publication about astrology, birth-chart concepts and sky events.",
  worksFor:{"@type":"Organization","@id":SITE + "/#organization","name":"Prophetic Astrology","alternateName":"Prophetic","url":SITE + "/","logo":{"@type":"ImageObject","url":SITE + "/logo.svg"}},
  knowsAbout:["Astrology","Birth charts","Planetary transits","Retrograde motion","Moon phases"]
};

var AUTHOR_PROFILE_SCHEMA = {
  "@context":"https://schema.org","@type":"ProfilePage","url":SITE + "/author/hedi-touati/",
  "mainEntity":Object.assign({}, AUTHOR_SCHEMA, {"@context":undefined})
};
var HOME_SCHEMA = [
  {"@context":"https://schema.org","@type":"WebSite","@id":SITE + "/#website","name":"Prophetic Astrology","alternateName":"Prophetic","url":SITE + "/","inLanguage":"en-US",
   "description":"Astrology, birth-chart concepts and sky-event guides, with a clear distinction between astronomical observations and symbolic astrological interpretations.",
   "publisher":{"@id":SITE + "/#organization"}},
  {"@context":"https://schema.org","@type":"Organization","@id":SITE + "/#organization","name":"Prophetic Astrology","alternateName":"Prophetic","url":SITE + "/",
   "logo":{"@type":"ImageObject","url":SITE + "/logo.svg"},"contactPoint":{"@type":"ContactPoint","contactType":"editorial","email":"anistouati74@gmail.com","url":SITE + "/contact/"},"founder":{"@id":SITE + "/author/hedi-touati/#person"}},
  Object.assign({}, AUTHOR_SCHEMA)
];

staticPages.concat(reviewPages).forEach(function(p){
  // This route is a hand-authored interactive calculator copied from public/.
  if (p[0] === "/profection-year-calculator/") return;
  var heading = p[1].replace(" | Prophetic","").replace(/^Prophetic — /,"");
  var body;
  if (p[0] === "/") {
    body = HOMEPAGE_BODY;
  } else if (p[0] === "/topics/") {
    body = topicsBody();
  } else if (p[0] === "/sitemap/") {
    body = sitemapBody();
  } else {
    body = "<h1>"+esc(heading)+"</h1><p>"+esc(p[2])+"</p>"
         + (PAGE_INTRO[p[0]] || "")
         + "<section><h2>More from Prophetic</h2>"
         + "<h3>Latest astrology guides</h3>"+postsList(false)
         + "<h3>Explore</h3>"+EXPLORE_LIST
         + "</section>";
  }
  var ACTIVE = { "/": "home", "/about/": "about", "/contact/": "contact", "/topics/": "topics" };
  writeRoute(p[0],html(SITE+p[0],p[0] === "/" ? fitTitle(p[1]) : fitTitle((p[1].length <= 46 ? p[1] : fitTitle(p[1].slice(0,46))) + " | Prophetic"),p[2],body,
    p[0] === "/author/hedi-touati/" ? AUTHOR_PROFILE_SCHEMA : (p[0] === "/" ? HOME_SCHEMA : null),
    isNoindex(p[0]) ? "noindex,follow" : null, ACTIVE[p[0]]));
});

// Run after all static routes have been written; blog routes already exist from the
// preceding blog generator. This checks the exact HTML that will ship in dist/.
sitemapLocs.forEach(function(loc) {
  var pathname = new URL(loc).pathname;
  var relative = pathname === "/" ? "index.html" : path.join(pathname.replace(/^\/+|\/+$/g, ""), "index.html");
  var file = path.join(dist, relative);
  if (!fs.existsSync(file)) throw new Error("Sitemap URL has no generated HTML file: " + loc);
  var html = fs.readFileSync(file, "utf8");
  var canonical = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
  if (!canonical || canonical[1] !== loc) throw new Error("Sitemap URL canonical mismatch: " + loc);
  var robots = html.match(/<meta\s+name=["']robots["']\s+content=["']([^"']+)["']/i);
  if (!robots || /noindex/i.test(robots[1])) throw new Error("Sitemap contains a noindex or robots-missing page: " + loc);
});

articles.forEach(function(a){
  var url = SITE + "/article/" + a.slug + "/";
  var body = "<header><p>"+esc(a.category || "Prophetic")+"</p><h1>"+esc(a.title)+"</h1><p>"+esc(a.meta_description || "")+"</p></header><div>"+markdown(a.content)+"</div>";
  writeRoute("/article/"+a.slug+"/",html(url,a.title+" | Prophetic",a.meta_description || a.title,body,null,"noindex,follow"));
});

fs.writeFileSync(path.join(dist,"404.html"),
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,follow"><title>Page Not Found | Prophetic</title></head><body><main><h1>Page Not Found</h1><p>The page you requested does not exist.</p><a href="/">Return to Prophetic</a><footer><p>Sky calendar blog: <a href="https://propheticguidance2026.blogspot.com/">Prophetic Guidance 2026 – Moon Phases, Astrology Seasons &amp; Sky Calendar</a></p></footer></main></body></html>');

["manifest.json","ads.txt","googlec2dbc31ac222183d.html","favicon.ico","favicon.svg","logo.svg","icon-192.png","icon-512.png","og-image.jpg","BingSiteAuth.xml"].forEach(function(f){
  var src=path.join("public",f), dst=path.join(dist,f);
  if(fs.existsSync(src)){fs.copyFileSync(src,dst);}
});
fs.writeFileSync(path.join(dist,"CNAME"),"prophetic.pw\n","utf8");
console.log("SEO build generated " + urls.length + " sitemap URLs.");