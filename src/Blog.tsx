import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Share2 } from "lucide-react";
import { POSTS, extractHeadings, type Post } from "./Blogs/Blogs.ts";
import { Markdown } from "./Blogs/Markdown.tsx";

const SITE_URL = "https://blogs.adamhq.site";
const SITE_DESCRIPTION =
  "Adam Durwaish — Backend Engineer. Notes and devlogs on git internals, MCP servers, security, search and systems engineering.";

type Route = { name: "home" } | { name: "post"; slug: string } | { name: "notFound" };

const POST_PREFIX = "/posts/";
const scrollPositions = new Map<string, number>();

function locationKey(): string {
  return window.location.pathname + window.location.search;
}

function readRoute(): Route {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";

  if (path === "/" || path === "/index.html") {
    return { name: "home" };
  }

  if (path.startsWith(POST_PREFIX)) {
    const slug = decodeURIComponent(path.slice(POST_PREFIX.length));
    if (slug && !slug.includes("/") && POSTS.some((post) => post.slug === slug)) {
      return { name: "post", slug };
    }
  }

  return { name: "notFound" };
}

/** Old links used `#/slug`. Send them to the real post URL. */
function migrateLegacyHash() {
  const hash = window.location.hash;
  if (!hash.startsWith("#/")) return;

  const slug = hash.slice(2).replace(/^\/+|\/+$/g, "");
  const target = slug ? `/posts/${encodeURIComponent(slug)}` : "/";
  window.history.replaceState(null, "", target + window.location.search);
}

function formatDate(value: string): string {
  // Dates are stored as YYYY-MM-DD. Parse them as local dates so readers in
  // western timezones don't see the previous day.
  const [year, month, day] = value.split("-").map(Number);
  const date = year && month && day ? new Date(year, month - 1, day) : new Date(value);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function hasBeenUpdated(post: Post): boolean {
  return post.updatedAt !== post.createdAt;
}

function setMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function applyPageMeta({
  title,
  description,
  path,
  type,
}: {
  title: string;
  description: string;
  path: string;
  type: "website" | "article";
}) {
  const url = `${SITE_URL}${path}`;
  document.title = title;

  setCanonical(path === "/" ? `${SITE_URL}/` : url);
  setMeta("name", "description", description);
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta("property", "og:url", url);
  setMeta("property", "og:type", type);
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);
}

const NavigateContext = createContext<(to: string, opts?: { replace?: boolean }) => void>(() => {});

function Link({
  to,
  children,
  className,
  onClick,
  ariaLabel,
}: {
  to: string;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  ariaLabel?: string;
}) {
  const navigate = useContext(NavigateContext);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.();
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    navigate(to);
  };

  return (
    <a href={to} onClick={handleClick} className={className} aria-label={ariaLabel}>
      {children}
    </a>
  );
}

function ShareButton({ post }: { post: Post }) {
  const [copied, setCopied] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeout.current) clearTimeout(timeout.current);
    };
  }, []);

  const share = async () => {
    const url = `${window.location.origin}/posts/${post.slug}`;
    const data = { title: post.title, text: post.description, url };

    if (typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare(data))) {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        if ((error as DOMException).name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (timeout.current) clearTimeout(timeout.current);
      timeout.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this link:", url);
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      aria-label={copied ? "Link copied to clipboard" : "Share this post"}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#26262b] bg-[#141417] px-3 py-1.5 font-mono text-xs text-zinc-300 transition-colors hover:border-[#d98a2b] hover:text-white"
    >
      {copied ? <Check size={14} className="text-[#d98a2b]" /> : <Share2 size={14} />}
      <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}

function SiteHeader({ post }: { post: Post | null }) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#1f1f24] bg-[#0a0a0c]/85 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-6">
        <Link
          to="/"
          className="group flex items-center gap-1.5 font-mono text-sm"
          ariaLabel="Adam's blogs home"
        >
          <span className="text-[#d98a2b]">~/</span>
          <span className="text-white transition-colors group-hover:text-zinc-300">blogs</span>
        </Link>

        <nav className="flex items-center gap-2" aria-label="Site navigation">
          {post ? (
            <>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-mono text-xs text-zinc-300 transition-colors hover:text-white"
              >
                <ArrowLeft size={14} />
                All posts
              </Link>
              <ShareButton post={post} />
            </>
          ) : (
            <a
              href="https://adamhq.site"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Visit my portfolio at adamhq.site"
              className="group inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-mono text-xs text-zinc-300 transition-colors hover:text-white"
            >
              portfolio
              <ArrowUpRight
                size={14}
                className="text-[#d98a2b] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-[#1f1f24]">
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-between gap-1.5 px-6 py-6 font-mono text-xs text-zinc-400 sm:flex-row">
        <span>© {new Date().getFullYear()} Adam</span>
        <a
          href="https://adamhq.site"
          target="_blank"
          rel="noopener noreferrer"
          className="transition-colors hover:text-white"
        >
          adamhq.site
        </a>
      </div>
    </footer>
  );
}

function PostCard({ post, index }: { post: Post; index: number }) {
  return (
    <li>
      <Link
        to={`/posts/${post.slug}`}
        className="group block rounded-xl border border-[#26262b] bg-[#141417] p-5 transition-colors hover:border-[#d98a2b]/60 hover:bg-[#17171b] sm:p-6"
      >
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="text-lg font-semibold tracking-tight text-white transition-colors group-hover:text-[#f0b15c]">
            {post.title}
          </h3>
          <span
            aria-hidden="true"
            className="hidden shrink-0 font-mono text-[11px] text-zinc-400 sm:block"
          >
            {String(index + 1).padStart(2, "0")}
          </span>
        </div>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-400">{post.description}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-zinc-400">
          <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>
          <span aria-hidden="true">·</span>
          <span>{post.readingTime} min read</span>
          {post.tags.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-zinc-400">{post.tags.map((tag) => `#${tag}`).join(" ")}</span>
            </>
          )}
        </div>
      </Link>
    </li>
  );
}

