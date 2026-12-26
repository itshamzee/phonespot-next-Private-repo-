"use client";

import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { focusWithoutScroll, revealTop } from "@/lib/reveal";
import { isValidEmail, isValidPhone } from "@/lib/contact-validation";
import { useSearchParams } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";
import type {
  RepairBrand,
  RepairModel,
  RepairService,
} from "@/lib/supabase/types";
import { normalizeStoreId, type StoreId } from "@/lib/stores";
import { STORES, openedStoreIds, openingHoursShort, type StoreLocationConfig } from "@/lib/store-config";
import Link from "next/link";
import styles from "./repair.module.css";
import { repairServiceLabel } from "./service-label";
import { BLACK_NOVEMBER, repairDiscountPercentFor, volumeRepairPercent } from "@/lib/campaign/black-november";
import { useBlackNovember } from "@/lib/campaign/use-black-november";

/** Samme prisformat som prissiderne: 1.899 kr. */
const kr = (n: number) => n.toLocaleString("da-DK") + " kr.";
import { PC_BRAND_SLUGS } from "@/lib/repairs/pc-catalog";
import { isQuoteBookable, priceOrQuoteLabel, withModelNumber } from "@/lib/repairs/quote-only";
import { normalizeTrackStore, trackRepairBooking, trackRepairBookingStep } from "@/lib/tracking/events";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const STEPS = [
  { label: "Enhed", icon: "device" },
  { label: "Reparation", icon: "wrench" },
  { label: "Detaljer", icon: "user" },
  { label: "Aflevering", icon: "calendar" },
  { label: "Betal", icon: "check" },
] as const;

const TEMPERED_GLASS_PRICE = 99;

const DEVICE_COLORS = [
  { name: "Sort", hex: "#1c1c1e" },
  { name: "Hvid", hex: "#f2f2f0", border: true },
  { name: "Sølv", hex: "#c8c8cc" },
  { name: "Guld", hex: "#d4af6e" },
  { name: "Blå", hex: "#4a7fc1" },
  { name: "Lilla", hex: "#8e6abf" },
  { name: "Grøn", hex: "#3a8c5e" },
  { name: "Rød", hex: "#d94040" },
  { name: "Titan", hex: "#5a5a60" },
  { name: "Gul", hex: "#e0c040" },
];

/* ------------------------------------------------------------------ */
/*  Utility functions                                                  */
/* ------------------------------------------------------------------ */

function getAvailableDates(count: number): string[] {
  const dates: string[] = [];
  const d = new Date();
  d.setDate(d.getDate() + 1); // start from tomorrow
  while (dates.length < count) {
    const day = d.getDay();
    if (day >= 1 && day <= 6) {
      // Mon-Sat
      dates.push(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
      );
    }
    d.setDate(d.getDate() + 1);
  }
  return dates;
}

