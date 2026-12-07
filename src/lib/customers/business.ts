/**
 * Erhvervskundens oplysninger til kvitteringer og andre dokumenter.
 *
 * Én kilde, så kassebon, faktura, pakkeliste, indleveringsbevis og garantibevis
 * viser det samme. Sælgers egne oplysninger (Fixon ApS) ligger i legal-entity.ts.
 */

/** Kolonner på `customers`, som businessDetails() skal bruge. */
export const BUSINESS_CUSTOMER_COLUMNS = "type, company_name, cvr, ean, contact_person, cvr_lookup";

export type BusinessCustomerRow = {
  type?: string | null;
  company_name?: string | null;
  cvr?: string | null;
  ean?: string | null;
  contact_person?: string | null;
  /** Gemt svar fra CVR-opslaget (cvrapi.dk): address, zipcode, city. */
  cvr_lookup?: unknown;
};

export type BusinessDetails = {
  companyName: string;
  cvr: string | null;
  /** Firmaets adresse fra CVR-opslaget, når det er gemt på kunden. */
  address: string | null;
  ean: string | null;
  contactPerson: string | null;
};

function clean(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  return text ? text : null;
}

function lookupAddress(lookup: unknown): string | null {
  if (!lookup || typeof lookup !== "object") return null;
  const l = lookup as Record<string, unknown>;
  const street = clean(l.address);
  const town = [clean(l.zipcode), clean(l.city)].filter(Boolean).join(" ");
  const parts = [street, town || null].filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}

/** null for privatkunder og for erhvervskunder uden firmanavn. */
export function businessDetails(row: BusinessCustomerRow | null | undefined): BusinessDetails | null {
  if (!row || row.type !== "erhverv") return null;
  const companyName = clean(row.company_name);
  if (!companyName) return null;
  return {
    companyName,
    cvr: clean(row.cvr),
    address: lookupAddress(row.cvr_lookup),
    ean: clean(row.ean),
    contactPerson: clean(row.contact_person),
  };
}

/**
 * Linjerne, som de står på et dokument: firmanavn, CVR, adresse, EAN, kontaktperson.
 * Kontaktpersonen udelades, når det er samme navn, som dokumentet allerede viser.
 */
export function businessLines(details: BusinessDetails | null | undefined, opts: { customerName?: string | null } = {}): string[] {
  if (!details) return [];
  const lines = [details.companyName];
  if (details.cvr) lines.push(`CVR: ${details.cvr}`);
  if (details.address) lines.push(details.address);
  if (details.ean) lines.push(`EAN: ${details.ean}`);
  const shown = (opts.customerName ?? "").trim().toLowerCase();
  if (details.contactPerson && details.contactPerson.toLowerCase() !== shown) lines.push(`Att.: ${details.contactPerson}`);
  return lines;
}

/** Hent og form på én gang ud fra en `customers`-række valgt med BUSINESS_CUSTOMER_COLUMNS. */
export function customerBusinessLines(row: (BusinessCustomerRow & { name?: string | null }) | null | undefined): string[] {
  return businessLines(businessDetails(row), { customerName: row?.name });
}
