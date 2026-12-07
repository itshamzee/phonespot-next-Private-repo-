"use client";

import { useEffect, useState } from "react";
import { invoiceLegalEntity } from "@/lib/legal-entity";
import { useParams } from "next/navigation";
import {
  THREE_FOR_TWO_FREE_LABEL,
  THREE_FOR_TWO_LABEL,
  isFreeBundleLine,
} from "@/lib/lagersalg/three-for-two";

interface OrderData {
  id: string;
  order_number: string;
  status: string;
  total: number;
  subtotal: number;
  discount_amount: number;
  /** Lagersalg 3 for 2 (øre). */
  bundle_discount_amount: number | null;
  shipping_cost: number;
  brugtmoms_total: number;
  created_at: string;
  confirmed_at: string | null;
  shipping_address: Record<string, any> | null;
  shipping_method: string | null;
  notes: string | null;
  /** Seller snapshot taken when the order was created; null on older orders. */
  legal_name: string | null;
  legal_cvr: string | null;
  customer: { name: string; email: string; phone: string | null; business_lines?: string[] } | null;
  order_items: Array<{
    id: string;
    item_type: string;
    device_id: string | null;
    sku_product_id: string | null;
    quantity: number;
    unit_price: number;
    total_price: number | null;
    discount_amount: number | null;
    purchase_price: number | null;
    vat_scheme: string | null;
    upgrade_details: Array<{ label: string; price_oere: number }> | null;
  }>;
}

function formatDKK(ore: number): string {
  return new Intl.NumberFormat("da-DK", { style: "currency", currency: "DKK" }).format(ore / 100);
}

