import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { BesoegPage } from "../besoeg-page";
import { TorvegadeOpeningBar } from "@/components/campaign/aabning-torvegade";
import { isSalesLandingPath } from "@/lib/campaign/aabning-torvegade";

afterEach(cleanup);
const DURING = Date.parse("2026-12-20T12:00:00+01:00");
const AFTER = Date.parse("2027-01-03T12:00:00+01:00");

describe("Besøgssiden for Vejle Gågade (annoncernes landingsside)", () => {
  it("viser adresse, fredagens åbningstid og købstilbuddet, men intet om reparation eller gratis glas", () => {
    const { container } = render(<BesoegPage slug="vejle-gaagade" now={DURING} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("PhoneSpot Vejle C (Gågade)");
    expect(screen.getAllByText(/Torvegade 1C/).length).toBeGreaterThan(0);
    expect(screen.getByText("Fredag")).toBeInTheDocument();
    expect(screen.queryByText(/første 100 kunder/)).toBeNull();
    expect(screen.getByText(/I forhold til nypris/)).toBeInTheDocument();
    // Google Ads: ingen reparation, booking eller Panserglas på siden.
    expect(container.textContent).not.toMatch(/reparation|reparer|\bbook|panserglas/i);
    expect(container.querySelector('a[href*="reparation"]')).toBeNull();
  });

  it("åbningstilbuddene forsvinder efter 1. januar", () => {
    render(<BesoegPage slug="vejle-gaagade" now={AFTER} />);
    expect(screen.queryByText(/Åbningstilbud/)).toBeNull();
  });

  it("de gamle besøgssider er uændrede: ingen åbningstilbud og mandag-fredag samlet", () => {
    render(<BesoegPage slug="vejle" now={DURING} />);
    expect(screen.queryByText(/Åbningstilbud/)).toBeNull();
    expect(screen.getByText("Mandag–fredag")).toBeInTheDocument();
  });
});

describe("Åbningsbjælken på salgs- og besøgssider", () => {
  it("kender siderne, som annoncer lander på", () => {
    for (const p of ["/besoeg-vejle-gaagade", "/besoeg-vejle", "/iphones", "/iphones-vejle", "/iphones/iphone-13", "/ipads", "/baerbare-vejle", "/tilbehoer", "/saelg-din-enhed", "/saelg-din-enhed/vejle"]) {
      expect(isSalesLandingPath(p), p).toBe(true);
    }
    for (const p of ["/", "/reparation", "/reparation-vejle", "/butik/vejle-gaagade", "/blog/x"]) {
      expect(isSalesLandingPath(p), p).toBe(false);
    }
  });

  it("viser kun købstilbuddene og linker til besøgssiden", () => {
    const { container } = render(<TorvegadeOpeningBar open sales />);
    expect(container.textContent).not.toMatch(/Gratis beskyttelsesglas/);
    expect(container.textContent).toMatch(/Op til 60 %/);
    expect(container.textContent).not.toMatch(/reparation/i);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/besoeg-vejle-gaagade");
  });

  it("viser begge tilbud på de øvrige sider", () => {
    const { container } = render(<TorvegadeOpeningBar open />);
    expect(container.textContent).toMatch(/15 % på reparation/);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/butik/vejle-gaagade");
  });
});
