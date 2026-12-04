import { describe, expect, it } from "vitest";
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  Accordion,
  EmptyState,
  ErrorState,
  Modal,
  PrimaryButton,
  SectionHeading,
  Tabs,
  WorkflowVisualization,
} from "../../../packages/ui/src";
import { ReconciliationPreview } from "../components/interactive/ReconciliationPreview";

describe("RATVIC Phase 2 Design System & Interactive Components", () => {
  it("renders PrimaryButton and SectionHeading", () => {
    render(
      <div>
        <SectionHeading eyebrow="ARCHITECTURE" title="Control Plane" description="Verified" />
        <PrimaryButton type="button">Execute</PrimaryButton>
      </div>
    );
    expect(screen.getByText("ARCHITECTURE")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Execute" })).toBeInTheDocument();
  });

  it("renders WorkflowVisualization with all 6 reconciliation stages", () => {
    render(
      <WorkflowVisualization
        steps={[
          { id: "1", label: "Purchase Order", detail: "PO" },
          { id: "2", label: "Invoice", detail: "INV" },
          { id: "3", label: "AI Extraction", detail: "JSON" },
          { id: "4", label: "Matching Engine", detail: "Rust" },
          { id: "5", label: "Exception Detection", detail: "Rules" },
          { id: "6", label: "Human Approval", detail: "Gate" },
        ]}
      />
    );
    expect(screen.getByText("Purchase Order")).toBeInTheDocument();
    expect(screen.getByText("Human Approval")).toBeInTheDocument();
  });

  it("toggles Accordion, Tabs, Modal, EmptyState, and ErrorState", () => {
    let selected = "a";
    render(
      <div>
        <Tabs
          items={[
            { id: "a", label: "Tab A" },
            { id: "b", label: "Tab B" },
          ]}
          activeId={selected}
          onChange={(id) => {
            selected = id;
          }}
        />
        <Accordion
          items={[
            { id: "q1", title: "Question 1", content: "Answer 1" },
            { id: "q2", title: "Question 2", content: "Answer 2" },
          ]}
        />
        <Modal open title="Confirm Gate" onClose={() => undefined}>
          <p>Modal content</p>
        </Modal>
        <EmptyState title="Empty" description="Nothing here" />
        <ErrorState description="Load failed" />
      </div>
    );

    fireEvent.click(screen.getByRole("tab", { name: "Tab B" }));
    expect(selected).toBe("b");
    fireEvent.click(screen.getByRole("button", { name: /Question 2/i }));
    expect(screen.getByText("Answer 2")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Confirm Gate" })).toBeInTheDocument();
  });

  it("switches ReconciliationPreview scenarios deterministically", () => {
    render(<ReconciliationPreview />);
    fireEvent.click(screen.getByRole("button", { name: "Exact 3-Way Match" }));
    expect(screen.getByText("AUTO_APPROVE")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Unapproved Surcharge Line" }));
    expect(screen.getByText("HOLD_FOR_HUMAN_APPROVAL")).toBeInTheDocument();
  });
});
