// Shared header/footer/theme for every statically generated page (blog posts, blog
// archives and the static site pages built by generate-seo.mjs). All internal links
// use the trailing-slash canonical form, because generated static routes use canonical trailing slashes.
import fs from "node:fs";
import path from "node:path";

export const SITE = "https://prophetic.pw";
export const SITE_NAME = "Prophetic Astrology";

export const themeCss = fs.readFileSync(path.join(process.cwd(), "scripts", "blog", "blog.css"), "utf8");

export const THEME_SCRIPT = `<script>(function(){var t;try{t=localStorage.getItem("prophetic-theme")}catch(e){}var d=document.documentElement;d.classList.remove("dark","light");d.classList.add("dark");})();</script>`;
export const TOGGLE_SCRIPT = `<script>(function(){var b=document.getElementById("pb-theme");if(!b)return;b.addEventListener("click",function(){var d=document.documentElement,n=d.classList.contains("dark")?"light":"dark";d.classList.remove("dark","light");d.classList.add(n);try{localStorage.setItem("prophetic-theme",n)}catch(e){}});})();</script>`;
const SUN = '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
const MOON = '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';

const BRAND_MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" aria-hidden="true"><defs><linearGradient id="prophetic-gold" x1="8" y1="8" x2="88" y2="88" gradientUnits="userSpaceOnUse"><stop stop-color="#F4D99A"/><stop offset="1" stop-color="#B78A42"/></linearGradient></defs><rect x="2" y="2" width="92" height="92" rx="26" fill="#101827" stroke="#B78A42" stroke-opacity=".55" stroke-width="2"/><circle cx="48" cy="48" r="30" stroke="url(#prophetic-gold)" stroke-width="2.5" fill="none"/><path d="M56 20a29 29 0 1 0 18 49A31 31 0 0 1 56 20Z" fill="url(#prophetic-gold)"/><path d="m48 27 5.2 15.8L69 48l-15.8 5.2L48 69l-5.2-15.8L27 48l15.8-5.2L48 27Z" fill="#F8E8C2"/><circle cx="48" cy="48" r="3.5" fill="#101827"/><path d="M48 8v7M88 48h-7M48 88v-7M8 48h7" stroke="#D6B36A" stroke-width="2" stroke-linecap="round"/></svg>';
const BRAND = `<a href="/" class="pb-brand" aria-label="Prophetic home"><span class="pb-brand-mark">${BRAND_MARK}</span><span>Prophetic</span></a>`;

export const FONT_LINKS = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=Marcellus&family=Jost:wght@400;500;600&family=DM+Mono:wght@400;500&display=optional" media="print" onload="this.media='all'">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Symbols&text=%E2%99%88%E2%99%89%E2%99%8A%E2%99%8B%E2%99%8C%E2%99%8D%E2%99%8E%E2%99%8F%E2%99%90%E2%99%91%E2%99%92%E2%99%93&display=optional" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=Marcellus&family=Jost:wght@400;500;600&family=DM+Mono:wght@400;500&display=optional"></noscript>`;

// Site-wide astrology layout (2026-12-05): thin top bar, header with dropdown menus on
// desktop and a hamburger panel on phones, and a four-column footer. Every URL below is
// an existing route; nothing here adds or changes a URL.
const CARET = '<svg class="pb-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const MENU_SCRIPT = `<script>(function(){var b=document.getElementById("pb-menu-btn"),n=document.getElementById("pb-menu");if(!b||!n)return;b.addEventListener("click",function(){var o=n.classList.toggle("open");b.setAttribute("aria-expanded",o?"true":"false");});})();</script>`;

