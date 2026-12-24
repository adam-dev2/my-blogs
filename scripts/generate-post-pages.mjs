import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const contentDir = path.join(root, "src", "content");
const distDir = path.join(root, "dist");
const SITE_URL = "https://blogs.adamhq.site";
const SITE_DESCRIPTION =
  "Adam Durwaish — Backend Engineer. Notes and devlogs on git internals, MCP servers, security, search and systems engineering.";

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) throw new Error("Missing YAML frontmatter");
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = line.match(/^\s*([A-Za-z][A-Za-z0-9]*)\s*:\s*(.*)$/);
    if (!pair) continue;
    let value = pair[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    data[pair[1]] = value;
  }
  return { data, content: match[2].trim() };
}

function stripMarkdown(markdown) {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+.*$/gm, " ")
    .replace(/^[>\-*+]\s+/gm, " ")
    .replace(/^\d+\.\s+/gm, " ")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function deriveDescription(content) {
  const plain = stripMarkdown(content);
  if (plain.length <= 165) return plain;
  const cut = plain.slice(0, 165);
  return `${cut.slice(0, cut.lastIndexOf(" ")).trim()}…`;
}

function replaceMeta(html, attr, key, content) {
  const tag = `<meta ${attr}="${key}" content="${escapeHtml(content)}" />`;
  const re = new RegExp(`<meta\\s+${attr}="${escapeRegExp(key)}"[^>]*>`);
  if (re.test(html)) return html.replace(re, tag);
  return html.replace("</head>", `    ${tag}\n  </head>`);
}

function buildPostHtml(baseHtml, post) {
  const title = `${post.title} | Adam`;
  const url = `${SITE_URL}/posts/${post.slug}`;
  let html = baseHtml;

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(
    /<link\s+rel="canonical"[^>]*>/,
    `<link rel="canonical" href="${escapeHtml(url)}" />`
  );

  html = replaceMeta(html, "name", "description", post.description);
  html = replaceMeta(html, "property", "og:type", "article");
  html = replaceMeta(html, "property", "og:title", title);
  html = replaceMeta(html, "property", "og:description", post.description);
  html = replaceMeta(html, "property", "og:url", url);
  html = replaceMeta(html, "name", "twitter:title", title);
  html = replaceMeta(html, "name", "twitter:description", post.description);

  const extraMeta = [
    `<meta property="article:published_time" content="${escapeHtml(post.createdAt)}" />`,
    `<meta property="article:modified_time" content="${escapeHtml(post.updatedAt)}" />`,
    ...post.tags.map((tag) => `<meta property="article:tag" content="${escapeHtml(tag)}" />`),
  ].join("\n    ");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.createdAt,
    dateModified: post.updatedAt,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    image: `${SITE_URL}/og-image.png`,
    author: { "@type": "Person", name: "Adam Durwaish", url: "https://adamhq.site" },
    publisher: { "@type": "Person", name: "Adam Durwaish", url: "https://adamhq.site" },
    keywords: post.tags.join(", "),
  };

  const headInjection = `    ${extraMeta}\n    <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>\n  </head>`;
  html = html.replace("</head>", headInjection);

  return html;
}

function buildSitemap(posts) {
  const urls = [
    `  <url>\n    <loc>${SITE_URL}/</loc>\n    <lastmod>${posts[0]?.updatedAt ?? ""}</lastmod>\n  </url>`,
    ...posts.map(
      (post) =>
        `  <url>\n    <loc>${SITE_URL}/posts/${post.slug}</loc>\n    <lastmod>${post.updatedAt}</lastmod>\n  </url>`
    ),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

async function main() {
  const baseHtml = await readFile(path.join(distDir, "index.html"), "utf8");
  const files = (await readdir(contentDir)).filter((file) => file.endsWith(".md"));

  const posts = [];
  for (const file of files) {
    const raw = await readFile(path.join(contentDir, file), "utf8");
    const { data, content } = parseFrontmatter(raw);
    const title = data.title ?? "";
    const slug = data.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    const tags = (data.tags ?? "")
      .trim()
      .replace(/^\[|\]$/g, "")
      .split(",")
      .map((tag) => tag.trim().replace(/^["']|["']$/g, ""))
      .filter(Boolean);
    posts.push({
      title,
      slug,
      createdAt: data.createdAt ?? "",
      updatedAt: data.updatedAt ?? data.createdAt ?? "",
      description: data.description || deriveDescription(content),
      tags,
    });
  }

  posts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  for (const post of posts) {
    const dir = path.join(distDir, "posts", post.slug);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "index.html"), buildPostHtml(baseHtml, post), "utf8");
  }

  await writeFile(path.join(distDir, "sitemap.xml"), buildSitemap(posts), "utf8");

  console.log(`Generated ${posts.length} post pages + sitemap.xml`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
