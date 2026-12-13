import type { ReactNode } from "react";

export interface DiagramNode {
  id: string;
  label: string;
  sublabel?: string;
  tone?: "default" | "primary" | "accent" | "warning";
  /** Column index (0-based across 3-5 columns in SVG grid) */
  col: number;
  /** Row index (0-based: 0 = primary flow, 1 = exception/audit branch) */
  row?: number;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
  tone?: "default" | "accent" | "warning";
}

export interface ArchitectureDiagramSpec {
  id: string;
  title: string;
  subtitle: string;
  statusTag: string;
  columns: number;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

const BOX_W = 168;
const BOX_H = 72;
const PAD_X = 24;
const PAD_Y = 28;
const GAP_X = 88;
const GAP_Y = 56;

function nodeCoords(node: DiagramNode) {
  const row = node.row ?? 0;
  return {
    x: PAD_X + node.col * (BOX_W + GAP_X),
    y: PAD_Y + row * (BOX_H + GAP_Y),
  };
}

function toneStyles(tone?: DiagramNode["tone"]) {
  switch (tone) {
    case "primary":
      return {
        stroke: "var(--ratvic-primary, #007A74)",
        fill: "var(--ratvic-elevated, #1B232B)",
        tagColor: "var(--ratvic-accent-text, #3DDC97)",
      };
    case "accent":
      return {
        stroke: "var(--ratvic-accent, #3DDC97)",
        fill: "var(--ratvic-elevated, #1B232B)",
        tagColor: "var(--ratvic-accent-text, #3DDC97)",
      };
    case "warning":
      return {
        stroke: "var(--ratvic-warning, #F59E0B)",
        fill: "var(--ratvic-surface, #141A20)",
        tagColor: "var(--ratvic-warning, #F59E0B)",
      };
    default:
      return {
        stroke: "var(--ratvic-border, #26313B)",
        fill: "var(--ratvic-bg, #0B0F14)",
        tagColor: "var(--ratvic-secondary, #94A3B8)",
      };
  }
}

function wrapText(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length <= maxChars) {
      cur = (cur + " " + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

export function ArchitectureDiagram({
  spec,
  footerNote,
}: {
  spec: ArchitectureDiagramSpec;
  footerNote?: ReactNode;
}) {
  const maxRow = Math.max(0, ...spec.nodes.map((n) => n.row ?? 0));
  const svgW = PAD_X * 2 + spec.columns * BOX_W + Math.max(0, spec.columns - 1) * GAP_X;
  const svgH = PAD_Y * 2 + (maxRow + 1) * BOX_H + maxRow * GAP_Y;
  const nodeMap = new Map(spec.nodes.map((n) => [n.id, n]));

  return (
    <div className="border border-[#26313B] bg-[#141A20]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26313B] px-4 py-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#3DDC97]">
            {spec.title}
          </p>
          <p className="mt-0.5 text-xs text-[#94A3B8]">{spec.subtitle}</p>
        </div>
        <span className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#3DDC97]">
          {spec.statusTag}
        </span>
      </div>

      {/* Desktop / Tablet crisp vector diagram */}
      <div className="hidden p-4 sm:block">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="h-auto w-full"
          role="img"
          aria-label={`${spec.title}: ${spec.subtitle}`}
        >
          <defs>
            <marker
              id={`arrow-default-${spec.id}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ratvic-secondary, #94A3B8)" />
            </marker>
            <marker
              id={`arrow-accent-${spec.id}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ratvic-accent-text, #3DDC97)" />
            </marker>
            <marker
              id={`arrow-warning-${spec.id}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ratvic-warning, #F59E0B)" />
            </marker>
          </defs>

          {spec.edges.map((edge, idx) => {
            const fromNode = nodeMap.get(edge.from);
            const toNode = nodeMap.get(edge.to);
            if (!fromNode || !toNode) return null;

            const a = nodeCoords(fromNode);
            const b = nodeCoords(toNode);
            const sameRow = (fromNode.row ?? 0) === (toNode.row ?? 0);
            const sameCol = fromNode.col === toNode.col;

            let d: string;
            let lx: number;
            let ly: number;

            if (sameRow && toNode.col > fromNode.col) {
              const x1 = a.x + BOX_W;
              const y1 = a.y + BOX_H / 2;
              const x2 = b.x - 3;
              const y2 = b.y + BOX_H / 2;
              d = `M ${x1} ${y1} L ${x2} ${y2}`;
              lx = (x1 + x2) / 2;
              ly = y1 - 8;
            } else if (sameCol && (toNode.row ?? 0) > (fromNode.row ?? 0)) {
              const x1 = a.x + BOX_W / 2;
              const y1 = a.y + BOX_H;
              const x2 = b.x + BOX_W / 2;
              const y2 = b.y - 3;
              d = `M ${x1} ${y1} L ${x2} ${y2}`;
              lx = x1 + 8;
              ly = (y1 + y2) / 2 + 3;
            } else if ((fromNode.row ?? 0) < (toNode.row ?? 0)) {
              const x1 = a.x + BOX_W / 2;
              const y1 = a.y + BOX_H;
              const x2 = b.x;
              const y2 = b.y + BOX_H / 2;
              d = `M ${x1} ${y1} L ${x1} ${y2} L ${x2 - 3} ${y2}`;
              lx = (x1 + x2) / 2;
              ly = y2 - 7;
            } else {
              const x1 = a.x + BOX_W;
              const y1 = a.y + BOX_H / 2;
              const x2 = b.x + BOX_W / 2;
              const y2 = b.y + BOX_H;
              d = `M ${x1} ${y1} L ${x2} ${y1} L ${x2} ${y2 + 3}`;
              lx = x2 - 4;
              ly = y1 - 7;
            }

            const stroke =
              edge.tone === "accent"
                ? "var(--ratvic-accent-text, #3DDC97)"
                : edge.tone === "warning"
                  ? "var(--ratvic-warning, #F59E0B)"
                  : "var(--ratvic-secondary, #94A3B8)";
            const markerId =
              edge.tone === "accent"
                ? `arrow-accent-${spec.id}`
                : edge.tone === "warning"
                  ? `arrow-warning-${spec.id}`
                  : `arrow-default-${spec.id}`;

            return (
              <g key={`${edge.from}-${edge.to}-${idx}`}>
                <path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="1.5"
                  markerEnd={`url(#${markerId})`}
                />
                {edge.label && (
                  <text
                    x={lx}
                    y={ly}
                    textAnchor={sameCol ? "start" : "middle"}
                    fill={stroke}
                    fontSize="9"
                    fontFamily="Roboto Mono Variable, ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}

          {spec.nodes.map((node) => {
            const { x, y } = nodeCoords(node);
            const styles = toneStyles(node.tone);
            const titleLines = wrapText(node.label, 21);
            const subLines = node.sublabel ? wrapText(node.sublabel, 26) : [];

            return (
              <g key={node.id} transform={`translate(${x}, ${y})`}>
                <rect
                  width={BOX_W}
                  height={BOX_H}
                  fill={styles.fill}
                  stroke={styles.stroke}
                  strokeWidth="1.25"
                />
                {titleLines.map((line, i) => (
                  <text
                    key={line}
                    x="10"
                    y={22 + i * 13}
                    fill="var(--ratvic-text, #E8EDF2)"
                    fontSize="11.5"
                    fontWeight="600"
                    fontFamily="Lexend Deca Variable, Open Sans Variable, sans-serif"
                  >
                    {line}
                  </text>
                ))}
                {subLines.map((line, i) => (
                  <text
                    key={line}
                    x="10"
                    y={titleLines.length > 1 ? 47 + i * 11 : 40 + i * 11}
                    fill={styles.tagColor}
                    fontSize="9"
                    fontFamily="Roboto Mono Variable, ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Readable mobile flow cards */}
      <div className="space-y-2 p-4 sm:hidden">
        {spec.nodes.map((node, idx) => {
          const styles = toneStyles(node.tone);
          return (
            <div key={node.id}>
              <div
                className="border bg-[#0B0F14] p-3"
                style={{ borderColor: styles.stroke }}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#E8EDF2]">{node.label}</p>
                  <span className="font-mono text-[10px]" style={{ color: styles.tagColor }}>
                    0{idx + 1}
                  </span>
                </div>
                {node.sublabel && (
                  <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">{node.sublabel}</p>
                )}
              </div>
              {idx < spec.nodes.length - 1 && (
                <p className="py-1 text-center font-mono text-xs text-[#3DDC97]">&darr;</p>
              )}
            </div>
          );
        })}
      </div>

      {footerNote && (
        <div className="border-t border-[#26313B] bg-[#0B0F14] px-4 py-2.5 font-mono text-[11px] text-[#94A3B8]">
          {footerNote}
        </div>
      )}
    </div>
  );
}
