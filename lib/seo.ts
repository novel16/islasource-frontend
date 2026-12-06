import type { Metadata } from "next";

export const BRAND_NAME = "IslaSource Seafoods";

export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
).replace(/\/$/, "");

export function googleSiteVerification(): string {
  return (process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || "").trim();
}

export function formatMetaTitle(rawTitle: string): string {
  const trimmed = rawTitle.trim();
  if (!trimmed) return "";
  const stripped = trimmed
    .replace(/(?:\s*(?:\||-|–|—|·)\s*IslaSource(?:\s+Seafoods)?)+$/i, "")
    .trim();
  return stripped || trimmed;
}

export function pageMetadata(
  title: string,
  description: string,
  path: string,
  image = "/images/hero-seafood.jpg",
): Metadata {
  const cleanTitle = formatMetaTitle(title);
  const socialTitle = cleanTitle ? `${cleanTitle} | ${BRAND_NAME}` : BRAND_NAME;
  return {
    title: cleanTitle || BRAND_NAME,
    description,
    alternates: { canonical: `${siteUrl}${path}` },
    openGraph: {
      title: socialTitle,
      description,
      url: `${siteUrl}${path}`,
      siteName: BRAND_NAME,
      type: "website",
      locale: "en_PH",
      images: [{ url: image, width: 1200, height: 800 }],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [image],
    },
  };
}

export const privateMetadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Your request",
};