function HomePage() {
  return (
    <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-6 pt-12 pb-20">
      <section className="border-b border-[#1f1f24] pb-8">
        <p className="font-mono text-xs text-[#d98a2b]">~/blogs</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white md:text-4xl">
          Adam
        </h1>
        <p className="mt-3 max-w-xl leading-relaxed text-zinc-400">
          Backend engineer. Notes and devlogs on git internals, MCP servers, security, search and
          systems engineering.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3 font-mono text-xs text-zinc-400">
          <a
            href="https://adamhq.site"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 transition-colors hover:text-white"
          >
            portfolio
            <ArrowUpRight size={13} className="text-[#d98a2b]" />
          </a>
          <span aria-hidden="true">·</span>
          <span>
            {POSTS.length} {POSTS.length === 1 ? "note" : "notes"}
          </span>
        </div>
      </section>

      <section className="mt-8" aria-labelledby="writing-heading">
        <div className="mb-4 flex items-baseline justify-between">
          <h2
            id="writing-heading"
            className="font-mono text-xs tracking-wider text-zinc-400 uppercase"
          >
            Writing
          </h2>
          <p className="font-mono text-[11px] text-zinc-400">newest first</p>
        </div>
        <ul className="space-y-4">
          {POSTS.map((post, index) => (
            <PostCard key={post.id} post={post} index={index} />
          ))}
        </ul>
      </section>
    </main>
  );
}

