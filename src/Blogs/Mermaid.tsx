import { useEffect, useId, useRef, useState } from "react";
import type { MermaidConfig } from "mermaid";

type MermaidApi = (typeof import("mermaid"))["default"];

let mermaidLoader: Promise<MermaidApi> | null = null;
let renderCounter = 0;

const MERMAID_CONFIG: MermaidConfig = {
  startOnLoad: false,
  securityLevel: "strict",
  theme: "base",
  fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
  themeVariables: {
    darkMode: true,
    background: "#0e0e11",
    mainBkg: "#1b1b1f",
    primaryColor: "#1b1b1f",
    primaryTextColor: "#e4e4e7",
    primaryBorderColor: "#d98a2b",
    secondaryColor: "#141417",
    secondaryTextColor: "#e4e4e7",
    secondaryBorderColor: "#3f3f46",
    tertiaryColor: "#0e0e11",
    tertiaryTextColor: "#e4e4e7",
    tertiaryBorderColor: "#3f3f46",
    textColor: "#e4e4e7",
    titleColor: "#ffffff",
    lineColor: "#9a9aa3",
    nodeBorder: "#d98a2b",
    clusterBkg: "#141417",
    clusterBorder: "#3f3f46",
    edgeLabelBackground: "#0e0e11",
    actorBkg: "#1b1b1f",
    actorBorder: "#d98a2b",
    actorTextColor: "#e4e4e7",
    actorLineColor: "#52525b",
    signalColor: "#a1a1aa",
    signalTextColor: "#d4d4d8",
    labelBoxBkgColor: "#141417",
    labelBoxBorderColor: "#3f3f46",
    labelTextColor: "#e4e4e7",
    loopTextColor: "#d4d4d8",
    noteBkgColor: "#1b1b1f",
    noteBorderColor: "#d98a2b",
    noteTextColor: "#e4e4e7",
    activationBkgColor: "#26262b",
    activationBorderColor: "#d98a2b",
    sequenceNumberColor: "#0a0a0c",
    fontSize: "14px",
  },
  flowchart: {
    useMaxWidth: false,
    curve: "basis",
    padding: 16,
    nodeSpacing: 40,
    rankSpacing: 48,
  },
  sequence: {
    useMaxWidth: false,
    wrap: true,
    actorMargin: 48,
    messageMargin: 34,
  },
};

function loadMermaid(): Promise<MermaidApi> {
  if (!mermaidLoader) {
    mermaidLoader = import("mermaid").then((module) => {
      const mermaid = module.default;
      mermaid.initialize(MERMAID_CONFIG);
      return mermaid;
    });
  }
  return mermaidLoader;
}

export function MermaidDiagram({ code }: { code: string }) {
  const reactId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [svg, setSvg] = useState("");
  const [isWide, setIsWide] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const update = () => setWidth(Math.floor(el.getBoundingClientRect().width));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (width <= 0) return;
    let cancelled = false;

    loadMermaid()
      .then((mermaid) => {
        const id = `mermaid-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}-${++renderCounter}`;
        // Let Mermaid adapt the layout (spacing, direction) to the column width
        // instead of scaling a wide drawing down to tiny text.
        return mermaid.render(id, code, { availableWidth: width });
      })
      .then((result) => {
        if (cancelled) return;
        setFailed(false);
        setIsWide(result.width > width * 1.4);
        setSvg(result.svg);
      })
      .catch((error: unknown) => {
        console.error("Mermaid diagram failed to render", error);
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [code, reactId, width]);

  if (failed) {
    return (
      <div className="my-6 overflow-hidden rounded-lg border border-[#26262b] bg-[#0e0e11] first:mt-0 last:mb-0">
        <div className="border-b border-[#26262b] bg-[#141417] px-4 py-2 font-mono text-[11px] text-zinc-400">
          diagram failed to render
        </div>
        <pre className="scrollbar-none overflow-x-auto p-4 font-mono text-[13px] leading-6 text-zinc-300">
          <code>{code}</code>
        </pre>
      </div>
    );
  }

  return (
    <figure className="my-7 overflow-hidden rounded-lg border border-[#26262b] bg-[#0e0e11] first:mt-0 last:mb-0">
      <div className="flex items-center justify-between border-b border-[#26262b] bg-[#141417] px-4 py-2">
        <span className="font-mono text-[11px] tracking-wide text-zinc-400">diagram</span>
      </div>
      <div
        className={`mermaid-diagram scrollbar-none overflow-x-auto p-4 md:p-6${isWide ? " is-wide" : ""}`}
      >
        <div ref={boxRef} className="min-w-0">
          {svg ? (
            <div dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <div
              className="flex min-h-32 items-center justify-center font-mono text-xs text-zinc-400"
              aria-busy="true"
            >
              Rendering diagram…
            </div>
          )}
        </div>
      </div>
    </figure>
  );
}