export default function FakturaPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderData | null>(null);
  const [items, setItems] = useState<
    Array<{
      name: string;
      qty: number;
      price: number;
      /** Gratis via 3 for 2 — prisen vises som 0 med den fulde pris overstreget. */
      freeBundle: boolean;
      vat: string;
      upgrades: Array<{ label: string; price_oere: number }> | null;
    }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrder();
  }, [id]);

  async function loadOrder() {
    let payload: { order: any; devices: any[]; skus: any[] } | null = null;
    try {
      const res = await fetch(`/api/admin/orders/${id}/print-data`, { cache: "no-store" });
      if (res.ok) payload = await res.json();
    } catch {
      /* ordre ikke fundet */
    }

    if (!payload?.order) {
      setLoading(false);
      return;
    }

    const data = payload.order;
    const deviceMap = new Map<string, any>(payload.devices.map((d) => [d.id, d]));
    const skuMap = new Map<string, any>(payload.skus.map((s) => [s.id, s]));
    setOrder(data as any);

    // Resolve item names
    const resolvedItems: Array<{
      name: string;
      qty: number;
      price: number;
      /** Gratis via 3 for 2 — prisen vises som 0 med den fulde pris overstreget. */
      freeBundle: boolean;
      vat: string;
      upgrades: Array<{ label: string; price_oere: number }> | null;
    }> = [];
    const orderItems = (data as any).order_items || [];

    for (const item of orderItems) {
      if (item.item_type === "device" && item.device_id) {
        const dev = deviceMap.get(item.device_id);
        const t = (dev as any)?.template;
        const name = t
          ? `${t.brand} ${t.model}${t.storage ? ` ${t.storage}` : ""}${dev?.color ? ` (${dev.color})` : ""}${dev?.grade ? ` — ${dev.grade}` : ""}`
          : "Enhed";
        resolvedItems.push({
          name,
          qty: item.quantity,
          price: item.unit_price,
          freeBundle: false,
          vat: item.vat_scheme === "brugtmoms" ? "Brugtmoms" : "Momsfri",
          upgrades: item.upgrade_details ?? null,
        });
      } else if (item.sku_product_id) {
        const sku = skuMap.get(item.sku_product_id);
        resolvedItems.push({
          name: sku?.title || "Tilbehor",
          qty: item.quantity,
          price: item.unit_price * item.quantity,
          freeBundle: isFreeBundleLine({
            totalOere: item.total_price ?? item.unit_price * item.quantity,
            discountOere: item.discount_amount,
          }),
          vat: "25% moms",
          upgrades: null,
        });
      }
    }

    setItems(resolvedItems);
    setLoading(false);

    // Auto-print after load
    setTimeout(() => window.print(), 500);
  }

  if (loading) {
    return <div style={{ padding: 40, textAlign: "center", color: "#999" }}>Indlaeser faktura...</div>;
  }

  if (!order) {
    return <div style={{ padding: 40, textAlign: "center", color: "#999" }}>Ordre ikke fundet</div>;
  }

  const customer = order.customer as any;
  const addr = order.shipping_address || {};
  const orderDate = order.confirmed_at || order.created_at;
  const seller = invoiceLegalEntity(order);

  return (
    <>
      <style>{`
        @media print {
          body { margin: 0; }
          .no-print { display: none !important; }
        }
        @page { margin: 20mm; }
      `}</style>

      <div style={{ maxWidth: 800, margin: "0 auto", padding: 40, fontFamily: "Arial, sans-serif", fontSize: 14, color: "#333" }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 40 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: "bold", color: "#1a1a2e", letterSpacing: 0.5 }}>PhoneSpot</div>
            <div style={{ fontSize: 11, color: "#999", marginTop: 2 }}>Refurbished Electronics</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 20, fontWeight: "bold", color: "#1a1a2e" }}>FAKTURA</div>
            <div style={{ fontSize: 13, color: "#666", marginTop: 4 }}>{order.order_number}</div>
            <div style={{ fontSize: 12, color: "#999", marginTop: 2 }}>
              {new Date(orderDate).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric" })}
            </div>
          </div>
        </div>

        {/* Addresses */}
        <div style={{ display: "flex", gap: 40, marginBottom: 32 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: "bold", textTransform: "uppercase" as const, color: "#999", marginBottom: 6 }}>Fra</div>
            <div style={{ fontWeight: "bold" }}>PhoneSpot / {seller.name}</div>
            <div>CVR: {seller.cvr}</div>
            <div>info@phonespot.dk</div>
            <div>phonespot.dk</div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: "bold", textTransform: "uppercase" as const, color: "#999", marginBottom: 6 }}>Til</div>
            {(customer?.business_lines ?? []).map((line: string, i: number) => (
              <div key={line} style={i === 0 ? { fontWeight: "bold" } : undefined}>{line}</div>
            ))}
            <div style={{ fontWeight: customer?.business_lines?.length ? "normal" : "bold" }}>{customer?.name || "—"}</div>
            <div>{customer?.email || "—"}</div>
            {customer?.phone && <div>{customer.phone}</div>}
            {addr.line1 && <div>{addr.line1}</div>}
            {addr.postal_code && addr.city && <div>{addr.postal_code} {addr.city}</div>}
          </div>
        </div>

        {/* Items table */}
        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 24 }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #1a1a2e" }}>
              <th style={{ textAlign: "left", padding: "8px 0", fontSize: 12, fontWeight: "bold", color: "#1a1a2e" }}>Beskrivelse</th>
              <th style={{ textAlign: "center", padding: "8px 0", fontSize: 12, fontWeight: "bold", color: "#1a1a2e", width: 60 }}>Antal</th>
              <th style={{ textAlign: "right", padding: "8px 0", fontSize: 12, fontWeight: "bold", color: "#1a1a2e", width: 100 }}>Moms</th>
              <th style={{ textAlign: "right", padding: "8px 0", fontSize: 12, fontWeight: "bold", color: "#1a1a2e", width: 120 }}>Pris</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={i} style={{ borderBottom: "1px solid #eee" }}>
                <td style={{ padding: "10px 0" }}>
                  {item.name}
                  {item.upgrades?.map((u, i) => (
                    <div key={i} style={{ fontSize: 11, color: "#999", marginTop: 2 }}>
                      + {u.label} ({formatDKK(u.price_oere)})
                    </div>
                  ))}
                </td>
                <td style={{ textAlign: "center", padding: "10px 0" }}>{item.qty}</td>
                <td style={{ textAlign: "right", padding: "10px 0", fontSize: 12, color: "#999" }}>{item.vat}</td>
                <td style={{ textAlign: "right", padding: "10px 0", fontWeight: "bold" }}>
                  {item.freeBundle ? (
                    // Fuld pris overstreget (indgår i subtotalen) — trækkes fra i 3 for 2-linjen nedenfor.
                    <>
                      <s style={{ color: "#999", fontWeight: "normal" }}>{formatDKK(item.price)}</s>
                      <div style={{ fontSize: 11, color: "#5A8C6F" }}>{THREE_FOR_TWO_FREE_LABEL}</div>
                    </>
                  ) : (
                    formatDKK(item.price)
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <div style={{ width: 250 }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontSize: 13 }}>
              <span>Subtotal</span>
              <span>{formatDKK(order.subtotal)}</span>
            </div>
            {order.discount_amount > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontSize: 13, color: "#5A8C6F" }}>
                <span>Rabat</span>
                <span>-{formatDKK(order.discount_amount)}</span>
              </div>
            )}
            {(order.bundle_discount_amount ?? 0) > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontSize: 13, color: "#5A8C6F" }}>
                <span>{THREE_FOR_TWO_LABEL}</span>
                <span>-{formatDKK(order.bundle_discount_amount ?? 0)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontSize: 13 }}>
              <span>Fragt</span>
              <span>{order.shipping_cost > 0 ? formatDKK(order.shipping_cost) : "Gratis"}</span>
            </div>
            {order.brugtmoms_total > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontSize: 12, color: "#999" }}>
                {/* Ved brugtmoms må fakturaen ikke angive momsbeløbet — kun ordningen. */}
                <span>Varer solgt efter brugtmomsordningen (momslovens §§ 69-71). Momsen fremgår ikke af fakturaen.</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 16, fontWeight: "bold", borderTop: "2px solid #1a1a2e", marginTop: 4 }}>
              <span>Total</span>
              <span>{formatDKK(order.total)}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ marginTop: 48, paddingTop: 16, borderTop: "1px solid #eee", fontSize: 11, color: "#999", textAlign: "center" }}>
          PhoneSpot / {seller.name} | CVR: {seller.cvr} | info@phonespot.dk | phonespot.dk
        </div>

        {/* Print button */}
        <div className="no-print" style={{ marginTop: 24, textAlign: "center" }}>
          <button
            onClick={() => window.print()}
            style={{ padding: "10px 24px", background: "#1a1a2e", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 14, fontWeight: "bold" }}
          >
            Print faktura
          </button>
        </div>
      </div>
    </>
  );
}
