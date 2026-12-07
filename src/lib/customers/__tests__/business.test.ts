import { describe, expect, it } from "vitest";
import { businessDetails, businessLines, customerBusinessLines } from "../business";

describe("businessDetails", () => {
  it("giver null for privatkunder, også når der står et firmanavn", () => {
    expect(businessDetails({ type: "privat", company_name: "Firma ApS", cvr: "12345678" })).toBeNull();
    expect(businessDetails(null)).toBeNull();
  });

  it("giver null for erhverv uden firmanavn", () => {
    expect(businessDetails({ type: "erhverv", company_name: "  ", cvr: "12345678" })).toBeNull();
  });

  it("tager adressen fra det gemte CVR-opslag", () => {
    const d = businessDetails({
      type: "erhverv",
      company_name: "Murer Hansen ApS",
      cvr: "12345678",
      cvr_lookup: { name: "Murer Hansen ApS", address: "Havnegade 1", zipcode: 7100, city: "Vejle" },
    });
    expect(d).toEqual({ companyName: "Murer Hansen ApS", cvr: "12345678", address: "Havnegade 1, 7100 Vejle", ean: null, contactPerson: null });
  });
});

describe("businessLines", () => {
  it("skriver firma, CVR, adresse, EAN og kontaktperson i fast rækkefølge", () => {
    const lines = customerBusinessLines({
      name: "Søren Hansen",
      type: "erhverv",
      company_name: "Murer Hansen ApS",
      cvr: "12345678",
      ean: "5790000000001",
      contact_person: "Lone Hansen",
      cvr_lookup: { address: "Havnegade 1", zipcode: "7100", city: "Vejle" },
    });
    expect(lines).toEqual(["Murer Hansen ApS", "CVR: 12345678", "Havnegade 1, 7100 Vejle", "EAN: 5790000000001", "Att.: Lone Hansen"]);
  });

  it("udelader kontaktpersonen, når det er kundens eget navn", () => {
    const lines = customerBusinessLines({ name: "Søren Hansen", type: "erhverv", company_name: "Murer Hansen ApS", contact_person: "søren hansen" });
    expect(lines).toEqual(["Murer Hansen ApS"]);
  });

  it("er tom for privatkunder", () => {
    expect(businessLines(null)).toEqual([]);
    expect(customerBusinessLines({ name: "Søren", type: "privat" })).toEqual([]);
  });
});
