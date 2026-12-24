import { Children, isValidElement, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";
import "highlight.js/styles/github-dark-dimmed.css";
import { MermaidDiagram } from "./Mermaid.tsx";

function extractText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return extractText(node.props.children);
  return "";
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeout.current) clearTimeout(timeout.current);
    };
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timeout.current) clearTimeout(timeout.current);
      timeout.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard can be unavailable (e.g. insecure context); fail quietly.
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Code copied" : "Copy code"}
      className="flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-0.5 font-mono text-[11px] text-zinc-400 transition-colors hover:bg-[#212125] hover:text-white"
    >
      {copied ? <Check size={13} className="text-[#d98a2b]" /> : <Copy size={13} />}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const elements = Children.toArray(children);
  const codeElement = elements.find(isValidElement) as
    | ReactElement<{ className?: string; children?: ReactNode }>
    | undefined;
  const className = codeElement?.props.className ?? "";
  const language = className.match(/language-([\w-]+)/)?.[1] ?? "code";
  const codeChildren = codeElement?.props.children ?? children;
  const rawText = extractText(codeChildren).replace(/\n$/, "");

  if (language === "mermaid") {
    return <MermaidDiagram code={rawText} />;
  }

  return (
    <div className="group my-6 overflow-hidden rounded-lg border border-[#26262b] bg-[#0e0e11] first:mt-0 last:mb-0">
      <div className="flex items-center justify-between gap-3 border-b border-[#26262b] bg-[#141417] px-4 py-2">
        <span className="font-mono text-[11px] tracking-wide text-zinc-400">{language}</span>
        <CopyButton text={rawText} />
      </div>
      <pre className="scrollbar-none overflow-x-auto p-4 font-mono text-[13px] leading-6 text-zinc-200">
        <code className={className}>{codeChildren}</code>
      </pre>
    </div>
  );
}

function HeadingAnchor({ id }: { id?: string }) {
  if (!id) return null;
  return (
    <a
      href={`#${id}`}
      aria-label="Link to this section"
      className="ml-2 font-normal text-zinc-400 no-underline opacity-0 transition-opacity hover:text-[#d98a2b] focus-visible:opacity-100 group-hover:opacity-100"
    >
      #
    </a>
  );
}

type HeadingProps = { id?: string; children?: ReactNode; className?: string };

export function Markdown({ source }: { source: string }) {
  return (
    <div className="blog-prose font-sans text-[17px] leading-[1.8] text-zinc-300">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[
          rehypeRaw,
          rehypeSanitize,
          [rehypeHighlight, { ignoreMissing: true, detect: false }],
          rehypeSlug,
        ]}
        components={{
          p: ({ children }) => <p className="mb-5 last:mb-0">{children}</p>,
          strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
          em: ({ children }) => <em className="italic text-zinc-200">{children}</em>,
          img: (props) => {
            const { node, ...imageProps } = props;
            void node;
            return (
              <img
                {...imageProps}
                loading="lazy"
                decoding="async"
                className="my-6 h-auto max-w-full rounded-lg border border-[#26262b]"
              />
            );
          },
          a: ({ children, href }) => {
            const isExternal = !!href && /^(https?:)?\/\//.test(href);
            return (
              <a
                href={href}
                {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="text-[#e09a3e] underline decoration-[#d98a2b]/50 underline-offset-4 transition-colors hover:decoration-[#d98a2b]"
              >
                {children}
              </a>
            );
          },
          ul: ({ children }) => (
            <ul className="mb-5 list-disc space-y-1.5 pl-5 marker:text-[#d98a2b] last:mb-0">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-5 list-decimal space-y-1.5 pl-5 marker:text-[#d98a2b] last:mb-0">{children}</ol>
          ),
          li: ({ children }) => <li className="pl-1 leading-[1.75]">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-5 rounded-r-md border-l-2 border-[#d98a2b] bg-[#141417] px-4 py-1 text-zinc-300 italic">
              {children}
            </blockquote>
          ),
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          h1: ({ id, children }: HeadingProps) => (
            <h1
              id={id}
              className="group mt-10 mb-4 scroll-mt-24 text-2xl font-semibold tracking-tight text-white first:mt-0 md:text-3xl"
            >
              {children}
              <HeadingAnchor id={id} />
            </h1>
          ),
          h2: ({ id, children }: HeadingProps) => (
            <h2
              id={id}
              className="group mt-10 mb-3 scroll-mt-24 border-b border-[#1f1f24] pb-2 text-xl font-semibold tracking-tight text-white first:mt-0 md:text-2xl"
            >
              {children}
              <HeadingAnchor id={id} />
            </h2>
          ),
          h3: ({ id, children }: HeadingProps) => (
            <h3
              id={id}
              className="group mt-8 mb-2 scroll-mt-24 text-lg font-semibold tracking-tight text-white first:mt-0"
            >
              {children}
              <HeadingAnchor id={id} />
            </h3>
          ),
          h4: ({ id, children }: HeadingProps) => (
            <h4
              id={id}
              className="group mt-6 mb-2 scroll-mt-24 text-base font-semibold text-white first:mt-0"
            >
              {children}
              <HeadingAnchor id={id} />
            </h4>
          ),
          h5: ({ id, children }: HeadingProps) => (
            <h5
              id={id}
              className="group mt-6 mb-2 scroll-mt-24 text-sm font-semibold text-zinc-100 first:mt-0"
            >
              {children}
              <HeadingAnchor id={id} />
            </h5>
          ),
          h6: ({ id, children }: HeadingProps) => (
            <h6
              id={id}
              className="group mt-6 mb-2 scroll-mt-24 text-xs font-semibold tracking-wide text-zinc-200 uppercase first:mt-0"
            >
              {children}
              <HeadingAnchor id={id} />
            </h6>
          ),
          hr: () => <hr className="my-10 border-[#26262b]" />,
          table: ({ children }) => (
            <div className="scrollbar-none my-6 overflow-x-auto rounded-lg border border-[#26262b]">
              <table className="w-full border-collapse text-left text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-[#26262b] bg-[#141417] px-3 py-2.5 font-semibold whitespace-nowrap text-white">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-[#1f1f24] px-3 py-2.5 align-top text-zinc-300">
              {children}
            </td>
          ),
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