export function chrome(active) {
  const cls = (key) => (active === key ? ' class="active"' : "");
  const drop = (label, key, href, items) => `<li class="pb-has-sub"><a href="${href}"${cls(key)}>${label}${CARET}</a><ul class="pb-sub">${items.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul></li>`;
  const item = (href, label, key) => `<li><a href="${href}"${cls(key)}>${label}</a></li>`;
  const nav = [
    item("/", "Home", "home"),
    drop("Horoscopes", "topics", "/topics/", [["/blog/zodiac-sign-dates-2026/", "Zodiac sign dates"], ["/topics/#seasons", "Zodiac seasons"], ["/topics/#retrogrades", "Retrogrades"], ["/topics/#moon-sky", "Moon phases &amp; sky events"], ["/topics/#birth-chart", "Birth chart basics"], ["/topics/", "All topics"]]),
    drop("Blog", "blog", "/blog/", [["/blog/", "Latest articles"], ["/sitemap/", "Article index"], ["/blog/feed.xml", "RSS feed"]]),
    item("/profection-year-calculator/", "Calculator", "calculator"),
    drop("About", "about", "/about/", [["/about/", "About Prophetic"], ["/author/hedi-touati/", "Hedi Touati, editor"], ["/editorial/", "Editorial policy"], ["/ai-policy/", "AI policy"]]),
    item("/contact/", "Contact", "contact"),
    item("/support-us/", "Support Us", "support"),
  ].join("");
  return {
    header: `<div class="pb-topbar"><div class="pb-container pb-topbar-in"><span>Astrology, moon phases &amp; sky-event guides</span><a href="mailto:anistouati74@gmail.com"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>anistouati74@gmail.com</a></div></div>
<header class="pb-header"><div class="pb-container pb-nav">
 ${BRAND}
 <button id="pb-menu-btn" class="pb-burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="pb-menu"><span></span><span></span><span></span></button>
 <nav id="pb-menu" class="pb-links" aria-label="Primary navigation"><ul>${nav}</ul></nav>
</div></header>`,
    footer: `<footer class="pb-footer"><div class="pb-container pb-footgrid">
 <div class="col pb-foot-about">${BRAND}<p>Prophetic Astrology, also known as Prophetic, is an independent guide to astrology, birth-chart concepts and observable sky events — with clear sources, time zones and context.</p><p class="pb-foot-mail"><a href="mailto:anistouati74@gmail.com">anistouati74@gmail.com</a></p></div>
 <div class="col"><strong>Follow &amp; read</strong><p>No newsletter yet — follow new guides by RSS or browse the blog.</p><a class="pb-foot-btn" href="/blog/">Read the blog</a><a href="/blog/feed.xml">RSS feed</a><a href="https://propheticguidance2026.blogspot.com/">Prophetic Guidance 2026 – Moon Phases, Astrology Seasons &amp; Sky Calendar</a><a href="/support-us/">Support Prophetic</a></div>
 <div class="col"><strong>Topics</strong><a href="/topics/#retrogrades">Retrogrades</a><a href="/topics/#seasons">Zodiac seasons &amp; calendars</a><a href="/topics/#moon-sky">Moon phases &amp; sky events</a><a href="/topics/#birth-chart">Birth chart basics</a><a href="/topics/#numerology-tarot">Numerology &amp; tarot</a><a href="/profection-year-calculator/">Profection calculator</a><a href="/topics/">All topics</a></div>
 <div class="col"><strong>Quick links</strong><a href="/about/">About</a><a href="/blog/">Blog</a><a href="/privacy/">Privacy policy</a><a href="/terms/">Terms</a><a href="/disclaimer/">Disclaimer</a><a href="/contact/">Contact</a><a href="/ai-policy/">AI policy</a><a href="/editorial/">Editorial policy</a><a href="/author/hedi-touati/">Hedi Touati, editor</a><a href="/sitemap/">Site index</a></div>
</div><div class="pb-footbottom"><div class="pb-container pb-footbottom-in"><span>© ${new Date().getUTCFullYear()} ${SITE_NAME}. Astrology, astronomy and chart guides.</span><span>Explore thoughtfully. Decide for yourself.</span></div></div></footer>${MENU_SCRIPT}`,
  };
}
