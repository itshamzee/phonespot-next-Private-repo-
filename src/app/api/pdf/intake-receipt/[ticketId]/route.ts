import { requireTicketAccess } from "@/lib/repairs/ticket-access";
import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/client";
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { IntakeReceiptDocument } from "@/lib/pdf/intake-receipt";
import type { ChecklistItem } from "@/lib/supabase/types";
import type { IntakeReceiptDevice } from "@/lib/pdf/intake-receipt";
import type { SupabaseClient } from "@supabase/supabase-js";
import { legalEntityForStoreSlug } from "@/lib/legal-entity-server";
import { loadReceiptMoney } from "@/lib/repairs/receipt";
import { BUSINESS_CUSTOMER_COLUMNS, businessDetails, type BusinessDetails } from "@/lib/customers/business";

/** Adresse, EAN og kontaktperson til beviset (firmanavn og CVR står i deres eget felt). */
function businessExtraLines(details: BusinessDetails | null, customerName: string | null | undefined): string[] {
  if (!details) return [];
  const lines: string[] = [];
  if (details.address) lines.push(details.address);
  if (details.ean) lines.push(`EAN: ${details.ean}`);
  const shown = (customerName ?? "").trim().toLowerCase();
  if (details.contactPerson && details.contactPerson.toLowerCase() !== shown) lines.push(`Att.: ${details.contactPerson}`);
  return lines;
}

type ChecklistRows = { label: string; status: "ok" | "fejl" | "ikke_relevant"; note: string; photo_url: string | null }[];

