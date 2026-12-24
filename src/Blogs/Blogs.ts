import GithubSlugger from "github-slugger";

export interface Post {
  id: number;
  title: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
  description: string;
  tags: string[];
  readingTime: number;
  content: string;
}

export interface Heading {
  id: string;
  text: string;
  level: number;
}

export function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

interface Frontmatter {
  title: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
  description: string;
  tags: string;
}

function parseTags(value: string): string[] {
  let raw = value.trim();
  if (raw.startsWith("[") && raw.endsWith("]")) {
    raw = raw.slice(1, -1);
  }
  return raw
    .split(",")
    .map((tag) => tag.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
}

function parseFrontmatter(raw: string): { data: Frontmatter; content: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error("Missing YAML frontmatter in blog markdown file");
  }

  const data: Partial<Record<keyof Frontmatter, string>> = {};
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
    data[pair[1] as keyof Frontmatter] = value;
  }

  return {
    data: {
      title: data.title ?? "",
      slug: data.slug ?? slugify(data.title ?? ""),
      createdAt: data.createdAt ?? "",
      updatedAt: data.updatedAt ?? "",
      description: data.description ?? "",
      tags: data.tags ?? "",
    },
    content: match[2],
  };
}

function stripMarkdown(markdown: string): string {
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

function deriveDescription(content: string): string {
  const plain = stripMarkdown(content);
  if (plain.length <= 165) return plain;
  const cut = plain.slice(0, 165);
  return `${cut.slice(0, cut.lastIndexOf(" ")).trim()}…`;
}

function estimateReadingTime(content: string): number {
  const words = stripMarkdown(content).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

/**
 * Extracts headings for a table of contents. IDs are produced with the same
 * slugger `rehype-slug` uses so in-page anchors stay in sync.
 */
export function extractHeadings(content: string): Heading[] {
  const slugger = new GithubSlugger();
  const headings: Heading[] = [];
  let inCodeBlock = false;

  for (const line of content.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const match = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (!match) continue;

    const level = match[1].length;
    const text = match[2]
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/<[^>]+>/g, "")
      .replace(/[*_`~]/g, "")
      .trim();
    const id = slugger.slug(text);
    if (level === 2 || level === 3) {
      headings.push({ id, text, level });
    }
  }

  return headings;
}

const modules = import.meta.glob("../content/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export const POSTS: Post[] = Object.entries(modules)
  .map(([, raw], index) => {
    const { data, content } = parseFrontmatter(raw);
    const trimmed = content.trim();
    return {
      id: index + 1,
      title: data.title,
      slug: data.slug,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      description: data.description || deriveDescription(trimmed),
      tags: parseTags(data.tags),
      readingTime: estimateReadingTime(trimmed),
      content: trimmed,
    };
  })
  .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
