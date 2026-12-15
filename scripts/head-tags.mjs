// Third-party tags shared by every statically generated page (scripts/generate-seo.mjs
// and scripts/generate-blog.mjs). The Vite SPA template (index.html) carries the same
// tags for client-rendered routes. Keep the IDs in sync with index.html and public/ads.txt.
//
// AdSense serves Auto ads on any page that loads adsbygoogle.js with this client id,
// so the loader must be present in <head> of *every* generated HTML file — the SSG
// rewrite of 2026-09-23 dropped it, which is why ads disappeared site-wide.
export const ADSENSE_CLIENT = "ca-pub-3898992716389443";
export const GA_ID = "G-1W7PC1JDKH";

export const ADSENSE_HEAD = [
  `<meta name="google-adsense-account" content="${ADSENSE_CLIENT}">`,
  `<link rel="preconnect" href="https://pagead2.googlesyndication.com" crossorigin>`,
  `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}" crossorigin="anonymous"></script>`,
].join("\n");

export const TRACKING_HEAD = [
  `<script>window.googletag = window.googletag || {cmd: []}; googletag.cmd.push(function() { const swgPpsTaxonomies = JSON.parse(localStorage.getItem('subscribe.google.com:ppstaxonomies')); googletag.setConfig({ pps: { taxonomies: swgPpsTaxonomies } }); });</script>`,
  `<script async type="application/javascript" src="https://news.google.com/swg/js/v1/swg-basic.js"></script>`,
  `<script>(self.SWG_BASIC = self.SWG_BASIC || []).push(basicSubscriptions => { basicSubscriptions.init({ type: "NewsArticle", isPartOfType: ["Product"], isPartOfProductId: "CAowr_7ODA:openaccess", clientOptions: { theme: "light", lang: "en" } }); });</script>`,
  `<!-- Awin site verification -->`,
  `<meta name="awin-site-verification" content="Awin">`,
  `<meta name="yandex-verification" content="940665284b62b349">`,
  // GA4 is loaded after the page is interactive (first input or 3s after load) so it never blocks rendering.
  `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA_ID}');(function(){var d=0;function l(){if(d)return;d=1;var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${GA_ID}';document.head.appendChild(s)}['pointerdown','keydown','scroll','touchstart'].forEach(function(e){addEventListener(e,l,{once:true,passive:true})});addEventListener('load',function(){setTimeout(l,3000)})})();</script>`,
].join("\n");
