"use client";

import { useEffect, useState } from "react";
import { formatOere } from "@/lib/cart/utils";
import { useCart } from "@/components/cart/cart-context";
import { getShippingOptions, FREE_SHIPPING_THRESHOLD } from "@/lib/shipping";
import { STORES, openedStoreIds } from "@/lib/store-config";
import { PickupPointPicker, type PickupPoint } from "./pickup-point-picker";
import { useHasChanged } from "@/components/ui/use-has-changed";
import type { CartItem, CartDeviceItem, CartSkuItem } from "@/lib/cart/types";

export interface ShippingMethod {
  id: string;
  label: string;
  description: string;
  cost: number;
  disabled?: boolean;
  disabledReason?: string;
  requiresPickupPoint?: boolean;
}

/** Åbne butikker. `name` er lagerstedets navn i databasen, så Vejles to butikker ikke blandes. */
const storeLocations = () => openedStoreIds().map((id) => ({
  id,
  name: STORES[id].label,
  address: `${STORES[id].street}, ${STORES[id].zip} ${STORES[id].city}`,
}));

function getPickupMethods(
  items: CartItem[],
  skuStockByLocation: Record<string, string[]>,
  known: boolean,
): ShippingMethod[] {
  const deviceItems = items.filter((i): i is CartDeviceItem => i.type === "device");
  const skuItems = items.filter((i): i is CartSkuItem => i.type === "sku_product");

  return storeLocations().map((store) => {
    // Check if ALL device items are available at this store
    const allDevicesAtStore =
      deviceItems.length === 0 ||
      deviceItems.every(
        (d) =>
          d.locationName?.toLowerCase() === store.name.toLowerCase(),
      );

    // Check if ALL SKU items are available at this store
    const storeProductIds = skuStockByLocation[store.name] ?? [];
    const allSkusAtStore =
      skuItems.length === 0 ||
      skuItems.every((s) => storeProductIds.includes(s.skuProductId));

    // Pickup is always offered: stock held centrally ("Online") is sent to the
    // shop first. Disabling it hid the shops' main advantage for ~95 % of units.
    const readyNow = allDevicesAtStore && allSkusAtStore;

    return {
      id: `pickup_${store.id}`,
      label: `Hent i ${store.name} (gratis)`,
      // Før kurven er kendt (serveren ser altid en tom kurv) vises kun adressen,
      // så server og klient renderer det samme.
      description: !known
        ? store.address
        : readyNow
        ? `${store.address} — klar til afhentning`
        : `${store.address} — klar om 2-4 hverdage, du får besked på mail`,
      cost: 0,
    };
  });
}

/**
 * From lib/shipping — the same list the checkout session prices against. These
 * used to be typed out here as well, which is how DAO stayed on the page after
 * it was removed everywhere else: this component never read that file.
 */
const DELIVERY_METHODS: ShippingMethod[] = getShippingOptions()
  .filter((o) => !o.method.startsWith("click_collect_"))
  .map((o) => ({
    id: o.method,
    label: o.label,
    description: o.requires_pickup_point
      ? `Vælg en pakkeshop nær dig (${o.delivery_estimate})`
      : `Leveres til din adresse (${o.delivery_estimate})`,
    cost: o.price,
    requiresPickupPoint: o.requires_pickup_point,
  }));

interface ShippingSelectorProps {
  onSelect: (method: string, cost: number) => void;
  selected: string | null;
  items?: CartItem[];
  /** From the address form, so we can look up shops near the customer. */
  zipcode?: string;
  pickupPoint?: PickupPoint | null;
  onPickupPoint?: (point: PickupPoint) => void;
  /** Leveringen vælges før adressen, så pakkeshop-blokken har sit eget postnummerfelt. */
  onZipcode?: (zip: string) => void;
}

