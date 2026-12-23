import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { TransferToast } from "../transfer-toast";

const notice = { id: "request:1", createdAt: "2026-12-23T10:00:00.000Z", title: "Esbjerg beder om 2× Skærm iPhone 13" };

beforeEach(() => window.localStorage.setItem("phonespot_admin_last_seen_transfer", "2026-12-23T09:00:00.000Z"));
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("TransferToast", () => {
  it("viser en ny anmodning med Se til overførslerne", () => {
    const { rerender } = render(<TransferToast latest={null} />);
    rerender(<TransferToast latest={notice} />);
    expect(screen.getByRole("status")).toHaveAttribute("data-open", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Esbjerg beder om 2× Skærm iPhone 13");
    expect(screen.getByRole("link", { name: "Se" }).getAttribute("href")).toBe("/admin/varer/overforsler");
  });

  it("viser ikke det samme igen", () => {
    window.localStorage.setItem("phonespot_admin_last_seen_transfer", notice.createdAt);
    const { rerender } = render(<TransferToast latest={null} />);
    rerender(<TransferToast latest={notice} />);
    expect(screen.getByRole("status", { hidden: true })).toHaveAttribute("data-open", "false");
  });
});