function TableOfContents({
  headings,
  className,
}: {
  headings: { id: string; text: string; level: number }[];
  className?: string;
}) {
  return (
    <nav aria-label="Table of contents" className={className}>
      <p className="font-mono text-[11px] tracking-wider text-zinc-400 uppercase">On this page</p>
      <ul className="mt-3 space-y-2 border-l border-[#26262b] text-sm">
        {headings.map((heading) => (
          <li key={heading.id} className={heading.level === 3 ? "pl-6" : "pl-3"}>
            <a
              href={`#${heading.id}`}
              className="-ml-px block border-l border-transparent pl-3 leading-snug text-zinc-400 transition-colors hover:border-[#d98a2b] hover:text-[#e09a3e]"
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function PostFooterNav({ post }: { post: Post }) {
  const index = POSTS.findIndex((item) => item.id === post.id);
  const newer = index > 0 ? POSTS[index - 1] : null;
  const older = index >= 0 && index < POSTS.length - 1 ? POSTS[index + 1] : null;

  if (!newer && !older) return null;

  return (
    <nav aria-label="More posts" className="mt-16 border-t border-[#1f1f24] pt-8">
      <div className="grid gap-4 sm:grid-cols-2">
        {older ? (
          <Link
            to={`/posts/${older.slug}`}
            className="group rounded-xl border border-[#26262b] bg-[#141417] p-4 transition-colors hover:border-[#d98a2b]/60"
          >
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-wider text-zinc-400 uppercase">
              <ArrowLeft size={13} className="text-[#d98a2b]" />
              Older
            </span>
            <span className="mt-2 block font-medium text-white transition-colors group-hover:text-[#f0b15c]">
              {older.title}
            </span>
          </Link>
        ) : (
          <span aria-hidden="true" />
        )}
        {newer && (
          <Link
            to={`/posts/${newer.slug}`}
            className="group rounded-xl border border-[#26262b] bg-[#141417] p-4 text-right transition-colors hover:border-[#d98a2b]/60 sm:col-start-2"
          >
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-wider text-zinc-400 uppercase">
              Newer
              <ArrowRight size={13} className="text-[#d98a2b]" />
            </span>
            <span className="mt-2 block font-medium text-white transition-colors group-hover:text-[#f0b15c]">
              {newer.title}
            </span>
          </Link>
        )}
      </div>
    </nav>
  );
}

function PostPage({ post }: { post: Post }) {
  const headings = extractHeadings(post.content);
  const hasToc = headings.length >= 2;

  return (
    <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-6 pt-10 pb-20 md:pt-14">
      <div className={hasToc ? "xl:grid xl:grid-cols-[minmax(0,1fr)_13rem] xl:gap-14" : ""}>
        <div className={hasToc ? "min-w-0 max-w-[68ch]" : "mx-auto min-w-0 max-w-[68ch]"}>
          <article>
            <header className="mb-8 border-b border-[#1f1f24] pb-6">
              {post.tags.length > 0 && (
                <div className="mb-4 flex flex-wrap gap-2">
                  {post.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded border border-[#26262b] bg-[#141417] px-2 py-0.5 font-mono text-[11px] text-zinc-400"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl md:leading-tight">
                {post.title}
              </h1>
              <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-zinc-400">
                <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>
                {hasBeenUpdated(post) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Updated {formatDate(post.updatedAt)}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{post.readingTime} min read</span>
              </div>
            </header>

            {hasToc && (
              <details className="mb-8 rounded-lg border border-[#26262b] bg-[#141417] p-4 xl:hidden">
                <summary className="cursor-pointer font-mono text-xs tracking-wider text-zinc-300 uppercase">
                  On this page
                </summary>
                <ul className="mt-3 space-y-2 text-sm">
                  {headings.map((heading) => (
                    <li key={heading.id} className={heading.level === 3 ? "pl-4" : ""}>
                      <a
                        href={`#${heading.id}`}
                        className="text-zinc-400 transition-colors hover:text-[#e09a3e]"
                      >
                        {heading.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <Markdown source={post.content} />
          </article>

          <PostFooterNav post={post} />
        </div>

        {hasToc && (
          <aside className="hidden xl:block">
            <TableOfContents
              headings={headings}
              className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto pb-4"
            />
          </aside>
        )}
      </div>
    </main>
  );
}

function NotFoundPage() {
  return (
    <main id="main-content" className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <p className="font-mono text-xs tracking-wider text-[#d98a2b] uppercase">404</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">Post not found</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-zinc-400">
        That link doesn't match any published post. It may have been renamed or never existed.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-2 rounded-md border border-[#26262b] bg-[#141417] px-4 py-2 font-mono text-xs text-zinc-200 transition-colors hover:border-[#d98a2b] hover:text-white"
      >
        <ArrowLeft size={14} />
        Back to all posts
      </Link>
    </main>
  );
}

export default function Blog() {
  const [route, setRoute] = useState<Route>(() => {
    migrateLegacyHash();
    return readRoute();
  });

  const activeKey = useRef(locationKey());
  const pendingScroll = useRef<number | null>(null);
  const isFirstRender = useRef(true);

  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    if (to === locationKey()) return;
    scrollPositions.set(activeKey.current, window.scrollY);
    pendingScroll.current = 0;
    if (opts?.replace) {
      window.history.replaceState(null, "", to);
    } else {
      window.history.pushState(null, "", to);
    }
    setRoute(readRoute());
  }, []);

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    const onPopState = () => {
      migrateLegacyHash();
      const nextKey = locationKey();
      // Heading-anchor navigation only changes the hash; leave the scroll alone.
      if (nextKey === activeKey.current) return;
      scrollPositions.set(activeKey.current, window.scrollY);
      pendingScroll.current = scrollPositions.get(nextKey) ?? 0;
      setRoute(readRoute());
    };

    const onHashChange = () => {
      if (!window.location.hash.startsWith("#/")) return;
      migrateLegacyHash();
      pendingScroll.current = 0;
      setRoute(readRoute());
    };

    window.addEventListener("popstate", onPopState);
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  useEffect(() => {
    activeKey.current = locationKey();

    if (isFirstRender.current) {
      isFirstRender.current = false;
      const hash = window.location.hash;
      if (hash && !hash.startsWith("#/")) {
        const id = decodeURIComponent(hash.slice(1));
        requestAnimationFrame(() => {
          document.getElementById(id)?.scrollIntoView();
        });
      }
      return;
    }

    const y = pendingScroll.current ?? 0;
    pendingScroll.current = null;
    requestAnimationFrame(() => window.scrollTo(0, y));
  }, [route]);

  useEffect(() => {
    if (route.name === "post") {
      const post = POSTS.find((item) => item.slug === route.slug);
      if (post) {
        applyPageMeta({
          title: `${post.title} | Adam`,
          description: post.description,
          path: `/posts/${post.slug}`,
          type: "article",
        });
        return;
      }
    }

    if (route.name === "home") {
      applyPageMeta({
        title: "Adam | Backend Engineer | Blogs",
        description: SITE_DESCRIPTION,
        path: "/",
        type: "website",
      });
      return;
    }

    applyPageMeta({
      title: "Post not found | Adam",
      description: SITE_DESCRIPTION,
      path: window.location.pathname,
      type: "website",
    });
  }, [route]);

  const post = route.name === "post" ? (POSTS.find((item) => item.slug === route.slug) ?? null) : null;

  return (
    <NavigateContext.Provider value={navigate}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:border focus:border-[#d98a2b] focus:bg-[#141417] focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:text-white"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh w-full flex-col bg-[#0a0a0c] bg-grid-pattern font-sans text-white">
        <SiteHeader post={post} />
        {route.name === "post" && post ? (
          <PostPage post={post} />
        ) : route.name === "home" ? (
          <HomePage />
        ) : (
          <NotFoundPage />
        )}
        <SiteFooter />
      </div>
    </NavigateContext.Provider>
  );
}