export function ShippingSelector({
  onSelect,
  selected,
  items = [],
  zipcode = "",
  pickupPoint = null,
  onPickupPoint,
  onZipcode,
}: ShippingSelectorProps) {
  const [skuStockByLocation, setSkuStockByLocation] = useState<Record<string, string[]>>({});
  // Samme regel som kurven og checkout-serveren: over 500 kr. (eller med en
  // fri-fragt-kode) er levering til døren gratis. Listen viste før 39 kr.
  const { totals, cartState } = useCart();
  const net = totals.subtotal - totals.discountAmount - totals.bundleDiscountAmount;
  const freeShipping =
    net > 0 && (net >= FREE_SHIPPING_THRESHOLD || cartState.discount?.type === "free_shipping");

  // Fetch per-location stock for SKU items to validate pickup availability
  const skuItems = items.filter((i): i is CartSkuItem => i.type === "sku_product");
  const skuProductIds = skuItems.map((s) => s.skuProductId);

  useEffect(() => {
    if (skuProductIds.length === 0) {
      setSkuStockByLocation({});
      return;
    }
    fetch("/api/checkout/sku-stock-locations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productIds: skuProductIds }),
    })
      .then((r) => r.json())
      .then((data) => setSkuStockByLocation(data.locations ?? {}))
      .catch(() => setSkuStockByLocation({}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(skuProductIds)]);

  const [known, setKnown] = useState(false);
  useEffect(() => setKnown(true), []);
  const pickupMethods = getPickupMethods(items, skuStockByLocation, known);
  const allMethods = [...DELIVERY_METHODS, ...pickupMethods];
  const activeMethod = allMethods.find((m) => m.id === selected);
  // Pakkeshop-panelet toner ind, når kunden selv vælger metoden (ikke ved indlæsning).
  const methodChanged = useHasChanged(selected);

  return (
    <fieldset>
      <legend className="mb-3 font-display text-lg font-bold tracking-tight text-charcoal">
        Levering
      </legend>
      <div className="space-y-2">
        {allMethods.map((method) => {
          const isSelected = selected === method.id;
          const isDisabled = method.disabled === true;

          return (
            <label
              key={method.id}
              className={[
                "press flex items-center gap-4 rounded-xl border p-4",
                isDisabled
                  ? "cursor-not-allowed border-stone-200 bg-stone-50 opacity-50"
                  : isSelected
                    ? "cursor-pointer border-green-eco bg-green-eco/5"
                    : "cursor-pointer border-sand bg-warm-white hover:border-charcoal/30",
              ].join(" ")}
            >
              <input
                type="radio"
                name="shipping"
                value={method.id}
                checked={isSelected}
                disabled={isDisabled}
                onChange={() => !isDisabled && onSelect(method.id, method.cost)}
                className="h-4 w-4 accent-green-eco disabled:accent-stone-300"
              />
              <div className="flex flex-1 items-center justify-between gap-2">
                <div>
                  <p className={[
                    "text-sm font-medium",
                    isDisabled ? "text-stone-400" : "text-charcoal",
                  ].join(" ")}>
                    {method.label}
                  </p>
                  <p className={[
                    "text-xs",
                    isDisabled ? "text-stone-400" : "text-gray-500",
                  ].join(" ")}>
                    {method.description}
                  </p>
                </div>
                <span className={[
                  "shrink-0 text-sm font-semibold",
                  isDisabled ? "text-stone-400" : "text-charcoal",
                ].join(" ")}>
                  {method.cost === 0 ? (
                    "Gratis"
                  ) : freeShipping ? (
                    <>
                      Gratis{" "}
                      <s className="ml-1 font-normal text-stone-400">{formatOere(method.cost)}</s>
                    </>
                  ) : (
                    formatOere(method.cost)
                  )}
                </span>
              </div>
            </label>
          );
        })}
      </div>

      {activeMethod?.requiresPickupPoint && (
        <div className={`mt-3 rounded-xl border border-sand bg-warm-white p-4${methodChanged ? " reveal-in" : ""}`}>
          <p className="mb-3 text-sm font-medium text-charcoal">Vælg pakkeshop</p>
          {onZipcode && (
            <div className="mb-3">
              <label htmlFor="pickup-zip" className="mb-1 block text-xs font-medium text-charcoal">
                Dit postnummer
              </label>
              <input
                id="pickup-zip"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={4}
                value={zipcode}
                onChange={(e) => onZipcode(e.target.value.replace(/\D/g, "").slice(0, 4))}
                className="w-32 rounded-lg border border-sand bg-white px-3 py-2 text-base sm:text-sm text-charcoal placeholder-gray-400 focus:border-green-eco focus:outline-none focus:ring-1 focus:ring-green-eco"
                placeholder="7100"
              />
            </div>
          )}
          <PickupPointPicker
            zipcode={zipcode}
            selected={pickupPoint}
            onSelect={(point) => onPickupPoint?.(point)}
          />
        </div>
      )}
    </fieldset>
  );
}
