import type { Metadata } from "next";
import { AiAssistantWidget } from "@/components/ai-assistant-widget";
import { BasketProvider } from "@/components/basket-provider";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BRAND_NAME, googleSiteVerification, siteUrl } from "@/lib/seo";
import "./globals.css";

const googleVerification = googleSiteVerification();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Bantayan Island Fresh Seafood & Buwad Supplier Cebu | IslaSource",
    template: `%s | ${BRAND_NAME}`,
  },
  description:
    "Order fresh alimasag, scallops, squid & Bantayan danggit buwad sourced direct from fishermen. Free Bantayan delivery (3 kg+) & Cebu North Bus (5 kg+).",
  icons: { icon: "/icon.svg" },
  twitter: {
    card: "summary_large_image",
  },
  ...(googleVerification ? { verification: { google: googleVerification } } : {}),
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <BasketProvider>
          <a className="skip-link" href="#main-content">
            Skip to content
          </a>
          <SiteHeader />
          <main id="main-content">{children}</main>
          <SiteFooter />
          <AiAssistantWidget />
        </BasketProvider>
      </body>
    </html>
  );
}
