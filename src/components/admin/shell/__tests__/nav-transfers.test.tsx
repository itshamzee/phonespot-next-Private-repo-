import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NAV, resolveActive, visibleNav } from "../nav";
import { StoreScopeProvider, type AdminMe } from "../store-scope-context";
import { Sidebar, type NavCounts } from "../sidebar";
import { notificationItems } from "../notifications";

const DAILY = ["Lageroversigt", "Overførsler", "Scan og tæl", "Reservedele pr. model", "Enheder på lager", "Registrér enhed"];
const MANAGER_DAILY = ["Lageroversigt", "Overførsler", "Modtag varer", "Lagerværdi", "Mellemregning", "Scan og tæl", "Reservedele pr. model", "Enheder på lager", "Registrér enhed"];
const OWNER_TOOLS = ["Flyt lager", "Importér fra leverandør", "Kategorier", "Foneday", "Foxway-import"];

const varer = (isOwner: boolean, role: string, group?: "mere" | "ejer") =>
  visibleNav(isOwner, NAV, [], role)
    .find((a) => a.key === "varer")!
    .children!.filter((c) => c.group === group)
    .map((c) => c.label);

describe("Varer pr. rolle", () => {
  it("medarbejder", () => {
    expect(varer(false, "employee")).toEqual(DAILY);
    expect(varer(false, "employee", "mere")).toEqual(["Opret tilbehør hurtigt", "Produkter", "Tilbehør", "Prisskilte"]);
    expect(varer(false, "employee", "ejer")).toEqual([]);
  });

  it("manager", () => {
    expect(varer(false, "manager")).toEqual(MANAGER_DAILY);
    expect(varer(false, "manager", "mere")).toEqual(["Opret tilbehør hurtigt", "Produkter", "Tilbehør", "Reparationer", "Prisskilte"]);
    expect(varer(false, "manager", "ejer")).toEqual([]);
  });

  it("ejer", () => {
    expect(varer(true, "owner")).toEqual(MANAGER_DAILY);
    expect(varer(true, "owner", "ejer")).toEqual(OWNER_TOOLS);
  });

  it("praktikanter ser ikke Optælling", () => {
    expect(varer(false, "intern")).not.toContain("Scan og tæl");
    expect(varer(false, "intern")).not.toContain("Reservedele pr. model");
  });

  it("de nye sider markeres i menuen", () => {
    expect(resolveActive("/admin/varer/flyt").child?.label).toBe("Flyt lager");
    expect(resolveActive("/admin/varer/optaelling").child?.label).toBe("Scan og tæl");
    expect(resolveActive("/admin/varer/optaelling/reservedele").child?.label).toBe("Reservedele pr. model");
    expect(resolveActive("/admin/varer/modtag").child?.label).toBe("Modtag varer");
  });
});

const owner: AdminMe = { id: "o", name: "Ejer", email: null, role: "owner", isOwner: true, ownSlug: null, scope: "alle" };
const manager: AdminMe = { id: "m", name: "Welle", email: null, role: "manager", isOwner: false, ownSlug: "esbjerg", scope: "esbjerg" };
const counts: NavCounts = { orders: 0, repairs: 0, newRepairs: 0, webBookings: 0, inquiries: 0, buyback: 0, transfers: 1 };

const sidebar = (me: AdminMe, pathname: string) =>
  render(
    <StoreScopeProvider initialMe={me}>
      <Sidebar pathname={pathname} counts={counts} open onNavigate={() => {}} />
    </StoreScopeProvider>,
  );

afterEach(cleanup);

describe("Overførsler i menuen", () => {
  it("viser 1 venter på Varer, og på Overførsler når området er åbent", () => {
    sidebar(manager, "/admin/kunder");
    expect(screen.getByRole("link", { name: /^Varer/ }).textContent).toBe("Varer1 venter");
    cleanup();
    sidebar(manager, "/admin/varer");
    expect(screen.getByRole("link", { name: /^Overførsler/ }).textContent).toBe("Overførsler1 venter");
  });

  it("Mere er foldet sammen, til man trykker; kun ejeren har Ejerværktøjer", () => {
    sidebar(manager, "/admin/varer");
    const nav = screen.getByRole("navigation", { name: "Hovedmenu" });
    expect(within(nav).queryByRole("link", { name: "Prisskilte" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mere" }));
    expect(within(nav).getByRole("link", { name: "Prisskilte" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ejerværktøjer" })).toBeNull();
    cleanup();
    sidebar(owner, "/admin/foneday");
    expect(screen.getByRole("link", { name: "Foneday" }).getAttribute("aria-current")).toBe("page");
  });
});

describe("klokken", () => {
  it("siger hvem der beder, og hvem der har sendt", () => {
    const items = notificationItems(counts, {
      requestFrom: [{ name: "Esbjerg", count: 1 }],
      incomingFrom: [{ name: "Vejle Kontor", count: 2 }],
    });
    expect(items.map((i) => [i.text, i.href, i.count])).toEqual([
      ["Esbjerg beder om varer", "/admin/varer/overforsler", 1],
      ["Varer på vej fra Vejle Kontor", "/admin/varer/overforsler", 2],
    ]);
  });
});
