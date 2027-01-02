// Share/SEO metadata for the public /deploy endpoint (option A,
// Mark, 2026-12-29). /deploy stays pure pretty-printed JSON for human
// browsers and the in-site update checker; only link-preview/search
// crawlers (which do not run JS and cannot read JSON metadata) get a
// minimal HTML head with these tags. Same public data either way —
// the crawler body carries the identical JSON payload, escaped.
// No deployment-specific URL anywhere: canonical/og:url is always
// the normal site /deploy.
import {SITE_OG_IMAGE_PATH,SHARE_CARD_WIDTH,SHARE_CARD_HEIGHT} from "./puppyShareCard.js";
const SITE_URL = "https://puppy-clicker.vercel.app";

export const DEPLOY_METADATA = Object.freeze({
  title: "Deployment Status | Puppy Clicker",
  description: "See which Puppy Clicker build is live right now — production environment, branch, and current commit.",
  ogDescription: "Live build info for Puppy Clicker. Check the current production deployment at a glance.",
  url: SITE_URL + "/deploy",
  // Same site OG card every other page references (index.html, pageMetadata.js).
  image: SITE_URL + SITE_OG_IMAGE_PATH,
  imageWidth: SHARE_CARD_WIDTH,
  imageHeight: SHARE_CARD_HEIGHT,
  imageAlt: "Puppy Clicker logo",
  robots: "noindex, nofollow",
});

// Link-preview and search crawlers only. Human browsers, fetch/XHR
// (the update checker polls /deploy) and uptime checks never match,
// so they keep getting the exact same JSON as before.
const CRAWLER_PATTERN = /Discordbot|Twitterbot|facebookexternalhit|Facebot|meta-externalagent|Slackbot|Slack-ImgProxy|LinkedInBot|WhatsApp|TelegramBot|Googlebot|Google-InspectionTool|Bingbot|bingpreview|msnbot|DuckDuckBot|YandexBot|Baiduspider|Applebot|Pinterestbot|redditbot|SkypeUriPreview|Embedly|Iframely|vkShare|Mastodon/i;

export function isLinkPreviewCrawler(userAgent) {
  return CRAWLER_PATTERN.test(String(userAgent ?? ""));
}

function escapeHtml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// Minimal HTML document for crawlers: metadata head + the same JSON
// payload a human gets, escaped inside <pre>.
export function deployMetadataHtml(payload) {
  const meta = DEPLOY_METADATA;
  const json = escapeHtml(JSON.stringify(payload, null, 2));
  return "<!DOCTYPE html>\n"
    + "<html lang=\"en\">\n"
    + "  <head>\n"
    + "    <meta charset=\"UTF-8\" />\n"
    + "    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\" />\n"
    + "    <meta name=\"referrer\" content=\"no-referrer\" />\n"
    + "    <meta name=\"theme-color\" content=\"#0A0C12\" />\n"
    + "    <title>" + escapeHtml(meta.title) + "</title>\n"
    + "    <meta name=\"description\" content=\"" + escapeHtml(meta.description) + "\" />\n"
    + "    <meta name=\"robots\" content=\"" + escapeHtml(meta.robots) + "\" />\n"
    + "    <link rel=\"canonical\" href=\"" + escapeHtml(meta.url) + "\" />\n"
    + "    <meta property=\"og:type\" content=\"website\" />\n"
    + "    <meta property=\"og:site_name\" content=\"Puppy Clicker\" />\n"
    + "    <meta property=\"og:title\" content=\"" + escapeHtml(meta.title) + "\" />\n"
    + "    <meta property=\"og:description\" content=\"" + escapeHtml(meta.ogDescription) + "\" />\n"
    + "    <meta property=\"og:url\" content=\"" + escapeHtml(meta.url) + "\" />\n"
    + "    <meta property=\"og:image\" content=\"" + escapeHtml(meta.image) + "\" />\n"
    + "    <meta property=\"og:image:secure_url\" content=\"" + escapeHtml(meta.image) + "\" />\n"
    + "    <meta property=\"og:image:type\" content=\"image/png\" />\n"
    + "    <meta property=\"og:image:width\" content=\"" + meta.imageWidth + "\" />\n"
    + "    <meta property=\"og:image:height\" content=\"" + meta.imageHeight + "\" />\n"
    + "    <meta property=\"og:image:alt\" content=\"" + escapeHtml(meta.imageAlt) + "\" />\n"
    + "    <meta name=\"twitter:card\" content=\"summary_large_image\" />\n"
    + "    <meta name=\"twitter:title\" content=\"" + escapeHtml(meta.title) + "\" />\n"
    + "    <meta name=\"twitter:description\" content=\"" + escapeHtml(meta.ogDescription) + "\" />\n"
    + "    <meta name=\"twitter:image\" content=\"" + escapeHtml(meta.image) + "\" />\n"
    + "    <meta name=\"twitter:image:alt\" content=\"" + escapeHtml(meta.imageAlt) + "\" />\n"
    + "    <link rel=\"icon\" type=\"image/png\" href=\"/assets/logos/puppy_clicker.png\" />\n"
    + "  </head>\n"
    + "  <body>\n"
    + "    <h1>" + escapeHtml(meta.title) + "</h1>\n"
    + "    <p>" + escapeHtml(meta.ogDescription)
    + " <a href=\"" + SITE_URL + "/play\">Play Puppy Clicker</a></p>\n"
    + "    <pre>" + json + "</pre>\n"
    + "  </body>\n"
    + "</html>\n";
}