function formatDateDanish(dateStr: string): string {
  return new Date(dateStr + "T12:00:00").toLocaleDateString("da-DK", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/** Kompakt åbningstidslinje for en butik, fx "Man–Fre 10–19 · Lør–Søn 10–17" */
const storeHoursLine = (hours: StoreLocationConfig["hours"]) => openingHoursShort(hours, "–");

function deviceDisplayName(brandName?: string, modelName?: string): string {
  const brand = brandName?.trim() ?? "";
  const model = modelName?.trim() ?? "";
  if (!brand) return model;
  if (!model) return brand;
  return model.toLocaleLowerCase("da-DK").startsWith(
    `${brand.toLocaleLowerCase("da-DK")} `,
  )
    ? model
    : `${brand} ${model}`;
}

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface CustomerInfo {
  name: string;
  email: string;
  phone: string;
  description: string;
  modelNumber: string;
}

interface DeviceBooking {
  id: string;
  brandId: string;
  modelId: string;
  color: string;
  serviceIds: Set<string>;
  includesTemperedGlass: boolean;
}

/* ------------------------------------------------------------------ */
/*  Step Icons                                                         */
/* ------------------------------------------------------------------ */

function ProgressBar({ current }: { current: number }) {
  return (
    <nav aria-label="Bookingtrin" className={styles.progress}>
      <ol>
        {STEPS.map(({ label }, index) => (
          <li
            key={label}
            aria-current={index === current ? "step" : undefined}
            data-complete={index < current}
          >
            <span aria-hidden="true">{index + 1}</span>
            <span className={styles.stepLabel}>{label}</span>
          </li>
        ))}
      </ol>
      <p className={styles.progressCaption}>
        Trin {current + 1} af {STEPS.length} · {STEPS[current].label}
      </p>
    </nav>
  );
}

function NavButtons({
  step,
  canNext,
  onPrev,
  onNext,
  isSubmitting,
  isLast,
}: {
  step: number;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  isSubmitting?: boolean;
  isLast?: boolean;
}) {
  if (isLast) return null;

  return (
    <div className="mt-10 flex justify-between gap-4">
      {step > 0 ? (
        <button
          type="button"
          onClick={onPrev}
          className="press flex items-center gap-2 rounded-full border border-soft-grey bg-white px-6 py-3 text-sm font-bold text-charcoal hover:bg-sand"
        >
          <svg viewBox="0 0 16 16" fill="currentColor" className="h-3.5 w-3.5">
            <path
              fillRule="evenodd"
              d="M9.78 4.22a.75.75 0 0 1 0 1.06L7.06 8l2.72 2.72a.75.75 0 1 1-1.06 1.06L5.47 8.53a.75.75 0 0 1 0-1.06l3.25-3.25a.75.75 0 0 1 1.06 0Z"
              clipRule="evenodd"
            />
          </svg>
          Tilbage
        </button>
      ) : (
        <div />
      )}
      <button
        type="button"
        onClick={onNext}
        disabled={!canNext || isSubmitting}
        className="press flex items-center gap-2 rounded-full bg-green-eco px-8 py-3 text-sm font-bold text-white hover:bg-green-eco/90 hover-fine:shadow-raised active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
      >
        {isSubmitting ? (
          <>
            <svg
              className="h-4 w-4 animate-spin"
              viewBox="0 0 24 24"
              fill="none"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
            Sender...
          </>
        ) : isLast ? (
          <>
            Send reparationsanmodning
            <svg
              viewBox="0 0 16 16"
              fill="currentColor"
              className="h-3.5 w-3.5"
            >
              <path
                fillRule="evenodd"
                d="M8 14a.75.75 0 0 1-.75-.75V4.56L4.03 7.78a.75.75 0 0 1-1.06-1.06l4.5-4.5a.75.75 0 0 1 1.06 0l4.5 4.5a.75.75 0 0 1-1.06 1.06L8.75 4.56v8.69A.75.75 0 0 1 8 14Z"
                clipRule="evenodd"
              />
            </svg>
          </>
        ) : (
          <>
            Næste
            <svg
              viewBox="0 0 16 16"
              fill="currentColor"
              className="h-3.5 w-3.5"
            >
              <path
                fillRule="evenodd"
                d="M6.22 4.22a.75.75 0 0 1 1.06 0l3.25 3.25a.75.75 0 0 1 0 1.06l-3.25 3.25a.75.75 0 0 1-1.06-1.06L8.94 8 6.22 5.28a.75.75 0 0 1 0-1.06Z"
                clipRule="evenodd"
              />
            </svg>
          </>
        )}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Device Tabs                                                        */
/* ------------------------------------------------------------------ */

function DeviceTabs({
  deviceBookings,
  activeDeviceIndex,
  brands,
  modelsMap,
  onSelect,
  onAdd,
  onRemove,
}: {
  deviceBookings: DeviceBooking[];
  activeDeviceIndex: number;
  brands: RepairBrand[];
  modelsMap: Map<string, RepairModel[]>;
  onSelect: (i: number) => void;
  onAdd: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="mb-6">
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {deviceBookings.map((booking, i) => {
          const brand = brands.find((b) => b.id === booking.brandId);
          const models = modelsMap.get(booking.id) ?? [];
          const model = models.find((m) => m.id === booking.modelId);
          return (
            <button
              key={booking.id}
              type="button"
              aria-pressed={i === activeDeviceIndex}
              onClick={() => onSelect(i)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition-all ${
                i === activeDeviceIndex
                  ? "bg-green-eco text-white shadow-rest"
                  : "border border-soft-grey bg-white text-charcoal hover:border-green-eco/30"
              }`}
            >
              Enhed {i + 1}
              {model && (
                <span className="font-normal opacity-80">
                  — {deviceDisplayName(brand?.name, model.name)}
                </span>
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onAdd}
          className="flex items-center gap-1 whitespace-nowrap rounded-full border-2 border-dashed border-green-eco/30 px-4 py-2 text-sm font-bold text-green-eco transition-all hover:border-green-eco/50 hover:bg-green-eco/5"
        >
          <svg viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4">
            <path d="M8.75 3.75a.75.75 0 0 0-1.5 0v3.5h-3.5a.75.75 0 0 0 0 1.5h3.5v3.5a.75.75 0 0 0 1.5 0v-3.5h3.5a.75.75 0 0 0 0-1.5h-3.5v-3.5Z" />
          </svg>
          Tilføj enhed
        </button>
      </div>
      {deviceBookings.length > 1 && (
        <button
          type="button"
          onClick={onRemove}
          className="-mx-2 mt-1 inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-red-500 hover:underline"
        >
          Fjern enhed {activeDeviceIndex + 1}
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export function BookingWizard({ campaignActive = false }: { campaignActive?: boolean } = {}) {
  const blackNovember = useBlackNovember(campaignActive);
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createBrowserClient(), []);

  const [step, setStep] = useState(0);
  const wizardRef = useRef<HTMLDivElement>(null);
  const previousStep = useRef(0);
  useEffect(() => {
    if (previousStep.current !== step) {
      focusWithoutScroll(wizardRef.current?.querySelector<HTMLHeadingElement>("h2"));
      revealTop(wizardRef.current);
    }
    previousStep.current = step;
  }, [step]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    success: boolean;
    ticketId?: string;
    ticketNumber?: string | null;
    error?: string;
  } | null>(null);
  const successRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!submitResult?.success) return;
    focusWithoutScroll(successRef.current?.querySelector<HTMLElement>("h2, h3"));
    revealTop(successRef.current);
  }, [submitResult?.success]);

  /* ---- multi-device state ---- */
  const [deviceBookings, setDeviceBookings] = useState<DeviceBooking[]>([
    {
      id: crypto.randomUUID(),
      brandId: "",
      modelId: "",
      color: "",
      serviceIds: new Set(),
      includesTemperedGlass: false,
    },
  ]);
  const [activeDeviceIndex, setActiveDeviceIndex] = useState(0);

  /* ---- global brands (fetched once) ---- */
  const [brands, setBrands] = useState<RepairBrand[]>([]);
  const [brandsLoading, setBrandsLoading] = useState(true);

  /* ---- per-device models and services ---- */
  const [modelsMap, setModelsMap] = useState<Map<string, RepairModel[]>>(
    new Map(),
  );
  const [servicesMap, setServicesMap] = useState<Map<string, RepairService[]>>(
    new Map(),
  );
  const [modelsLoadingSet, setModelsLoadingSet] = useState<Set<string>>(
    new Set(),
  );
  const [servicesLoadingSet, setServicesLoadingSet] = useState<Set<string>>(
    new Set(),
  );

  /* ---- step 3: customer ---- */
  const [customer, setCustomer] = useState<CustomerInfo>({
    name: "",
    email: "",
    phone: "",
    description: "",
    modelNumber: "",
  });
  const [blurred, setBlurred] = useState<{ email?: boolean; phone?: boolean }>({});
  const emailError = !!(blurred.email && customer.email.trim() && !isValidEmail(customer.email));
  const phoneError = !!(blurred.phone && customer.phone.trim() && !isValidPhone(customer.phone));

  /* ---- step 4: store + date ---- */
  // Prefill via ?store=vejle|slagelse — læses ved mount, så butikssiderne
  // kan linke direkte ind i et forudvalgt flow.
  const [storeId, setStoreId] = useState<StoreId | null>(() =>
    openedStoreIds().find((id) => id === normalizeStoreId(searchParams.get("store"))) ?? null,
  );
  const [preferredDate, setPreferredDate] = useState("");

  const selectedStore = storeId ? STORES[storeId] : null;

  /* ---- active device shorthand ---- */
  const activeDevice = deviceBookings[activeDeviceIndex];
  const activeDeviceType = brands.find((b) => b.id === activeDevice?.brandId)?.device_type;
  const activeAllowsGlass =
    activeDeviceType !== "appliance" &&
    activeDeviceType !== "console" &&
    activeDeviceType !== "laptop";
  // Farven betyder noget for telefondele, ikke for en pc.
  const activeIsPc = PC_BRAND_SLUGS.has(
    brands.find((b) => b.id === activeDevice?.brandId)?.slug ?? "",
  );
  const activeModels = activeDevice
    ? (modelsMap.get(activeDevice.id) ?? [])
    : [];
  const activeServices = activeDevice
    ? (servicesMap.get(activeDevice.id) ?? [])
    : [];
  const isActiveModelsLoading = activeDevice
    ? modelsLoadingSet.has(activeDevice.id)
    : false;
  const isActiveServicesLoading = activeDevice
    ? servicesLoadingSet.has(activeDevice.id)
    : false;

  /* ---- price calculations across all devices ---- */
  const subtotal = deviceBookings.reduce((sum, booking) => {
    const deviceServices = (servicesMap.get(booking.id) ?? []).filter((s) =>
      booking.serviceIds.has(s.id),
    );
    return (
      sum +
      deviceServices.reduce((s, svc) => s + svc.price_dkk, 0) +
      (booking.includesTemperedGlass ? TEMPERED_GLASS_PRICE : 0)
    );
  }, 0);

  // Mængderabatten tæller kun reparationer med en listepris. Et tjek uden pris
  // må hverken udløse rabat eller hæve rabatten på de andre linjer.
  const pricedServiceCount = deviceBookings.reduce(
    (sum, booking) =>
      sum +
      (servicesMap.get(booking.id) ?? []).filter(
        (s) => booking.serviceIds.has(s.id) && s.price_dkk > 0,
      ).length,
    0,
  );
  const discountPercent = repairDiscountPercentFor(pricedServiceCount, blackNovember);
  const discountIsCampaign =
    blackNovember && volumeRepairPercent(pricedServiceCount) <= BLACK_NOVEMBER.repairPercent;
  const discountAmount = Math.round(subtotal * (discountPercent / 100));
  const totalPrice = subtotal - discountAmount;

  // Computerreparationer uden listepris: kunden booker et tjek og får en fast
  // pris ved disken. De kan ikke betales online, for der er intet beløb endnu.
  const hasQuoteOnly = deviceBookings.some((booking) =>
    (servicesMap.get(booking.id) ?? []).some(
      (s) => booking.serviceIds.has(s.id) && !(s.price_dkk > 0),
    ),
  );
  const totalLabel = !hasQuoteOnly
    ? kr(totalPrice)
    : totalPrice > 0
      ? `${kr(totalPrice)} + pris efter tjek`
      : "Fast pris efter tjek";
  const asksModelNumber = deviceBookings.some((booking) => {
    const brand = brands.find((b) => b.id === booking.brandId);
    return !!brand && PC_BRAND_SLUGS.has(brand.slug);
  });

  const availableDates = useMemo(() => getAvailableDates(12), []);

  /* ---------------------------------------------------------------- */
  /*  Data fetching                                                    */
  /* ---------------------------------------------------------------- */

  // Fetch brands once
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("repair_brands")
        .select("*")
        .eq("active", true)
        .order("sort_order");
      setBrands((data as RepairBrand[]) ?? []);
      setBrandsLoading(false);
    })();
  }, [supabase]);

  // Fetch models when a device's brandId changes
  const fetchModelsForDevice = useCallback(
    async (deviceId: string, brandId: string) => {
      if (!brandId) {
        setModelsMap((prev) => {
          const next = new Map(prev);
          next.delete(deviceId);
          return next;
        });
        return;
      }
      setModelsLoadingSet((prev) => new Set(prev).add(deviceId));
      const { data } = await supabase
        .from("repair_models")
        .select("*")
        .eq("brand_id", brandId)
        .eq("active", true)
        .order("sort_order");
      setModelsMap((prev) => {
        const next = new Map(prev);
        next.set(deviceId, (data as RepairModel[]) ?? []);
        return next;
      });
      setModelsLoadingSet((prev) => {
        const next = new Set(prev);
        next.delete(deviceId);
        return next;
      });
    },
    [supabase],
  );

  // Fetch services when a device's modelId changes
  const fetchServicesForDevice = useCallback(
    async (deviceId: string, modelId: string) => {
      if (!modelId) {
        setServicesMap((prev) => {
          const next = new Map(prev);
          next.delete(deviceId);
          return next;
        });
        return;
      }
      setServicesLoadingSet((prev) => new Set(prev).add(deviceId));
      const { data } = await supabase
        .from("repair_services")
        .select("*")
        .eq("model_id", modelId)
        .eq("active", true)
        .order("sort_order");
      setServicesMap((prev) => {
        const next = new Map(prev);
        next.set(deviceId, (data as RepairService[]) ?? []);
        return next;
      });
      setServicesLoadingSet((prev) => {
        const next = new Set(prev);
        next.delete(deviceId);
        return next;
      });
    },
    [supabase],
  );

  /* ---------------------------------------------------------------- */
  /*  Device mutation helpers                                          */
  /* ---------------------------------------------------------------- */

  const updateDeviceBrand = useCallback(
    (deviceId: string, brandId: string) => {
      setDeviceBookings((prev) =>
        prev.map((b) =>
          b.id === deviceId
            ? {
                ...b,
                brandId,
                modelId: "",
                serviceIds: new Set(),
                includesTemperedGlass: false,
              }
            : b,
        ),
      );
      // Clear stale services when brand changes
      setServicesMap((prev) => {
        const next = new Map(prev);
        next.delete(deviceId);
        return next;
      });
      fetchModelsForDevice(deviceId, brandId);
    },
    [fetchModelsForDevice],
  );

  const updateDeviceModel = useCallback(
    (deviceId: string, modelId: string) => {
      setDeviceBookings((prev) =>
        prev.map((b) =>
          b.id === deviceId
            ? {
                ...b,
                modelId,
                serviceIds: new Set(),
                includesTemperedGlass: false,
              }
            : b,
        ),
      );
      fetchServicesForDevice(deviceId, modelId);
    },
    [fetchServicesForDevice],
  );

  const updateDeviceColor = useCallback((deviceId: string, color: string) => {
    setDeviceBookings((prev) =>
      prev.map((b) => (b.id === deviceId ? { ...b, color } : b)),
    );
  }, []);

  const toggleServiceForDevice = useCallback(
    (deviceId: string, serviceId: string) => {
      setDeviceBookings((prev) =>
        prev.map((booking) => {
          if (booking.id !== deviceId) return booking;
          const next = new Set(booking.serviceIds);
          if (next.has(serviceId)) next.delete(serviceId);
          else {
            const deviceServices = servicesMap.get(deviceId) ?? [];
            const service = deviceServices.find(
              (item) => item.id === serviceId,
            );
            if (service) {
              const category = service.service_category || service.name;
              for (const sibling of deviceServices) {
                if ((sibling.service_category || sibling.name) === category)
                  next.delete(sibling.id);
              }
            }
            next.add(serviceId);
          }
          return { ...booking, serviceIds: next };
        }),
      );
    },
    [servicesMap],
  );

  const toggleTemperedGlassForDevice = useCallback((deviceId: string) => {
    setDeviceBookings((prev) =>
      prev.map((b) =>
        b.id === deviceId
          ? { ...b, includesTemperedGlass: !b.includesTemperedGlass }
          : b,
      ),
    );
  }, []);

  const addDevice = useCallback(() => {
    const newDevice: DeviceBooking = {
      id: crypto.randomUUID(),
      brandId: "",
      modelId: "",
      color: "",
      serviceIds: new Set(),
      includesTemperedGlass: false,
    };
    setDeviceBookings((prev) => [...prev, newDevice]);
    setActiveDeviceIndex(deviceBookings.length);
  }, [deviceBookings.length]);

  const removeActiveDevice = useCallback(() => {
    setDeviceBookings((prev) => {
      if (prev.length <= 1) return prev;
      const removed = prev[activeDeviceIndex];
      // Clean up maps for removed device
      setModelsMap((m) => {
        const next = new Map(m);
        next.delete(removed.id);
        return next;
      });
      setServicesMap((s) => {
        const next = new Map(s);
        next.delete(removed.id);
        return next;
      });
      return prev.filter((_, i) => i !== activeDeviceIndex);
    });
    setActiveDeviceIndex((prev) => Math.max(0, prev - 1));
  }, [activeDeviceIndex]);

  /* ---- pre-fill first device from URL params ---- */
  useEffect(() => {
    if (brands.length === 0) return;
    const brandSlug = searchParams.get("brand");
    if (!brandSlug) return;
    const matchedBrand = brands.find((b) => b.slug === brandSlug);
    if (matchedBrand && deviceBookings[0]?.brandId === "") {
      const deviceId = deviceBookings[0].id;
      setTimeout(() => updateDeviceBrand(deviceId, matchedBrand.id), 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brands, searchParams]);

  useEffect(() => {
    if (activeModels.length === 0) return;
    const modelSlug = searchParams.get("model");
    if (!modelSlug) return;
    const matchedModel = activeModels.find((m) => m.slug === modelSlug);
    if (matchedModel && activeDevice?.modelId === "") {
      const deviceId = activeDevice.id;
      setTimeout(() => updateDeviceModel(deviceId, matchedModel.id), 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModels, searchParams]);

  useEffect(() => {
    if (activeServices.length === 0) return;
    const serviceSlug = searchParams.get("service");
    if (!serviceSlug) return;
    const matchedService = activeServices.find((s) => s.slug === serviceSlug);
    if (
      matchedService &&
      (matchedService.price_dkk > 0 ||
        isQuoteBookable(matchedService.price_dkk, activeDeviceType)) &&
      activeDevice?.serviceIds.size === 0
    ) {
      const deviceId = activeDevice.id;
      setTimeout(() => {
        setDeviceBookings((prev) =>
          prev.map((b) =>
            b.id === deviceId
              ? { ...b, serviceIds: new Set([matchedService.id]) }
              : b,
          ),
        );
      }, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeServices, searchParams]);

  /* ---------------------------------------------------------------- */
  /*  Other handlers                                                   */
  /* ---------------------------------------------------------------- */

  const handleCustomerChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { name, value } = e.target;
      setCustomer((prev) => ({ ...prev, [name]: value }));
    },
    [],
  );

  const canGoNext = useMemo(() => {
    switch (step) {
      case 0:
        // All devices must have brand and model selected
        return deviceBookings.every((b) => !!b.brandId && !!b.modelId);
      case 1:
        // All devices must have at least one service selected
        return deviceBookings.every((b) => b.serviceIds.size > 0);
      case 2:
        return !!(
          customer.name.trim() &&
          isValidEmail(customer.email) &&
          isValidPhone(customer.phone)
        );
      case 3:
        // Butik er påkrævet — en reparation uden butik kan ikke håndteres
        return storeId !== null && !!preferredDate;
      case 4:
        return true;
      default:
        return false;
    }
  }, [step, deviceBookings, customer, preferredDate, storeId]);

  const buildPayload = () => {
    const firstBooking = deviceBookings[0];
    const firstBrand = brands.find((b) => b.id === firstBooking?.brandId);
    const firstModels = firstBooking
      ? (modelsMap.get(firstBooking.id) ?? [])
      : [];
    const firstModel = firstModels.find((m) => m.id === firstBooking?.modelId);
    const firstServices = firstBooking
      ? (servicesMap.get(firstBooking.id) ?? []).filter((s) =>
          firstBooking.serviceIds.has(s.id),
        )
      : [];

    return {
      customer_name: customer.name.trim(),
      customer_email: customer.email.trim(),
      customer_phone: customer.phone.trim(),
      issue_description:
        withModelNumber(
          customer.description,
          asksModelNumber ? customer.modelNumber : "",
        ) || "Booking via reparationsguiden",
      preferred_date: preferredDate,
      store_id: storeId,
      // Backward-compatible top-level fields from first device
      device_type: firstBrand?.name ?? "",
      device_model: firstModel?.name ?? "",
      service_type: firstServices.map((s) => s.name).join(", "),
      selected_services: firstServices.map((s) => ({
        id: s.id,
        name: s.name,
        price_dkk: s.price_dkk,
      })),
      includes_tempered_glass: firstBooking?.includesTemperedGlass ?? false,
      // All devices
      devices: deviceBookings.map((booking) => {
        const brand = brands.find((b) => b.id === booking.brandId);
        const models = modelsMap.get(booking.id) ?? [];
        const model = models.find((m) => m.id === booking.modelId);
        const deviceServices = (servicesMap.get(booking.id) ?? []).filter((s) =>
          booking.serviceIds.has(s.id),
        );
        return {
          device_type: brand?.name ?? "",
          device_model: model?.name ?? "",
          service_type: deviceServices.map((s) => s.name).join(", "),
          selected_services: deviceServices.map((s) => ({
            id: s.id,
            name: s.name,
            price_dkk: s.price_dkk,
          })),
          includes_tempered_glass: booking.includesTemperedGlass,
        };
      }),
      total_price_dkk: totalPrice,
      discount_percent: discountPercent,
    };
  };

  /** "Betal i butikken" — existing flow, no payment */
  const handleSubmitNoPay = async () => {
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/repairs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json();
      if (res.ok) {
        setSubmitResult({ success: true, ticketId: data.ticketId, ticketNumber: data.ticketNumber });
        {
          const p = buildPayload();
          trackRepairBooking({
            store: normalizeTrackStore(p.store_id),
            brand: p.device_type,
            model: p.device_model,
            service: p.service_type,
            value: p.total_price_dkk,
            eventId: data.ticketId ? `repair_${data.ticketId}` : undefined,
          });
        }
      } else {
        setSubmitResult({ success: false, error: data.error });
      }
    } catch {
      setSubmitResult({
        success: false,
        error: "Noget gik galt. Prøv igen senere.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  /** "Betal nu" — create Draft Order, redirect to Shopify checkout */
  const handleSubmitAndPay = async () => {
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/repairs/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json();
      if (res.ok && data.invoiceUrl) {
        window.location.href = data.invoiceUrl;
      } else {
        setSubmitResult({
          success: false,
          error: data.error || "Kunne ikke oprette betaling",
        });
        setIsSubmitting(false);
      }
    } catch {
      setSubmitResult({
        success: false,
        error: "Noget gik galt. Prøv igen senere.",
      });
      setIsSubmitting(false);
    }
  };

  // Mål frafald pr. trin: hvert trin sendes kun første gang kunden når det.
  const furthestTracked = useRef(-1);
  useEffect(() => {
    if (step <= furthestTracked.current) return;
    furthestTracked.current = step;
    trackRepairBookingStep({ stepNumber: step + 1, stepName: STEPS[step].label });
  }, [step]);

  const goNext = () => setStep((s) => Math.min(s + 1, 4));
  const goPrev = () => setStep((s) => Math.max(s - 1, 0));

  /* ---------------------------------------------------------------- */
  /*  Success screen                                                   */
  /* ---------------------------------------------------------------- */

  if (submitResult?.success) {
    return (
      <div ref={successRef} className="rounded-2xl border border-green-eco/20 bg-green-eco/5 p-10 text-center">
        <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-green-eco shadow-raised">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth={2.5}
            className="h-10 w-10"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M5 13l4 4L19 7"
            />
          </svg>
        </div>
        <h2
          tabIndex={-1}
          className="font-body text-2xl font-bold text-charcoal"
        >
          Din reparation er booket
        </h2>
        <p className="mt-3 text-gray">
          Bookingen er gået igennem. Vi har sendt en bekræftelse til{" "}
          <span className="font-semibold text-charcoal [overflow-wrap:anywhere]">{customer.email}</span>{" "}
          — tjek evt. din spam-mappe.
        </p>
        {submitResult.ticketId && (
          <p className="mt-4 rounded-lg bg-white p-3 text-sm text-gray">
            Sagsnummer:{" "}
            <span className="font-mono font-bold text-charcoal">
              {submitResult.ticketNumber || submitResult.ticketId.slice(0, 8)}
            </span>
          </p>
        )}
        {submitResult.ticketId && (
          <Link
            href={`/reparation/status/${submitResult.ticketId}`}
            className="mt-5 inline-flex rounded-full bg-charcoal px-6 py-3 text-sm font-semibold text-white hover:opacity-90"
          >
            Følg din reparation
          </Link>
        )}
        {preferredDate && (
          <p className="mt-2 text-sm text-gray">
            Ønsket aflevering:{" "}
            <span className="font-medium text-charcoal">
              {formatDateDanish(preferredDate)}
              {selectedStore
                ? ` i ${selectedStore.name}, ${selectedStore.street}`
                : ""}
            </span>
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-2">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            className="h-5 w-5 text-green-eco"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          <span className="text-sm font-bold text-green-eco">
            Oplysninger om din reparation
          </span>
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------------- */
  /*  Styles                                                           */
  /* ---------------------------------------------------------------- */

  const inputStyles =
    "w-full rounded-xl border border-soft-grey bg-white px-4 py-3.5 text-charcoal placeholder:text-gray/50 focus:border-green-eco focus:outline-none focus:ring-2 focus:ring-green-eco/20 transition-all";

  const labelStyles = "text-sm font-bold text-charcoal";

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  return (
    <div ref={wizardRef} className={styles.wizard}>
      <ProgressBar current={step} />

      {submitResult?.error && (
        <div
          role="alert"
          className="reveal-in mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-5 w-5 shrink-0"
          >
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"
              clipRule="evenodd"
            />
          </svg>
          {submitResult.error}
        </div>
      )}

      {/* ---- Step 1: Enhed ---- */}
      {step === 0 && (
        <div className="space-y-6">
          <div>
            <h2
              tabIndex={-1}
              className="font-body text-xl font-bold text-charcoal"
            >
              Vælg din enhed
            </h2>
            <p className="mt-1 text-sm text-gray">
              Vælg mærke og model for at se tilgængelige reparationer. Du kan
              tilføje flere enheder.
            </p>
          </div>

          <DeviceTabs
            deviceBookings={deviceBookings}
            activeDeviceIndex={activeDeviceIndex}
            brands={brands}
            modelsMap={modelsMap}
            onSelect={setActiveDeviceIndex}
            onAdd={() => {
              addDevice();
              setStep(0);
            }}
            onRemove={removeActiveDevice}
          />

          {activeDevice && (
            <>
              <div className="flex flex-col gap-2">
                <label htmlFor="brand" className={labelStyles}>
                  Mærke
                </label>
                {brandsLoading ? (
                  <div className="flex items-center gap-2 py-3 text-sm text-gray">
                    <svg
                      className="h-4 w-4 animate-spin"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    Indlæser mærker...
                  </div>
                ) : (
                  <select
                    id="brand"
                    value={activeDevice.brandId}
                    onChange={(e) =>
                      updateDeviceBrand(activeDevice.id, e.target.value)
                    }
                    className={inputStyles}
                  >
                    <option value="">Vælg mærke...</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="model" className={labelStyles}>
                  Model
                </label>
                {isActiveModelsLoading ? (
                  <div className="flex items-center gap-2 py-3 text-sm text-gray">
                    <svg
                      className="h-4 w-4 animate-spin"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    Indlæser modeller...
                  </div>
                ) : (
                  <select
                    id="model"
                    value={activeDevice.modelId}
                    onChange={(e) =>
                      updateDeviceModel(activeDevice.id, e.target.value)
                    }
                    disabled={!activeDevice.brandId}
                    className={inputStyles}
                  >
                    <option value="">
                      {activeDevice.brandId
                        ? "Vælg model..."
                        : "Vælg mærke først..."}
                    </option>
                    {activeModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {!brandsLoading && brands.length === 0 && (
                <div className={styles.empty}>
                  <p>Vi kan ikke vise mærker lige nu.</p>
                  <Link href="/kontakt">Få hjælp til din model</Link>
                </div>
              )}
              {activeDevice.brandId &&
                !isActiveModelsLoading &&
                activeModels.length === 0 && (
                  <div className={styles.empty}>
                    <p>Vi kan ikke vise modeller for dette mærke lige nu.</p>
                    <Link href="/kontakt">Få hjælp til din model</Link>
                  </div>
                )}

              {/* Color selector */}
              {activeDevice.modelId && !activeIsPc && (
                <div className="flex flex-col gap-3">
                  <label className={labelStyles}>
                    Hvilken farve har din enhed?
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {DEVICE_COLORS.map((c) => {
                      const isSelected = activeDevice.color === c.name;
                      return (
                        <button
                          key={c.name}
                          type="button"
                          title={c.name}
                          aria-pressed={isSelected}
                          onClick={() =>
                            updateDeviceColor(
                              activeDevice.id,
                              isSelected ? "" : c.name,
                            )
                          }
                          className={`flex items-center gap-2 rounded-full border-2 py-1.5 pl-1.5 pr-3 text-xs font-semibold transition-all ${
                            isSelected
                              ? "border-charcoal bg-charcoal text-white"
                              : "border-soft-grey bg-white text-charcoal hover:border-charcoal/30"
                          }`}
                        >
                          <span
                            className="h-5 w-5 shrink-0 rounded-full"
                            style={{
                              background: c.hex,
                              border: c.border
                                ? "1px solid #d1d5db"
                                : undefined,
                              boxShadow: isSelected
                                ? "0 0 0 2px white, 0 0 0 3px #1c1c1e"
                                : undefined,
                            }}
                          />
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Incomplete devices warning */}
              {deviceBookings.length > 1 && !canGoNext && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  <svg
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="h-4 w-4 shrink-0 text-amber-500"
                  >
                    <path
                      fillRule="evenodd"
                      d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Alle enheder skal have valgt mærke og model.
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ---- Step 2: Reparation ---- */}
      {step === 1 && (
        <div className="reveal-in md:grid md:grid-cols-[1fr_280px] md:gap-8 md:items-start">
          {/* Left column: service list */}
          <div className="space-y-6">
            <div>
              <h2
                tabIndex={-1}
                className="font-body text-xl font-bold text-charcoal"
              >
                Tilføj reparationer til booking
              </h2>
              <p className="mt-1 text-sm text-gray">
                Vælg de reparationer, du ønsker. Priserne er i danske kroner
                inklusive moms. Din samlede pris vises i oversigten.
              </p>
            </div>

            <DeviceTabs
              deviceBookings={deviceBookings}
              activeDeviceIndex={activeDeviceIndex}
              brands={brands}
              modelsMap={modelsMap}
              onSelect={setActiveDeviceIndex}
              onAdd={() => {
                addDevice();
                setStep(0);
              }}
              onRemove={removeActiveDevice}
            />

            {activeDevice && (
              <>
                {isActiveServicesLoading ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-gray">
                    <svg
                      className="h-5 w-5 animate-spin"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    Indlæser reparationer...
                  </div>
                ) : activeServices.length === 0 ? (
                  <div className={styles.empty}>
                    <p>
                      Ingen reparationer tilgængelige for denne model endnu.
                    </p>
                    <Link href="/kontakt">Få hjælp til din reparation</Link>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-gray/70">
                      Klik på en reparation for at føje den til din booking
                    </p>
                    {activeServices.map((s) => {
                      const isChecked = activeDevice.serviceIds.has(s.id);
                      return (
                        <div
                          key={s.id}
                          className={styles.wizardService}
                          data-selected={isChecked}
                        >
                          {s.price_dkk > 0 ||
                          isQuoteBookable(s.price_dkk, activeDeviceType) ? (
                            <button
                              type="button"
                              aria-pressed={isChecked}
                              onClick={() =>
                                toggleServiceForDevice(activeDevice.id, s.id)
                              }
                            >
                              <span>
                                <strong>{repairServiceLabel(s)}</strong>
                                {s.estimated_minutes != null &&
                                  s.estimated_minutes > 0 && (
                                    <small>
                                      Forventet tid: ca. {s.estimated_minutes}{" "}
                                      min.
                                    </small>
                                  )}
                              </span>
                              <span>
                                <strong>{priceOrQuoteLabel(s.price_dkk)}</strong>
                                <small>
                                  {isChecked ? "Valgt −" : "Tilføj +"}
                                </small>
                              </span>
                            </button>
                          ) : (
                            <div className={styles.wizardUnavailable}>
                              <strong>{repairServiceLabel(s)}</strong>
                              <span>Pris på forespørgsel</span>
                              <Link href="/kontakt">
                                Kontakt os om {s.name}
                              </Link>
                            </div>
                          )}
                          {s.description && <p>{s.description}</p>}
                          {(s.includes || s.warranty_info || s.info_note) && (
                            <details className={styles.serviceDetails}>
                              <summary>Oplysninger om reparationen</summary>
                              {s.info_note && <p>{s.info_note}</p>}
                              {s.includes && <p>{s.includes}</p>}
                              {s.warranty_info && <p>{s.warranty_info}</p>}
                            </details>
                          )}
                        </div>
                      );
                    })}{" "}
                  </div>
                )}

                {/* Tempered glass upsell (kun telefon/tablet) */}
                {activeAllowsGlass && (
                <div
                  className={`rounded-xl border-2 p-4 transition-all ${
                    activeDevice.includesTemperedGlass
                      ? "border-green-eco bg-green-eco/5"
                      : "border-dashed border-green-eco/30 bg-green-eco/[0.02]"
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={activeDevice.includesTemperedGlass}
                    onClick={() =>
                      toggleTemperedGlassForDevice(activeDevice.id)
                    }
                    className="flex w-full cursor-pointer items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded-md border-2 transition-all ${
                          activeDevice.includesTemperedGlass
                            ? "border-green-eco bg-green-eco text-white"
                            : "border-green-eco/30"
                        }`}
                      >
                        {activeDevice.includesTemperedGlass && (
                          <svg
                            viewBox="0 0 16 16"
                            fill="currentColor"
                            className="h-3 w-3"
                          >
                            <path
                              fillRule="evenodd"
                              d="M12.416 3.376a.75.75 0 0 1 .208 1.04l-5 7.5a.75.75 0 0 1-1.154.114l-3-3a.75.75 0 0 1 1.06-1.06l2.353 2.353 4.493-6.74a.75.75 0 0 1 1.04-.207Z"
                              clipRule="evenodd"
                            />
                          </svg>
                        )}
                      </div>
                      <div>
                        <span className="shrink-0 whitespace-nowrap font-bold text-charcoal">
                          Tilføj beskyttelsesglas
                        </span>
                        <p className="text-xs text-gray">
                          Beskyt din skærm med hærdet glas
                        </p>
                      </div>
                    </div>
                    <span className="font-body font-bold text-green-eco">
                      {kr(TEMPERED_GLASS_PRICE)}
                    </span>
                  </button>
                </div>
                )}
              </>
            )}

            {/* Discount badge — based on total across all devices */}
            {discountPercent > 0 && (
              <div className="flex items-center gap-3 rounded-xl bg-green-eco/10 p-4">
                <span className="rounded-full bg-green-eco px-3 py-1.5 text-xs font-bold text-white">
                  -{discountPercent}%
                </span>
                <span className="text-sm font-medium text-charcoal">
                  {discountIsCampaign
                    ? "Black November: 10 % på alle reparationer"
                    : `Rabat ved ${pricedServiceCount} reparationer`}{" "}
                  — du sparer {kr(discountAmount)}
                </span>
              </div>
            )}

            {/* Running total — all devices */}
            {deviceBookings.some((b) => b.serviceIds.size > 0) && (
              <div className="mt-6 rounded-xl bg-charcoal/[0.03] p-4 space-y-3">
                {deviceBookings.map((booking) => {
                  const brand = brands.find((b) => b.id === booking.brandId);
                  const models = modelsMap.get(booking.id) ?? [];
                  const model = models.find((m) => m.id === booking.modelId);
                  const deviceServices = (
                    servicesMap.get(booking.id) ?? []
                  ).filter((s) => booking.serviceIds.has(s.id));
                  if (
                    deviceServices.length === 0 &&
                    !booking.includesTemperedGlass
                  )
                    return null;
                  return (
                    <div key={booking.id}>
                      <p className="text-xs font-bold text-green-eco">
                        {deviceDisplayName(brand?.name, model?.name)}
                      </p>
                      {deviceServices.map((s) => (
                        <div
                          key={s.id}
                          className="flex justify-between gap-3 text-sm"
                        >
                          <span className="min-w-0 [overflow-wrap:anywhere] text-charcoal">
                            {repairServiceLabel(s)}
                          </span>
                          <span className="shrink-0 whitespace-nowrap font-bold text-charcoal">
                            {priceOrQuoteLabel(s.price_dkk)}
                          </span>
                        </div>
                      ))}
                      {booking.includesTemperedGlass && (
                        <div className="flex justify-between gap-3 text-sm">
                          <span className="text-charcoal">
                            Beskyttelsesglas
                          </span>
                          <span className="shrink-0 whitespace-nowrap font-bold text-charcoal">
                            {kr(TEMPERED_GLASS_PRICE)}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
                {/* Total */}
                <div className="border-t border-soft-grey pt-3">
                  {discountPercent > 0 && (
                    <div className="flex justify-between text-sm text-gray">
                      <span>Subtotal</span>
                      <span className="line-through">{kr(subtotal)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-lg font-bold text-charcoal">
                    <span>Total</span>
                    <span className="text-green-eco">{totalLabel}</span>
                  </div>
                  <p className="mt-1 text-xs text-gray">
                    {hasQuoteOnly
                  ? "Vi ser på computeren ved disken og giver dig en fast pris, før vi går i gang."
                  : "Inkl. moms og reservedele"}
                  </p>
                </div>
              </div>
            )}

            {/* Incomplete devices warning */}
            {deviceBookings.length > 1 && !canGoNext && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <svg
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="h-4 w-4 shrink-0 text-amber-500"
                >
                  <path
                    fillRule="evenodd"
                    d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
                    clipRule="evenodd"
                  />
                </svg>
                Alle enheder skal have mindst én reparation valgt.
              </div>
            )}
          </div>
          {/* end left column */}

          {/* Right column: sticky Oversigt sidebar (desktop only) */}
          <div className="hidden md:block">
            <div className="sticky top-4 overflow-hidden rounded-2xl border border-soft-grey bg-white shadow-rest">
              {/* Header */}
              <div className="border-b border-soft-grey px-5 py-3">
                <div className="flex items-center gap-2">
                  <svg
                    viewBox="0 0 16 16"
                    fill="currentColor"
                    className="h-4 w-4 text-green-eco"
                  >
                    <path
                      fillRule="evenodd"
                      d="M12.416 3.376a.75.75 0 0 1 .208 1.04l-5 7.5a.75.75 0 0 1-1.154.114l-3-3a.75.75 0 0 1 1.06-1.06l2.353 2.353 4.493-6.74a.75.75 0 0 1 1.04-.207Z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span className="text-sm font-bold text-charcoal">
                    Du booker her
                  </span>
                </div>
              </div>

              <div className="p-5 space-y-4">
                {/* Device(s) */}
                {deviceBookings.map((booking) => {
                  const brand = brands.find((b) => b.id === booking.brandId);
                  const models = modelsMap.get(booking.id) ?? [];
                  const model = models.find((m) => m.id === booking.modelId);
                  const deviceServices = (
                    servicesMap.get(booking.id) ?? []
                  ).filter((s) => booking.serviceIds.has(s.id));
                  const colorDot = DEVICE_COLORS.find(
                    (c) => c.name === booking.color,
                  );
                  return (
                    <div key={booking.id} className="space-y-2">
                      {/* Device label */}
                      <div className="flex items-center gap-2">
                        {colorDot && (
                          <span
                            className="h-3 w-3 shrink-0 rounded-full border border-charcoal/20"
                            style={{ background: colorDot.hex }}
                          />
                        )}
                        <p className="text-xs font-bold text-charcoal/70 tracking-wide">
                          {deviceDisplayName(brand?.name, model?.name) || "—"}
                          {booking.color ? ` · ${booking.color}` : ""}
                        </p>
                      </div>
                      {/* Services */}
                      {deviceServices.length === 0 &&
                      !booking.includesTemperedGlass ? (
                        <p className="text-xs text-gray italic">
                          Ingen valgt endnu
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {deviceServices.map((s) => (
                            <div
                              key={s.id}
                              className="flex justify-between gap-3 text-sm"
                            >
                              <span className="min-w-0 [overflow-wrap:anywhere] text-charcoal/70">
                                {repairServiceLabel(s)}
                              </span>
                              <span className="shrink-0 whitespace-nowrap font-bold text-charcoal">
                                {priceOrQuoteLabel(s.price_dkk)}
                              </span>
                            </div>
                          ))}
                          {booking.includesTemperedGlass && (
                            <div className="flex justify-between gap-3 text-sm">
                              <span className="text-charcoal/70">
                                Beskyttelsesglas
                              </span>
                              <span className="shrink-0 whitespace-nowrap font-bold text-charcoal">
                                {kr(TEMPERED_GLASS_PRICE)}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Divider */}
                <div className="border-t border-soft-grey" />

                {/* Discount */}
                {discountPercent > 0 && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="rounded-full bg-green-eco/20 px-2 py-0.5 font-bold text-green-eco">
                      {discountIsCampaign ? `Black November -${discountPercent} %` : `-${discountPercent} % rabat`}
                    </span>
                    <span className="text-gray line-through">
                      {kr(subtotal)}
                    </span>
                  </div>
                )}

                {/* Total */}
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-bold text-gray">Total</span>
                  <span className="font-body text-2xl font-bold text-charcoal">
                    {totalPrice > 0 || hasQuoteOnly ? totalLabel : "—"}
                  </span>
                </div>
                {(totalPrice > 0 || hasQuoteOnly) && (
                  <p className="text-[11px] text-gray">
                    {hasQuoteOnly
                  ? "Vi ser på computeren ved disken og giver dig en fast pris, før vi går i gang."
                  : "Inkl. moms og reservedele"}
                  </p>
                )}

                {/* CTA */}
                <button
                  type="button"
                  onClick={goNext}
                  disabled={!canGoNext}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-eco py-3 text-sm font-bold text-white transition-all hover:bg-green-eco/90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Fortsæt
                  <svg
                    viewBox="0 0 16 16"
                    fill="currentColor"
                    className="h-3.5 w-3.5"
                  >
                    <path
                      fillRule="evenodd"
                      d="M6.22 4.22a.75.75 0 0 1 1.06 0l3.25 3.25a.75.75 0 0 1 0 1.06l-3.25 3.25a.75.75 0 0 1-1.06-1.06L8.94 8 6.22 5.28a.75.75 0 0 1 0-1.06Z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>

                {/* Trust */}
                <div className="flex items-center gap-1.5 justify-center">
                  <svg
                    viewBox="0 0 16 16"
                    fill="currentColor"
                    className="h-3.5 w-3.5 text-green-eco"
                  >
                    <path d="M8 1l5.5 2.3v3.7c0 3.2-2.3 5.9-5.5 7.3C2.8 12.9.5 10.2.5 7V3.3L8 1z" />
                  </svg>
                  <span className="text-[11px] text-gray">
                    Garanti på arbejde og dele: livstid på telefon og tablet, 12 måneder på apparater
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---- Step 3: Detaljer ---- */}
      {step === 2 && (
        <div className="reveal-in space-y-6">
          <div>
            <h2
              tabIndex={-1}
              className="font-body text-xl font-bold text-charcoal"
            >
              Dine oplysninger
            </h2>
            <p className="mt-1 text-sm text-gray">
              Vi bruger disse oplysninger til at kontakte dig om reparationen.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label htmlFor="name" className={labelStyles}>
                Fuldt navn
              </label>
              <input
                id="name"
                autoComplete="name"
                autoCapitalize="words"
                enterKeyHint="next"
                name="name"
                type="text"
                required
                placeholder="Anders Andersen"
                value={customer.name}
                onChange={handleCustomerChange}
                className={inputStyles}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="phone" className={labelStyles}>
                Telefon
              </label>
              <input
                id="phone"
                autoComplete="tel"
                enterKeyHint="next"
                name="phone"
                type="tel"
                required
                placeholder="+45 XX XX XX XX"
                value={customer.phone}
                onChange={handleCustomerChange}
                onBlur={() => setBlurred((b) => ({ ...b, phone: true }))}
                aria-invalid={phoneError || undefined}
                aria-describedby={phoneError ? "phone-error" : undefined}
                className={inputStyles}
              />
              {phoneError && (
                <p id="phone-error" className="text-sm text-red-600">
                  Skriv et telefonnummer med mindst 8 cifre.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="email" className={labelStyles}>
              E-mail
            </label>
            <input
              id="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              name="email"
              type="email"
              required
              placeholder="din@email.dk"
              value={customer.email}
              onChange={handleCustomerChange}
              onBlur={() => setBlurred((b) => ({ ...b, email: true }))}
              aria-invalid={emailError || undefined}
              aria-describedby={emailError ? "email-error" : undefined}
              className={inputStyles}
            />
            {emailError && (
              <p id="email-error" className="text-sm text-red-600">
                Tjek e-mailadressen — vi sender din bekræftelse hertil.
              </p>
            )}
          </div>

          {asksModelNumber && (
            <div className="flex flex-col gap-2">
              <label htmlFor="modelNumber" className={labelStyles}>
                Modelnummer (valgfri)
              </label>
              <input
                id="modelNumber"
                name="modelNumber"
                type="text"
                autoComplete="off"
                placeholder="Fx ThinkPad T14 Gen 2 eller HP 15-fd0034no"
                value={customer.modelNumber}
                onChange={handleCustomerChange}
                aria-describedby="modelNumber-hint"
                className={inputStyles}
              />
              <p id="modelNumber-hint" className="text-xs text-gray">
                Det står på mærkaten under computeren. Kender du det ikke,
                finder vi det, når du afleverer den.
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <label htmlFor="description" className={labelStyles}>
              Beskriv problemet (valgfri)
            </label>
            <textarea
              id="description"
              name="description"
              placeholder="Beskriv, hvad der er galt med dine enheder — hvad skete der, og hvornår startede det?"
              rows={4}
              value={customer.description}
              onChange={handleCustomerChange}
              className={inputStyles}
            />
          </div>
        </div>
      )}

      {/* ---- Step 4: Butik & dato ---- */}
      {step === 3 && (
        <div className="reveal-in space-y-6">
          <div>
            <h2
              tabIndex={-1}
              className="font-body text-xl font-bold text-charcoal"
            >
              Hvor og hvornår vil du aflevere dine enheder?
            </h2>
            <p className="mt-1 text-sm text-gray">
              Vælg den butik, du vil aflevere i, og en dato, der passer dig.
            </p>
          </div>

          {/* Store selection */}
          <div className="flex flex-col gap-2">
            <p className={labelStyles}>Vælg butik</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {openedStoreIds().map((id) => {
                const store = STORES[id];
                const isSelected = storeId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setStoreId(id)}
                    className={`press rounded-xl border-2 p-4 text-left ${
                      isSelected
                        ? "border-green-eco bg-green-eco/5 shadow-rest"
                        : "border-soft-grey hover:border-green-eco/30"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p
                        className={`font-body text-base font-bold ${
                          isSelected ? "text-green-eco" : "text-charcoal"
                        }`}
                      >
                        {store.label}
                      </p>
                      <div
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                          isSelected
                            ? "border-green-eco bg-green-eco text-white"
                            : "border-soft-grey"
                        }`}
                      >
                        {isSelected && (
                          <svg
                            viewBox="0 0 16 16"
                            fill="currentColor"
                            className="h-3 w-3"
                          >
                            <path
                              fillRule="evenodd"
                              d="M12.416 3.376a.75.75 0 0 1 .208 1.04l-5 7.5a.75.75 0 0 1-1.154.114l-3-3a.75.75 0 0 1 1.06-1.06l2.353 2.353 4.493-6.74a.75.75 0 0 1 1.04-.207Z"
                              clipRule="evenodd"
                            />
                          </svg>
                        )}
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-gray">
                      {store.street}, {store.zip} {store.city}
                    </p>
                    <p className="mt-0.5 text-xs text-gray">
                      {storeHoursLine(store.hours)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date selection */}
          <div
            role="group"
            aria-label="Vælg dato"
            className="flex flex-col gap-2"
          >
            <p className={labelStyles}>Vælg dato</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {availableDates.map((date) => {
                const isSelected = preferredDate === date;
                return (
                  <button
                    key={date}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setPreferredDate(date)}
                    className={`press rounded-xl border-2 p-4 text-left ${
                      isSelected
                        ? "border-green-eco bg-green-eco/5 shadow-rest"
                        : "border-soft-grey hover:border-green-eco/30"
                    }`}
                  >
                    <p
                      className={`text-sm font-bold ${isSelected ? "text-green-eco" : "text-charcoal"}`}
                    >
                      {new Date(date + "T12:00:00").toLocaleDateString(
                        "da-DK",
                        {
                          weekday: "long",
                        },
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-gray">
                      {new Date(date + "T12:00:00").toLocaleDateString(
                        "da-DK",
                        {
                          day: "numeric",
                          month: "long",
                        },
                      )}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Parts availability note */}
          <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-5 w-5 shrink-0 text-amber-500"
            >
              <path
                fillRule="evenodd"
                d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
                clipRule="evenodd"
              />
            </svg>
            <p className="text-sm text-amber-800">
              <span className="font-bold">Bemærk:</span> Nogle reservedele har
              vi ikke på lager, og leveringstiden kan variere. Vi kontakter dig, hvis din valgte dato skal justeres.
            </p>
          </div>
        </div>
      )}

      {/* ---- Step 5: Bekræft & Betal ---- */}
      {step === 4 && (
        <div className="reveal-in space-y-6">
          <div>
            <h2
              tabIndex={-1}
              className="font-body text-xl font-bold text-charcoal"
            >
              Bekræft din booking
            </h2>
            <p className="mt-1 text-sm text-gray">
              {hasQuoteOnly
                ? "Gennemgå dine valg, og book din tid."
                : "Gennemgå dine valg, og vælg hvordan du vil betale."}
            </p>
          </div>

          {/* All devices and their services */}
          <div className="rounded-xl bg-charcoal/[0.03] p-5 space-y-4">
            <p className="text-xs font-bold tracking-wide text-gray">
              {deviceBookings.length === 1 ? "Enhed" : "Enheder"}
            </p>
            {deviceBookings.map((booking, i) => {
              const brand = brands.find((b) => b.id === booking.brandId);
              const models = modelsMap.get(booking.id) ?? [];
              const model = models.find((m) => m.id === booking.modelId);
              const deviceServices = (servicesMap.get(booking.id) ?? []).filter(
                (s) => booking.serviceIds.has(s.id),
              );
              return (
                <div
                  key={booking.id}
                  className={i > 0 ? "border-t border-soft-grey pt-4" : ""}
                >
                  <p className="font-body text-base font-bold text-charcoal">
                    {deviceBookings.length > 1 && (
                      <span className="mr-2 text-xs font-bold text-green-eco tracking-wide">
                        Enhed {i + 1}
                      </span>
                    )}
                    {deviceDisplayName(brand?.name, model?.name)}
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {deviceServices.map((s) => (
                      <li key={s.id} className="flex justify-between gap-3 text-sm">
                        <span className="min-w-0 [overflow-wrap:anywhere] text-charcoal">
                          {repairServiceLabel(s)}
                        </span>
                        <span className="shrink-0 whitespace-nowrap font-bold text-charcoal">
                          {priceOrQuoteLabel(s.price_dkk)}
                        </span>
                      </li>
                    ))}
                    {booking.includesTemperedGlass && (
                      <li className="flex justify-between gap-3 text-sm">
                        <span className="text-charcoal">Beskyttelsesglas</span>
                        <span className="shrink-0 whitespace-nowrap font-bold text-charcoal">
                          {kr(TEMPERED_GLASS_PRICE)}
                        </span>
                      </li>
                    )}
                  </ul>
                </div>
              );
            })}

            <div className="border-t border-soft-grey pt-3">
              {discountPercent > 0 && (
                <>
                  <div className="flex justify-between text-sm text-gray">
                    <span>Subtotal</span>
                    <span className="line-through">{kr(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-green-eco">
                    <span>Rabat ({discountPercent}%)</span>
                    <span>−{kr(discountAmount)}</span>
                  </div>
                </>
              )}
              <div className="mt-1 flex justify-between font-body text-lg font-bold">
                <span className="text-charcoal">Total</span>
                <span className="text-green-eco">{totalLabel}</span>
              </div>
              <p className="mt-1 text-xs text-gray">
                {hasQuoteOnly
                  ? "Vi ser på computeren ved disken og giver dig en fast pris, før vi går i gang."
                  : "Inkl. moms og reservedele"}
              </p>
            </div>
          </div>

          {/* Aflevering — butik og dato */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-charcoal/[0.03] p-5">
              <p className="text-xs font-bold tracking-wide text-gray">
                Butik
              </p>
              <p className="mt-1 font-body text-lg font-bold text-charcoal">
                {selectedStore
                  ? selectedStore.name
                  : "Ikke valgt"}
              </p>
              {selectedStore && (
                <p className="mt-0.5 text-xs text-gray">
                  {selectedStore.street}, {selectedStore.zip}{" "}
                  {selectedStore.city}
                </p>
              )}
            </div>
            <div className="rounded-xl bg-charcoal/[0.03] p-5">
              <p className="text-xs font-bold tracking-wide text-gray">
                Afleveringsdato
              </p>
              <p className="mt-1 font-body text-lg font-bold text-charcoal">
                {preferredDate ? formatDateDanish(preferredDate) : "Ikke valgt"}
              </p>
            </div>
          </div>

          {/* Customer */}
          <div className="rounded-xl bg-charcoal/[0.03] p-5">
            <p className="mb-3 text-xs font-bold tracking-wide text-gray">
              Kontaktoplysninger
            </p>
            <dl className="space-y-2 text-sm">
              {(
                [
                  ["Navn", customer.name],
                  ["E-mail", customer.email],
                  ["Telefon", customer.phone],
                ] as [string, string][]
              ).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="shrink-0 text-gray">{label}</dt>
                  <dd className="min-w-0 text-right font-medium text-charcoal [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
              {customer.description.trim() && (
                <div>
                  <dt className="text-gray">Beskrivelse</dt>
                  <dd className="mt-1 text-charcoal [overflow-wrap:anywhere]">{customer.description}</dd>
                </div>
              )}
              {asksModelNumber && customer.modelNumber.trim() && (
                <div>
                  <dt className="text-gray">Modelnummer</dt>
                  <dd className="mt-1 text-charcoal [overflow-wrap:anywhere]">{customer.modelNumber}</dd>
                </div>
              )}
            </dl>
          </div>

          {/* Guarantee reminder */}
          <div className="flex items-center gap-3 rounded-xl border border-green-eco/20 bg-green-eco/5 p-4">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              className="h-6 w-6 shrink-0 text-green-eco"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
            <div>
              <p className="text-sm font-bold text-charcoal">
                Oplysninger om din reparation
              </p>
              <p className="text-xs text-gray">
                Livstidsgaranti på arbejde og dele ved telefon- og
                tabletreparationer (vandskade: 3 måneder) og 12 måneders
                garanti på apparater. Se vores reparationsbetingelser.
              </p>
            </div>
          </div>

          {/* Betalingsvalg: betal i butikken er primær (ingen betaling nu, ingen afbrydelse), betal nu er ligestillet alternativ */}
          <div className="space-y-4">
            <div className="rounded-2xl border-2 border-green-eco bg-white p-5">
              <p className="font-body text-base font-bold text-charcoal">
                Betal i butikken
                {selectedStore ? ` i ${selectedStore.label}` : ""}
              </p>
              <p className="mt-1 text-sm text-gray">
                {hasQuoteOnly ? (
                  <>
                    Du booker din tid nu. Vi ser på computeren, når du
                    afleverer den, og giver dig en fast pris. Du siger selv ja
                    eller nej, før vi går i gang, og betaler først ved
                    afhentning.
                  </>
                ) : (
                  <>
                    Du booker din tid nu og betaler først, når du afhenter din
                    enhed. Prisen er den samme
                    {discountPercent > 0 ? `, også med din rabat på ${discountPercent} %` : ""}.
                  </>
                )}
              </p>
              {selectedStore && (
                <p className="mt-2 text-xs text-gray">
                  {selectedStore.street}, {selectedStore.zip} {selectedStore.city}
                  {" · "}
                  {storeHoursLine(selectedStore.hours)}
                  {" · "}
                  {selectedStore.phone.replace("+45 ", "")}
                </p>
              )}
              <button
                type="button"
                onClick={handleSubmitNoPay}
                disabled={isSubmitting}
                className="press mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-green-eco px-8 py-4 text-base font-bold text-white hover:bg-green-eco/90 hover-fine:shadow-raised active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
              >
                {isSubmitting ? "Sender..." : "Book nu og betal i butikken"}
              </button>
            </div>

            {!hasQuoteOnly && (
            <div className="rounded-2xl border-2 border-soft-grey bg-white p-5">
              <p className="font-body text-base font-bold text-charcoal">
                Betal online nu
              </p>
              <p className="mt-1 text-sm text-gray">
                Betal sikkert med kort, MobilePay eller Klarna. Din tid er først
                booket, når betalingen er gennemført.
              </p>
              <button
                type="button"
                onClick={handleSubmitAndPay}
                disabled={isSubmitting}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border-2 border-charcoal bg-white px-8 py-3.5 text-sm font-bold text-charcoal transition-all hover:bg-charcoal/5 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? "Sender..." : `Betal nu, ${kr(totalPrice)}`}
              </button>
            </div>
            )}
          </div>

          {/* Back button */}
          <div className="flex justify-start">
            <button
              type="button"
              onClick={goPrev}
              className="press flex items-center gap-2 rounded-full border border-soft-grey bg-white px-6 py-3 text-sm font-bold text-charcoal hover:bg-sand"
            >
              <svg
                viewBox="0 0 16 16"
                fill="currentColor"
                className="h-3.5 w-3.5"
              >
                <path
                  fillRule="evenodd"
                  d="M9.78 4.22a.75.75 0 0 1 0 1.06L7.06 8l2.72 2.72a.75.75 0 1 1-1.06 1.06L5.47 8.53a.75.75 0 0 1 0-1.06l3.25-3.25a.75.75 0 0 1 1.06 0Z"
                  clipRule="evenodd"
                />
              </svg>
              Tilbage
            </button>
          </div>
        </div>
      )}

      <NavButtons
        step={step}
        canNext={canGoNext}
        onPrev={goPrev}
        onNext={goNext}
        isSubmitting={isSubmitting}
        isLast={step === 4}
      />
    </div>
  );
}
