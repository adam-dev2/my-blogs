# Adam | Backend Engineer | Blogs

Personal blog and devlog site for [Adam](https://adamhq.site) — notes on git internals, MCP servers, security, search and systems engineering. Live at [blogs.adamhq.site](https://blogs.adamhq.site).

## Stack

- [React 19](https://react.dev) + [TypeScript](https://www.typescriptlang.org)
- [Vite 8](https://vite.dev) for tooling
- [Tailwind CSS v4](https://tailwindcss.com)
- [lucide-react](https://lucide.dev) for icons
- [react-markdown](https://github.com/remarkjs/react-markdown) with `remark-gfm`, `rehype-highlight`, `rehype-slug`
- Deployed as a static site on Vercel (no backend)

## Getting started

```bash
# install dependencies
npm install

# start the dev server
npm run dev

# type-check + production build + static post pages
npm run build

# preview the production build
npm run preview

# lint
npm run lint
```

## Adding a post

Posts are plain Markdown files in `src/content/`. Drop a new `*.md` file there — it is picked up automatically via `import.meta.glob` (see `src/Blogs/Blogs.ts`).

Each file must start with YAML frontmatter:

```markdown
---
title: "My post title"
slug: "my-post-title"
createdAt: "2026-07-01"
updatedAt: "2026-07-15"
description: "One sentence shown on the home page and in link previews."
tags: "mcp, security"
---

Your post content in Markdown...
```

| Field         | Required | Notes                                                                 |
| ------------- | -------- | --------------------------------------------------------------------- |
| `title`       | yes      | Shown in the card, article header and page title                      |
| `slug`        | no       | URL path (`/posts/my-post-title`); falls back to a slugified title    |
| `createdAt`   | yes      | ISO date (`YYYY-MM-DD`); used for sorting, newest first               |
| `updatedAt`   | yes      | ISO date; shown only when it differs from `createdAt`                 |
| `description` | no       | Card excerpt and meta description; derived from the post if omitted   |
| `tags`        | no       | Comma-separated list (or `[a, b]`); shown on cards and in the header  |

Reading time is calculated automatically (~200 words per minute).

### Supported Markdown

- Paragraphs, `#`–`######` headings with anchor IDs
- Fenced code blocks with syntax highlighting and a copy button
- ```` ```mermaid ```` fenced blocks rendered as diagrams (loaded on demand)
- Unordered lists, ordered lists, blockquotes, tables
- Inline `code`, **bold**, *italic*, links, images and raw HTML (sanitized)

## Features

- **Clean, shareable URLs** — posts live at `/posts/:slug` using the History API, with a Share button (native share sheet on mobile, copy-link on desktop). Old `#/slug` links redirect automatically.
- **Reading-first layout** — normal page scrolling, a single ~68ch column, auto-generated table of contents on longer posts, and previous/next post navigation.
- **Per-post link previews** — the build generates a static HTML file for every post (`dist/posts/<slug>/index.html`) with its own title, description, canonical URL, Open Graph, Twitter and BlogPosting tags. `vercel.json` rewrites unknown `/posts/*` requests to the SPA.
- **Home page** — intro plus post cards with excerpts, dates, reading times and tags.
- **404 state** — unknown post slugs render a "Post not found" page.
- **SEO extras** — `sitemap.xml` is generated at build time; `robots.txt` points to it; `og-image.png` is the default social card.
- **Accessibility** — skip link, landmarks, visible focus rings, reduced-motion support, and scroll management on navigation.
- **Theme** — dark grid background with a restrained amber terminal accent.

## Project structure

```
src/
├── App.tsx                  # root component
├── Blog.tsx                 # router, layout, home/post/not-found pages, share button
├── Blogs/
│   ├── Blogs.ts             # frontmatter parsing, post loading/sorting, TOC extraction
│   └── Markdown.tsx         # markdown renderer, code blocks, headings
├── content/                 # blog posts (Markdown with frontmatter)
├── main.tsx                 # entry point
└── index.css                # Tailwind, global styles, syntax-highlight overrides
scripts/
└── generate-post-pages.mjs  # builds static per-post HTML + sitemap.xml after vite build
public/
├── og-image.png             # default social preview image
├── robots.txt
└── ...                      # favicon and post images
vercel.json                  # SPA fallback for /posts/*
```

## Deployment

Push to Vercel. The build command is `npm run build`, which runs `tsc -b`, `vite build`, then `scripts/generate-post-pages.mjs`. The output is `dist/`; no server or environment variables are needed.
