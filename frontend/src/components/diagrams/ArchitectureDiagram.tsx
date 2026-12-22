// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import type { ReactNode } from "react";

export interface DiagramNode {
  id: string;
  label: string;
  sublabel?: string;
  tone?: "default" | "primary" | "accent" | "warning";
  col: number;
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

export function ArchitectureDiagram({
  spec,
  footerNote,
}: {
  spec: ArchitectureDiagramSpec;
  footerNote?: ReactNode;
}) {
  return (
    <div className="rounded-md bg-[#141A20] p-6" role="region" aria-label={`${spec.title}: ${spec.subtitle}`}>
      <div className="mb-5">
        <h3 className="text-sm font-semibold text-[#E8EDF2]">{spec.title}</h3>
        <p className="mt-1 text-xs text-[#94A3B8]">{spec.subtitle}</p>
      </div>

      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {spec.nodes.map((node) => (
          <li
            key={node.id}
            className="rounded bg-[#0B0F14] p-4"
          >
            <p className="text-sm font-semibold text-[#E8EDF2]">{node.label}</p>
            {node.sublabel && (
              <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{node.sublabel}</p>
            )}
          </li>
        ))}
      </ol>

      {footerNote && (
        <div className="mt-5 rounded bg-[#0B0F14] px-4 py-3 text-xs text-[#94A3B8]">
          {footerNote}
        </div>
      )}
    </div>
  );
}