/** Alle sager fra samme indlevering (inkl. denne), som enheder på ét samlet bevis. */
async function loadGroupDevices(
  supabase: SupabaseClient,
  groupId: string,
): Promise<IntakeReceiptDevice[]> {
  const { data: rows } = await supabase
    .from("repair_tickets")
    .select("*")
    .eq("intake_group_id", groupId)
    .order("ticket_number", { ascending: true });
  const tickets = (rows ?? []) as {
    id: string;
    ticket_number: string | null;
    device_model: string;
    device_type: string;
    device_id: string | null;
    intake_checklist: ChecklistRows | null;
    services: { name: string; price_dkk: number }[] | null;
    paid?: boolean | null;
    booking_details?: unknown;
  }[];
  const ids = tickets.map((t) => t.device_id).filter((v): v is string => Boolean(v));
  const { data: devs } = ids.length
    ? await supabase.from("customer_devices").select("id, brand, model, serial_number, color").in("id", ids)
    : { data: [] };
  const byId = new Map(((devs ?? []) as { id: string; brand: string; model: string; serial_number: string | null; color: string | null }[]).map((d) => [d.id, d]));
  const moneys = await Promise.all(
    tickets.map((t) => loadReceiptMoney(supabase, t.id, t as unknown as Parameters<typeof loadReceiptMoney>[2])),
  );
  return tickets.map((t, i) => {
    const d = t.device_id ? byId.get(t.device_id) : undefined;
    return {
      ticketId: t.id,
      ticketNumber: t.ticket_number ?? undefined,
      deviceBrand: d?.brand ?? "",
      deviceModel: d?.model ?? t.device_model,
      serialNumber: d?.serial_number ?? undefined,
      deviceColor: d?.color ?? undefined,
      checklist: (t.intake_checklist ?? []) as ChecklistItem[],
      money: moneys[i],
    };
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticketId: string }> },
) {
  const { ticketId } = await params;
  const access = await requireTicketAccess(request, ticketId);
  if (!access.ok) return access.response;
  const supabase = createServerClient();

  // Fetch ticket
  const { data: ticket, error } = await supabase
    .from("repair_tickets")
    .select("*")
    .eq("id", ticketId)
    .single();

  if (error || !ticket) {
    return NextResponse.json({ error: "Sag ikke fundet" }, { status: 404 });
  }

  // Fetch customer if linked
  let customer = null;
  if (ticket.customer_id) {
    const { data } = await supabase
      .from("customers")
      .select("*")
      .eq("id", ticket.customer_id)
      .single();
    customer = data;
  }

  // Fetch device if linked
  let device = null;
  if (ticket.device_id) {
    const { data } = await supabase
      .from("customer_devices")
      .select("*")
      .eq("id", ticket.device_id)
      .single();
    device = data;
  }

  // ?group=1: ét samlet bevis for hele indleveringen (kun hvis sagen er del af en).
  const wantsGroup = new URL(request.url).searchParams.get("group") === "1";
  const groupDevices =
    wantsGroup && ticket.intake_group_id ? await loadGroupDevices(supabase, ticket.intake_group_id as string) : null;
  const devices = groupDevices && groupDevices.length > 1 ? groupDevices : undefined;

  // Linjer og beløb fra samme kilde som sagssiden (nye sager, ældre booking-sager, rabat, depositum).
  const money = await loadReceiptMoney(supabase, ticketId, ticket);
  const legalEntity = await legalEntityForStoreSlug((ticket.store_id as string | null) ?? null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfBuffer = await renderToBuffer(
    React.createElement(IntakeReceiptDocument, {
      data: {
        ticketId: ticket.id,
        ticketNumber: ticket.ticket_number ?? undefined,
        createdAt: ticket.created_at,
        customerName: customer?.name ?? ticket.customer_name,
        customerPhone: customer?.phone ?? ticket.customer_phone,
        customerEmail: customer?.email ?? ticket.customer_email,
        customerType: customer?.type ?? "privat",
        companyName: customer?.company_name ?? undefined,
        cvr: customer?.cvr ?? undefined,
        businessExtraLines: businessExtraLines(businessDetails(customer), customer?.name ?? ticket.customer_name),
        deviceBrand: device?.brand ?? "",
        deviceModel: device?.model ?? ticket.device_model,
        serialNumber: device?.serial_number ?? undefined,
        deviceColor: device?.color ?? undefined,
        checklist: (ticket.intake_checklist ?? []) as { label: string; status: "ok" | "fejl" | "ikke_relevant"; note: string; photo_url: string | null }[],
        money,
        legalEntity,
        devices,
      },
    }) as any,
  );

  return new Response(pdfBuffer as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="indleveringsbevis-${ticketId.slice(0, 8)}.pdf"`,
    },
  });
}

/**
 * Forhåndsvisningen retter kunde-, enheds- og checklistefelter. Linjer, rabat, depositum og rest
 * hentes ALTID fra sagen (aldrig fra klienten), så beviset matcher sagssiden.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ ticketId: string }> },
) {
  const { ticketId } = await params;
  const access = await requireTicketAccess(request, ticketId);
  if (!access.ok) return access.response;

  let body: {
    ticketNumber?: string;
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    companyName?: string;
    cvr?: string;
    deviceBrand: string;
    deviceModel: string;
    serialNumber?: string;
    deviceColor?: string;
    checklist?: { label: string; status: string }[];
    /** Indlevering med flere enheder (kun antallet bruges; enhederne hentes fra sagerne). */
    devices?: { ticketId: string }[];
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const supabase = createServerClient();
  const { data: ticket } = await supabase.from("repair_tickets").select("*").eq("id", ticketId).maybeSingle();
  if (!ticket) {
    return NextResponse.json({ error: "Sag ikke fundet" }, { status: 404 });
  }

  // Udskrift fra sagssiden sender ikke firmaoplysninger med: hent dem fra sagens kunde.
  let business: BusinessDetails | null = null;
  if (ticket.customer_id) {
    const { data: customerRow } = await supabase
      .from("customers")
      .select(BUSINESS_CUSTOMER_COLUMNS)
      .eq("id", ticket.customer_id)
      .maybeSingle();
    business = businessDetails(customerRow);
  }
  const companyName = body.companyName || business?.companyName;
  const cvr = body.cvr || business?.cvr || undefined;

  const money = await loadReceiptMoney(supabase, ticketId, ticket);
  const legalEntity = await legalEntityForStoreSlug((ticket.store_id as string | null) ?? null);
  const wantsGroup = Array.isArray(body.devices) && body.devices.length > 1;
  const groupDevices =
    wantsGroup && ticket.intake_group_id ? await loadGroupDevices(supabase, ticket.intake_group_id as string) : null;
  const devices = groupDevices && groupDevices.length > 1 ? groupDevices : undefined;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfBuffer = await renderToBuffer(
    React.createElement(IntakeReceiptDocument, {
      data: {
        ticketId,
        ticketNumber: body.ticketNumber || ticket.ticket_number || undefined,
        createdAt: new Date().toISOString(),
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        customerEmail: body.customerEmail,
        customerType: companyName ? "erhverv" : "privat",
        companyName,
        cvr,
        businessExtraLines: businessExtraLines(business, body.customerName),
        deviceBrand: body.deviceBrand,
        deviceModel: body.deviceModel,
        serialNumber: body.serialNumber,
        deviceColor: body.deviceColor,
        checklist: (body.checklist ?? []) as ChecklistItem[],
        money,
        legalEntity,
        devices,
      },
    }) as any,
  );

  return new Response(pdfBuffer as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="indleveringsbevis-${ticketId.slice(0, 8)}.pdf"`,
    },
  });
}
