"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { CartProvider } from "@/components/cart/cart-context";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { CartUpsellRouter } from "@/components/cart/cart-upsell-router";
import type { MegaMenu } from "@/lib/navigation/mega-menu";
import { CookieConsent } from "@/components/ui/cookie-consent";
import { FiksChat } from "@/components/fiks/fiks-chat";
import { BlackNovemberBar } from "@/components/campaign/black-november";
import { Snowfall } from "@/components/campaign/jul";
import { isJul } from "@/lib/campaign/jul";
import { TorvegadeOpeningBar } from "@/components/campaign/aabning-torvegade";
import { isTorvegadeOpen, isTorvegadeOpeningCampaign } from "@/lib/campaign/aabning-torvegade";
import { CheckoutHeader, CheckoutFooter } from "@/components/checkout/checkout-chrome";
import { usePageTransition } from "@/components/layout/page-transition";

const noSubscribe = () => () => {};

export function LayoutShell({
  children,
  menu = null,
  campaignActive = false,
  openingActive = false,
  openingOpen = false,
}: {
  children: React.ReactNode;
  menu?: MegaMenu | null;
  campaignActive?: boolean;
  openingActive?: boolean;
  openingOpen?: boolean;
}) {
  const pathname = usePathname();
  // Statiske sider kan være bygget før åbningsdagen; browserens ur afgør, når siden er vist.
  // Minut-spand, så snapshottet er stabilt mellem renders; serveren giver null.
  const minute = useSyncExternalStore(noSubscribe, () => Math.floor(Date.now() / 60_000), () => null);
  const now = minute === null ? null : minute * 60_000;
  const showOpening = now === null ? openingActive : isTorvegadeOpeningCampaign(now);
  const opened = now === null ? openingOpen : isTorvegadeOpen(now);
  // Hooks før de tidlige returns; ref'en hæftes kun på den offentlige <main>.
  const mainRef = usePageTransition<HTMLElement>();

  if (pathname.startsWith("/admin")) {
    return <>{children}</>;
  }

  // Kassen får en slank ramme: ingen menu, kampagnebjælke, upsell eller
  // chatboble, der kan lede kunden væk midt i betalingen.
  if (pathname === "/kasse") {
    return (
      <CartProvider>
        <CheckoutHeader />
        <main id="indhold" tabIndex={-1} className="overflow-x-clip">{children}</main>
        <CheckoutFooter />
        <CookieConsent />
      </CartProvider>
    );
  }

  return (
    <CartProvider>
      <BlackNovemberBar serverActive={campaignActive} />
      {showOpening && !campaignActive && <TorvegadeOpeningBar open={opened} />}
      <Header menu={menu} campaignActive={campaignActive} />
      <main ref={mainRef} id="indhold" tabIndex={-1} className="overflow-x-clip">{children}</main>
      <Footer />
      <CartDrawer />
      <CartUpsellRouter />
      <CookieConsent />
      <FiksChat />
      {now !== null && isJul(now) && <Snowfall />}
    </CartProvider>
  );
}
