/* eslint-disable @typescript-eslint/no-require-imports -- Standalone Node check using the existing TypeScript compiler, no test dependency. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

require.extensions[".ts"] = (module, filename) => {
  const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  module._compile(source, filename);
};

const {
  MAX_BASKET_ITEMS,
  ISLAND_MIN_KG,
  CEBU_MIN_KG,
  canAddBasketItem,
  checkZoneMinimum,
  deliveryLabel,
  formatDeliveryLocation,
  validQuantity,
  money,
  parseBasket,
} = require("../lib/basket.ts");
const {
  API_BASE_URL,
  API_V1_URL,
  apiEndpoints,
  buildPublicFetchOptions,
} = require("../lib/api.ts");
const {
  PUBLIC_CATALOG_PER_PAGE,
  buildProductCarouselSlides,
  sendGuestQuoteCode,
} = require("../lib/products.ts");
const {
  MAX_HERO_SLIDES,
  HERO_CAROUSEL_INTERVAL_MS,
  defaultPublicSiteSettings,
  normalizeManualPayments,
  qrDownloadUrl,
  qrImageSrc,
  resolveHeroSlides,
  siteImageSrc,
} = require("../lib/site-settings.ts");
const { isLiveQuoteToken } = require("../lib/quotations.ts");
const {
  isLiveOrderToken,
  isSafePayMongoCheckoutUrl,
  isAcceptedProofFile,
  MAX_PAYMENT_PROOF_BYTES,
  orderAttachmentSrc,
  publicOrderPaymentProofUrl,
} = require("../lib/orders.ts");

assert.equal(validQuantity(0.5), true);
assert.equal(validQuantity(1000), true);
assert.equal(validQuantity(0), false);
assert.equal(validQuantity(NaN), false);
assert.equal(validQuantity(1001), false);
assert.match(money(125050), /1,250\.50/);

assert.deepEqual(parseBasket("malformed"), []);
assert.deepEqual(parseBasket("null"), []);

const validItem = {
  id: "product-1",
  name: "Binga shell",
  quantity: 2,
  unit: "kg",
  notes: "Fresh",
};
assert.equal(parseBasket(JSON.stringify([{ ...validItem, quantity: -1 }])).length, 0);
assert.equal(parseBasket(JSON.stringify([validItem])).length, 1);
assert.equal(parseBasket(JSON.stringify({ basket: [validItem] })).length, 1);

assert.equal(MAX_BASKET_ITEMS, 10);
const tenItems = Array.from({ length: 10 }, (_, i) => ({
  id: `item-${i + 1}`,
  name: `Item ${i + 1}`,
  quantity: 1,
  unit: "kg",
  notes: "",
}));
assert.equal(canAddBasketItem(tenItems.slice(0, 9), "item-10"), true);
assert.equal(canAddBasketItem(tenItems, "item-1"), true);
assert.equal(canAddBasketItem(tenItems, "item-11"), false);

assert.equal(API_BASE_URL.endsWith("/api/v1"), false);
assert.equal(API_V1_URL, `${API_BASE_URL}/api/v1`);
assert.equal(PUBLIC_CATALOG_PER_PAGE, 12);
assert.equal(
  apiEndpoints.quoteRequestSchedule("abc"),
  "/quote-requests/schedule/abc",
);
assert.equal(apiEndpoints.orderMessages("xyz"), "/orders/xyz/messages");
assert.equal(
  fs.existsSync(path.join(__dirname, "../app/track/page.tsx")),
  false,
);
assert.equal(
  fs
    .readFileSync(path.join(__dirname, "../components/site-footer.tsx"), "utf8")
    .includes("Request tracking is being prepared"),
  false,
);

const termsPagePath = path.join(__dirname, "../app/terms/page.tsx");
assert.equal(fs.existsSync(termsPagePath), true);
const termsSource = fs.readFileSync(termsPagePath, "utf8");
assert.equal(termsSource.includes("North Bus Terminal"), true);
assert.equal(termsSource.includes("Jessamae"), true);
assert.equal(termsSource.includes('"#payments-refunds"'), true);
assert.equal(termsSource.includes('"#privacy"'), true);

assert.equal(
  fs
    .readFileSync(path.join(__dirname, "../components/site-footer.tsx"), "utf8")
    .includes('href="/terms"'),
  true,
);
assert.equal(
  fs
    .readFileSync(path.join(__dirname, "../components/site-header.tsx"), "utf8")
    .includes('"/terms"'),
  false,
);
assert.equal(
  fs
    .readFileSync(
      path.join(__dirname, "../components/quote-request-form.tsx"),
      "utf8",
    )
    .includes('href="/terms"'),
  true,
);
assert.equal(
  fs
    .readFileSync(path.join(__dirname, "../components/order-view.tsx"), "utf8")
    .includes("agreedToPayTerms"),
  true,
);

assert.equal(ISLAND_MIN_KG, 3);
assert.equal(CEBU_MIN_KG, 5);
assert.equal(deliveryLabel(0), "Free");
assert.match(deliveryLabel(15000), /150\.00/);

assert.deepEqual(
  checkZoneMinimum([{ quantity: 2.5, unit: "kg" }], "island"),
  { ok: false, totalKg: 2.5, requiredKg: 3, hasNonKg: false },
);
assert.deepEqual(
  checkZoneMinimum(
    [
      { quantity: 1.2, unit: "kg" },
      { quantity: 1.8, unit: "kg" },
    ],
    "island",
  ),
  { ok: true, totalKg: 3, requiredKg: 3, hasNonKg: false },
);
assert.deepEqual(
  checkZoneMinimum([{ quantity: 4.5, unit: "kg" }], "cebu"),
  { ok: false, totalKg: 4.5, requiredKg: 5, hasNonKg: false },
);
assert.deepEqual(
  checkZoneMinimum([{ quantity: 5, unit: "kg" }], "cebu"),
  { ok: true, totalKg: 5, requiredKg: 5, hasNonKg: false },
);
assert.deepEqual(
  checkZoneMinimum([{ quantity: 2, unit: "pack" }], "cebu"),
  { ok: true, totalKg: 0, requiredKg: 5, hasNonKg: true },
);

assert.equal(
  formatDeliveryLocation({
    zone: "island",
    islandTown: "Madridejos",
    detail: "  Poblacion, near plaza  ",
    cebuChannel: "Ceres Bus — Cebu North Bus Terminal",
  }),
  "Bantayan Island (Madridejos) — Poblacion, near plaza",
);
assert.equal(
  formatDeliveryLocation({
    zone: "island",
    islandTown: "Bantayan",
    detail: "   ",
    cebuChannel: "Ceres Bus — Cebu North Bus Terminal",
  }),
  "",
);
assert.equal(
  formatDeliveryLocation({
    zone: "cebu",
    islandTown: "Bantayan",
    detail: "",
    cebuChannel: "Ceres Bus — Cebu North Bus Terminal",
  }),
  "Mainland Cebu (Ceres Bus — Cebu North Bus Terminal)",
);

assert.equal(isLiveQuoteToken("a".repeat(64)), true);
assert.equal(
  isLiveQuoteToken("A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0U1v2W3x4Y5z6A7b8C9d0E1f2"),
  true,
);
assert.equal(isLiveQuoteToken("RFQ-2026-001"), false);
assert.equal(isLiveQuoteToken("a".repeat(63)), false);
assert.equal(isLiveQuoteToken("a".repeat(65)), false);
assert.equal(isLiveQuoteToken(`${"a".repeat(63)}-`), false);
assert.equal(isLiveOrderToken("b".repeat(64)), true);
assert.equal(isLiveOrderToken("ORD-2026-001"), false);

assert.equal(apiEndpoints.quoteRequestSendCode, "/quote-requests/send-code");
assert.equal(typeof sendGuestQuoteCode, "function");
const quoteFormSource = fs.readFileSync(
  path.join(__dirname, "../components/quote-request-form.tsx"),
  "utf8",
);
assert.equal(quoteFormSource.includes('autoComplete="one-time-code"'), true);
assert.equal(quoteFormSource.includes('name="contact_fax_ext"'), true);
assert.equal(quoteFormSource.includes('name="website"'), false);
assert.equal(quoteFormSource.includes("mountedAtRef"), false);
assert.equal(quoteFormSource.includes("Change email"), true);

assert.equal(apiEndpoints.siteSettings, "/site-settings");
assert.equal(defaultPublicSiteSettings.island_min_kg, 3);
assert.equal(defaultPublicSiteSettings.cebu_min_kg, 5);
assert.equal(siteImageSrc("/images/hero-seafood.jpg"), "/images/hero-seafood.jpg");
assert.match(
  siteImageSrc("/storage/products/hero_1.jpg"),
  /\/storage\/products\/hero_1\.jpg$/,
);
assert.deepEqual(
  checkZoneMinimum([{ quantity: 3.5, unit: "kg" }], "island", {
    islandMinKg: 4,
    cebuMinKg: 6,
  }),
  { ok: false, totalKg: 3.5, requiredKg: 4, hasNonKg: false },
);

const singleSlides = buildProductCarouselSlides({
  name: "Gahot",
  image: "/images/dried-fish.jpg",
  image_alt: "Cover",
});
assert.equal(singleSlides.length, 1);

const multiSlides = buildProductCarouselSlides({
  name: "Gahot",
  image: "/images/dried-fish.jpg",
  image_alt: "Cover",
  gallery_images: Array.from({ length: 9 }, (_, idx) => ({
    image: `/storage/products/extra_${idx}.jpg`,
    image_alt: "",
  })),
});
assert.equal(multiSlides.length, 8);
assert.equal(multiSlides[0].src, "/images/dried-fish.jpg");
assert.equal(multiSlides[1].alt, "Gahot");

assert.match(
  orderAttachmentSrc(
    "/storage/order-messages/abcd1234abcd1234abcd1234abcd1234abcd1234.png",
  ),
  /\/storage\/order-messages\/abcd1234abcd1234abcd1234abcd1234abcd1234\.png$/,
);
assert.equal(orderAttachmentSrc("https://evil.example/a.png"), "");

const productSlugPageSource = fs.readFileSync(
  path.join(__dirname, "../app/seafood/[slug]/page.tsx"),
  "utf8",
);
assert.equal(productSlugPageSource.includes("cache("), true);

const orderViewSource = fs.readFileSync(
  path.join(__dirname, "../components/order-view.tsx"),
  "utf8",
);
assert.equal(orderViewSource.includes("window.print"), true);
assert.equal(orderViewSource.includes("Refunded"), true);

const {
  BLOG_CATEGORIES,
  buildBlogCarouselSlides,
  splitStoryParagraphs,
} = require("../lib/blog.ts");
assert.equal(apiEndpoints.blog, "/blog");
assert.equal(apiEndpoints.blogDetail("morning-catch"), "/blog/morning-catch");
assert.equal(BLOG_CATEGORIES.includes("Fresh Catch"), true);
assert.deepEqual(splitStoryParagraphs("First para.\n\n\nSecond para.\n"), [
  "First para.",
  "Second para.",
]);
const blogSlides = buildBlogCarouselSlides({
  title: "Bangka Visit",
  cover_image: "/images/crab.jpg",
  cover_image_alt: "Cover",
  gallery_images: Array.from({ length: 9 }, (_, i) => ({
    image: `/storage/products/boat_${i}.jpg`,
    image_alt: "",
  })),
});
assert.equal(blogSlides.length, 8);
assert.equal(
  fs
    .readFileSync(path.join(__dirname, "../components/site-footer.tsx"), "utf8")
    .includes('href="/blog"'),
  true,
);
assert.equal(
  fs
    .readFileSync(path.join(__dirname, "../components/site-header.tsx"), "utf8")
    .includes('"/blog"'),
  false,
);
assert.equal(
  fs.existsSync(path.join(__dirname, "../app/blog/page.tsx")),
  true,
);
assert.equal(
  fs
    .readFileSync(path.join(__dirname, "../app/blog/[slug]/page.tsx"), "utf8")
    .includes("cache("),
  true,
);
assert.equal(
  fs
    .readFileSync(path.join(__dirname, "../app/sitemap.ts"), "utf8")
    .includes('"/blog"'),
  true,
);

const {
  confirmOrderReceived,
  submitPublicOrderReview,
} = require("../lib/orders.ts");
const {
  formatRatingStars,
  getPublicProductReviews,
  visibleReviewPages,
} = require("../lib/products.ts");
assert.equal(apiEndpoints.orderReceive("tok"), "/orders/tok/receive");
assert.equal(apiEndpoints.orderReview("tok"), "/orders/tok/review");
assert.equal(
  apiEndpoints.seafoodReviews("gahot-dried-fish"),
  "/seafood/gahot-dried-fish/reviews",
);
assert.equal(typeof confirmOrderReceived, "function");
assert.equal(typeof submitPublicOrderReview, "function");
assert.equal(typeof getPublicProductReviews, "function");
assert.equal(orderAttachmentSrc("/images/squid.jpg"), "/images/squid.jpg");
assert.deepEqual(visibleReviewPages(5, 12), [1, "...", 4, 5, 6, "...", 12]);
assert.match(
  orderAttachmentSrc(
    "/storage/order-reviews/abcd1234abcd1234abcd1234abcd1234abcd1234.png",
  ),
  /\/storage\/order-reviews\/abcd1234abcd1234abcd1234abcd1234abcd1234\.png$/,
);
assert.equal(formatRatingStars(4.8), "★★★★★");
assert.equal(
  fs
    .readFileSync(path.join(__dirname, "../components/order-view.tsx"), "utf8")
    .includes("Confirm Order Received"),
  true,
);
assert.equal(
  fs
    .readFileSync(path.join(__dirname, "../components/product-card.tsx"), "utf8")
    .includes("reviews_count"),
  true,
);
assert.equal(
  fs
    .readFileSync(
      path.join(__dirname, "../components/product-reviews.tsx"),
      "utf8",
    )
    .includes("Verified buyer reviews"),
  true,
);
assert.equal(
  fs
    .readFileSync(path.join(__dirname, "../app/globals.css"), "utf8")
    .includes(".verified-reviews-list"),
  true,
);

const {
  INITIAL_ASSISTANT_MESSAGE,
  extractInternalStorefrontLinks,
  parseAssistantState,
  sendAssistantMessage,
} = require("../lib/assistant.ts");
assert.equal(apiEndpoints.assistantChat, "/assistant/chat");
assert.equal(defaultPublicSiteSettings.ai_assistant_enabled, true);
assert.equal(typeof sendAssistantMessage, "function");
assert.equal(INITIAL_ASSISTANT_MESSAGE.text.includes("AI assistant"), true);
assert.equal(INITIAL_ASSISTANT_MESSAGE.text.includes("Bisaya/Cebuano"), true);
assert.equal(INITIAL_ASSISTANT_MESSAGE.text.includes("English"), true);
assert.deepEqual(
  extractInternalStorefrontLinks(
    "Check /seafood/labtingaw-danggit or /request-quote and ignore https://evil.example/x or /orders/secret",
  ),
  [
    { href: "/seafood/labtingaw-danggit", label: "View labtingaw-danggit" },
    { href: "/request-quote", label: "Request a quote" },
  ],
);
const parsedChat = parseAssistantState(
  JSON.stringify({
    interactionId: "v1_abc",
    sessionToken: "t".repeat(64),
    open: true,
    messages: [{ id: "m1", role: "user", text: "Hello" }],
  }),
);
assert.equal(parsedChat.interactionId, "v1_abc");
assert.equal(parsedChat.messages.length, 1);
assert.equal(parseAssistantState("corrupted-json").messages.length, 1);

const assistantWidgetSource = fs.readFileSync(
  path.join(__dirname, "../components/ai-assistant-widget.tsx"),
  "utf8",
);
assert.equal(assistantWidgetSource.includes("Ask IslaSource AI"), true);
assert.equal(assistantWidgetSource.includes("ai-launcher-label"), true);
assert.equal(assistantWidgetSource.includes("IslaSource AI"), true);
assert.equal(assistantWidgetSource.includes("<textarea"), true);
assert.equal(
  assistantWidgetSource.includes("Ask in Bisaya, Tagalog, or English"),
  true,
);
assert.equal(
  assistantWidgetSource.includes("Anong mga Bantayan Island seafood"),
  false,
);
assert.equal(
  fs
    .readFileSync(path.join(__dirname, "../app/layout.tsx"), "utf8")
    .includes("AiAssistantWidget"),
  true,
);

const privateFetch = buildPublicFetchOptions({ method: "GET" });
assert.equal(privateFetch.cache, "no-store");
assert.equal(privateFetch.next, undefined);

const cachedServerFetch = buildPublicFetchOptions({
  method: "GET",
  revalidate: 60,
});
assert.equal(cachedServerFetch.cache, undefined);
assert.deepEqual(cachedServerFetch.next, { revalidate: 60 });

const mutationFetch = buildPublicFetchOptions({
  method: "POST",
  revalidate: 60,
  next: { revalidate: 60 },
  body: "{}",
});
assert.equal(mutationFetch.cache, "no-store");
assert.equal(mutationFetch.next, undefined);

const conflictingGetFetch = buildPublicFetchOptions({
  method: "GET",
  cache: "no-store",
  revalidate: 60,
});
assert.equal(conflictingGetFetch.cache, undefined);
assert.deepEqual(conflictingGetFetch.next, { revalidate: 60 });

assert.equal(
  isSafePayMongoCheckoutUrl("https://checkout.paymongo.com/cs_test_123"),
  true,
);
assert.equal(
  isSafePayMongoCheckoutUrl("https://pay.paymongo.com/session/abc"),
  true,
);
assert.equal(
  isSafePayMongoCheckoutUrl("https://evil.example/paymongo.com"),
  false,
);
assert.equal(
  isSafePayMongoCheckoutUrl("http://checkout.paymongo.com/cs_test_123"),
  false,
);
assert.equal(isSafePayMongoCheckoutUrl("javascript:alert(1)"), false);

const frontendConfigSource = fs.readFileSync(
  path.join(__dirname, "../next.config.ts"),
  "utf8",
);
assert.equal(frontendConfigSource.includes("Content-Security-Policy"), true);
assert.equal(frontendConfigSource.includes("X-Frame-Options"), true);
assert.equal(frontendConfigSource.includes("X-Content-Type-Options"), true);
assert.equal(frontendConfigSource.includes("agentFeedback: true"), false);

const {
  serializeJsonLd,
  organizationSchema,
  websiteSchema,
  breadcrumbSchema,
  catalogCollectionSchema,
  productSchema,
  blogPostingSchema,
  faqPageSchema,
} = require("../lib/structured-data.ts");

// XSS breakout escaping for <script> tags
const safeSerialized = serializeJsonLd({
  name: "Squid </script><script>alert(1)</script>",
});
assert.equal(safeSerialized.includes("</script>"), false);
assert.equal(safeSerialized.includes("\\u003c/script>"), true);

const org = organizationSchema({
  business_name: "IslaSource Seafoods",
  contact_email: "islasource.support@gmail.com",
  contact_phone: "+63 917 555 0100",
});
assert.equal(org["@type"], "Organization");
assert.equal(org.name, "IslaSource Seafoods");
assert.equal(org.telephone, "+63 917 555 0100");
assert.equal(org.logo.endsWith("/icon.png"), true);
assert.equal(websiteSchema().publisher["@id"].endsWith("/#organization"), true);

const crumbs = breadcrumbSchema([
  { name: "Home", path: "/" },
  { name: "Our seafood", path: "/seafood" },
]);
assert.equal(crumbs["@type"], "BreadcrumbList");
assert.equal(crumbs.itemListElement.length, 2);
assert.equal(crumbs.itemListElement[1].position, 2);

// Quote-on-request items without verified reviews emit WebPage (never invalid Product or fake offers)
const unreviewedSchema = productSchema({
  id: 1,
  name: "Binga Shell",
  category: "Fresh seafood",
  unit: "kg",
  description: "Fresh island shells sourced on request.",
  specs: "",
  slug: "binga-shell",
  meta_title: "Binga Shell",
  meta_description: "Fresh island shells.",
  og_title: "",
  og_description: "",
  image: "/images/scallops.jpg",
  image_alt: "Binga Shell",
  og_image: "",
  canonical_url: "",
  indexable: true,
  min_order_quantity: 1,
  availability_note: "",
  updated_at: "2026-12-02T00:00:00Z",
  reviews_count: 0,
  rating_avg: null,
  reviews: [],
});
assert.equal(unreviewedSchema["@type"], "WebPage");
assert.equal("offers" in unreviewedSchema, false);
assert.equal("aggregateRating" in unreviewedSchema, false);
assert.equal(unreviewedSchema.image[0].startsWith("http"), true);

// Product schema includes aggregateRating & review only when verified reviews exist
const reviewedSchema = productSchema({
  id: 2,
  name: "Danggit Buwad",
  category: "Dried seafood",
  unit: "kg",
  description: "Sun-dried Bantayan danggit.",
  specs: "",
  slug: "danggit-buwad",
  meta_title: "Danggit Buwad",
  meta_description: "Sun-dried danggit.",
  og_title: "",
  og_description: "",
  image: "/images/dried-fish.jpg",
  image_alt: "Danggit",
  og_image: "",
  canonical_url: "",
  indexable: true,
  min_order_quantity: 1,
  availability_note: "",
  updated_at: "2026-12-02T00:00:00Z",
  reviews_count: 3,
  rating_avg: 4.8,
  reviews: [
    {
      id: 10,
      masked_author: "Maria S. · Mainland Cebu",
      item_rating: 5,
      service_rating: 5,
      packing_rating: 5,
      comment: "Crispy and clean packing!",
      photo_path: "",
      admin_reply: "",
      published_at: "2026-11-30T10:00:00Z",
    },
  ],
}, "IslaSource Bantayan Direct");
assert.equal(reviewedSchema["@type"], "Product");
assert.equal("offers" in reviewedSchema, false);
assert.equal(reviewedSchema.brand.name, "IslaSource Bantayan Direct");
assert.equal(reviewedSchema.aggregateRating.ratingValue, 4.8);
assert.equal(reviewedSchema.aggregateRating.reviewCount, 3);
assert.equal(reviewedSchema.review.length, 1);
assert.equal(reviewedSchema.review[0].author.name, "Maria S. · Mainland Cebu");

const collection = catalogCollectionSchema([
  { name: "Binga Shell", slug: "binga-shell", image: "/images/scallops.jpg" },
]);
assert.equal(collection["@type"], "CollectionPage");
assert.equal(collection.mainEntity.numberOfItems, 1);

const blogLd = blogPostingSchema({
  id: 5,
  title: "Morning Catch in Santa Fe",
  slug: "morning-catch-santa-fe",
  category: "Boat Visit",
  excerpt: "Fresh crabs from the boats.",
  body: "Full story text.",
  cover_image: "/images/crab.jpg",
  cover_image_alt: "Crabs",
  author_name: "IslaSource Team",
  published_at: "2026-11-29T08:00:00Z",
  updated_at: "2026-11-29T09:00:00Z",
});
assert.equal(blogLd["@type"], "BlogPosting");
assert.equal(blogLd.headline, "Morning Catch in Santa Fe");

const faqLd = faqPageSchema([
  { q: "Do I need an account?", a: "No account is needed." },
]);
assert.equal(faqLd["@type"], "FAQPage");
assert.equal(faqLd.mainEntity[0].name, "Do I need an account?");

// Verify JSON-LD wired on public pages and absent on private token pages
for (const pubPage of [
  "../app/page.tsx",
  "../app/seafood/page.tsx",
  "../app/seafood/[slug]/page.tsx",
  "../app/blog/page.tsx",
  "../app/blog/[slug]/page.tsx",
  "../app/how-it-works/page.tsx",
]) {
  assert.equal(
    fs.readFileSync(path.join(__dirname, pubPage), "utf8").includes("<JsonLd"),
    true,
    `Expected <JsonLd in ${pubPage}`,
  );
}
for (const privPage of [
  "../app/quote/[reference]/page.tsx",
  "../app/order/[token]/page.tsx",
  "../app/request-update/[token]/page.tsx",
]) {
  assert.equal(
    fs.readFileSync(path.join(__dirname, privPage), "utf8").includes("JsonLd"),
    false,
    `Expected NO JsonLd in private page ${privPage}`,
  );
}

assert.equal(
  fs.readFileSync(path.join(__dirname, "../app/page.tsx"), "utf8").includes("HeroBannerCarousel"),
  true,
  "Expected HeroBannerCarousel in homepage",
);
assert.equal(MAX_HERO_SLIDES, 5);
assert.equal(HERO_CAROUSEL_INTERVAL_MS, 5000);
assert.equal(resolveHeroSlides(defaultPublicSiteSettings.homepage).length, 4);
const legacyFallbackSlides = resolveHeroSlides({
  ...defaultPublicSiteSettings.homepage,
  hero_image: "/storage/products/custom_1.jpg",
  hero_image_alt: "Custom catch",
  hero_caption: "Bantayan catch",
  hero_slides: [],
});
assert.equal(legacyFallbackSlides.length, 1);
assert.match(legacyFallbackSlides[0].src, /\/storage\/products\/custom_1\.jpg$/);
assert.equal(legacyFallbackSlides[0].alt, "Custom catch");
assert.equal(legacyFallbackSlides[0].caption, "Bantayan catch");

const cappedHeroSlides = resolveHeroSlides({
  ...defaultPublicSiteSettings.homepage,
  hero_slides: Array.from({ length: 7 }, (_, i) => ({
    image: "/images/crab.jpg",
    alt: `Slide ${i + 1}`,
    caption: `Caption ${i + 1}`,
  })),
});
assert.equal(cappedHeroSlides.length, 5);

const {
  REVEAL_STAGGER_STEP_MS,
  MAX_REVEAL_STAGGER_INDEX,
  HEADER_SCROLL_THRESHOLD_PX,
  revealDelayMs,
  shouldDeferReveal,
  isHeaderScrolled,
} = require("../lib/motion.ts");

assert.equal(REVEAL_STAGGER_STEP_MS, 75);
assert.equal(MAX_REVEAL_STAGGER_INDEX, 5);
assert.equal(HEADER_SCROLL_THRESHOLD_PX, 20);
assert.equal(revealDelayMs(0), 0);
assert.equal(revealDelayMs(2), 150);
assert.equal(revealDelayMs(9), 375);
assert.equal(revealDelayMs(-3), 0);
assert.equal(revealDelayMs(Number.NaN), 0);
assert.equal(shouldDeferReveal(980, 900, false), true);
assert.equal(shouldDeferReveal(400, 900, false), false);
assert.equal(shouldDeferReveal(980, 900, true), false);
assert.equal(shouldDeferReveal(980, 0, false), false);
assert.equal(isHeaderScrolled(0), false);
assert.equal(isHeaderScrolled(20), false);
assert.equal(isHeaderScrolled(21), true);

assert.equal(
  fs.existsSync(path.join(__dirname, "../app/template.tsx")),
  true,
  "Expected Next.js app/template.tsx route transition wrapper",
);
assert.equal(
  fs.existsSync(path.join(__dirname, "../components/ui/reveal.tsx")),
  true,
  "Expected reusable Reveal scroll transition component",
);

const headerSource = fs.readFileSync(
  path.join(__dirname, "../components/site-header.tsx"),
  "utf8",
);
assert.equal(headerSource.includes("is-scrolled"), true);
assert.equal(headerSource.includes("is-popping"), true);

const globalsSource = fs.readFileSync(
  path.join(__dirname, "../app/globals.css"),
  "utf8",
);
assert.equal(globalsSource.includes('[data-reveal="pending"]'), true);
assert.equal(globalsSource.includes("@keyframes routeStageEnter"), true);
assert.equal(globalsSource.includes("@keyframes basketBadgePop"), true);

for (const animatedPage of [
  "../app/page.tsx",
  "../app/how-it-works/page.tsx",
  "../app/about/page.tsx",
  "../app/terms/page.tsx",
]) {
  assert.equal(
    fs.readFileSync(path.join(__dirname, animatedPage), "utf8").includes("<Reveal"),
    true,
    `Expected <Reveal in ${animatedPage}`,
  );
}

for (const transactionalPage of [
  "../app/request-quote/page.tsx",
  "../app/quote/[reference]/page.tsx",
  "../app/order/[token]/page.tsx",
  "../app/order/[token]/pay/page.tsx",
]) {
  assert.equal(
    fs
      .readFileSync(path.join(__dirname, transactionalPage), "utf8")
      .includes("<Reveal"),
    false,
    `Expected NO scroll-reveal gating on transactional page ${transactionalPage}`,
  );
}

// Manual GCash & Maya payment flow checks
assert.equal(MAX_PAYMENT_PROOF_BYTES, 8 * 1024 * 1024);
assert.equal(isAcceptedProofFile({ name: "GCash_20261204", type: "", size: 12000 }), true);
assert.equal(isAcceptedProofFile({ name: "receipt.pdf", type: "application/pdf", size: 50000 }), true);
assert.equal(isAcceptedProofFile({ name: "IMG_102.HEIC", type: "image/heic", size: 250000 }), true);
assert.equal(isAcceptedProofFile({ name: "huge.png", type: "image/png", size: 9 * 1024 * 1024 }), false);
assert.equal(isAcceptedProofFile({ name: "script.php", type: "text/x-php", size: 512 }), false);
assert.equal(
  apiEndpoints.orderManualPayment("tok123"),
  "/orders/tok123/manual-payment",
);
assert.match(
  publicOrderPaymentProofUrl("tok123", 42, "http://127.0.0.1:8000"),
  /\/api\/v1\/orders\/tok123\/payments\/42\/proof$/,
);
assert.equal(normalizeManualPayments(undefined).gcash.enabled, true);
assert.equal(normalizeManualPayments(undefined).maya.enabled, true);
assert.match(
  qrImageSrc("/storage/products/gcash_qr_1.png"),
  /\/storage\/products\/gcash_qr_1\.png$/,
);
assert.equal(qrImageSrc("https://evil.example/qr.png"), "");
assert.match(
  qrDownloadUrl("gcash", "/storage/products/gcash_qr_1.jpg"),
  /\/api\/v1\/site-settings\/payment-qr\/gcash\?v=gcash_qr_1\.jpg$/,
);
assert.equal(qrDownloadUrl("maya", "https://evil.example/qr.png"), "");
assert.equal(qrDownloadUrl("gcash", ""), "");
assert.equal(
  fs.existsSync(path.join(__dirname, "../app/order/[token]/pay/page.tsx")),
  true,
);
assert.equal(
  fs.existsSync(path.join(__dirname, "../components/order-payment-view.tsx")),
  true,
);
const quotationViewSource = fs.readFileSync(
  path.join(__dirname, "../components/quotation.tsx"),
  "utf8",
);
assert.equal(quotationViewSource.includes("Proceed to payment"), true);
assert.equal(quotationViewSource.includes("Continue to QR Ph"), false);
assert.equal(quotationViewSource.includes("PayMongo QR Ph"), false);

const orderViewPaymentSource = fs.readFileSync(
  path.join(__dirname, "../components/order-view.tsx"),
  "utf8",
);
assert.equal(orderViewPaymentSource.includes("QR Ph (Online Checkout)"), true);
assert.equal(orderViewPaymentSource.includes("wallet-unavailable-pill"), true);

// Cebu & Bantayan SEO core, duplicate title normalization, category pages, and blog internal linking
const {
  BRAND_NAME,
  formatMetaTitle,
  googleSiteVerification,
  pageMetadata,
} = require("../lib/seo.ts");
const {
  SEAFOOD_CATEGORY_LIST,
  SEAFOOD_CATEGORY_PAGES,
  categoryConfigForApiCategory,
} = require("../lib/seafood-categories.ts");

assert.equal(BRAND_NAME, "IslaSource Seafoods");
assert.equal(
  formatMetaTitle("Danggit Buwad (Dried) from Bantayan | IslaSource Seafoods"),
  "Danggit Buwad (Dried) from Bantayan",
);
assert.equal(
  formatMetaTitle(
    "Danggit Buwad | IslaSource Seafoods | IslaSource Seafoods",
  ),
  "Danggit Buwad",
);
assert.equal(
  formatMetaTitle("Fresh Alimasag (Lambay) - IslaSource"),
  "Fresh Alimasag (Lambay)",
);
assert.equal(formatMetaTitle("IslaSource Seafoods"), "IslaSource Seafoods");
assert.equal(typeof googleSiteVerification(), "string");

const seoMeta = pageMetadata(
  "Bantayan Danggit Buwad Supplier Cebu | IslaSource Seafoods",
  "Sun-dried Bantayan danggit delivered to Cebu.",
  "/seafood/dried",
  "/images/dried-fish.jpg",
);
assert.equal(seoMeta.title, "Bantayan Danggit Buwad Supplier Cebu");
assert.equal(
  seoMeta.openGraph.title,
  "Bantayan Danggit Buwad Supplier Cebu | IslaSource Seafoods",
);
assert.equal(seoMeta.twitter.card, "summary_large_image");
assert.equal(
  seoMeta.twitter.title,
  "Bantayan Danggit Buwad Supplier Cebu | IslaSource Seafoods",
);

assert.equal(SEAFOOD_CATEGORY_LIST.length, 3);
assert.equal(SEAFOOD_CATEGORY_PAGES.fresh.apiCategory, "Fresh seafood");
assert.equal(SEAFOOD_CATEGORY_PAGES.dried.apiCategory, "Dried seafood");
assert.equal(SEAFOOD_CATEGORY_PAGES.frozen.apiCategory, "Frozen seafood");
assert.equal(
  categoryConfigForApiCategory("Dried seafood")?.path,
  "/seafood/dried",
);

for (const categoryPageFile of [
  "../app/seafood/fresh/page.tsx",
  "../app/seafood/dried/page.tsx",
  "../app/seafood/frozen/page.tsx",
]) {
  assert.equal(
    fs.existsSync(path.join(__dirname, categoryPageFile)),
    true,
    `Expected indexable category page ${categoryPageFile}`,
  );
}

const catCollection = catalogCollectionSchema(
  [{ name: "Danggit Buwad", slug: "danggit-buwad", image: "/images/dried-fish.jpg" }],
  1,
  {
    name: "Bantayan Danggit & Buwad Supplier Cebu",
    path: "/seafood/dried",
    description: "Sun-dried Bantayan buwad.",
  },
);
assert.equal(catCollection.name, "Bantayan Danggit & Buwad Supplier Cebu");
assert.equal(catCollection.url.endsWith("/seafood/dried"), true);
assert.equal(catCollection.description, "Sun-dried Bantayan buwad.");
assert.equal(org.areaServed.includes("Cebu City"), true);

const sitemapSource = fs.readFileSync(
  path.join(__dirname, "../app/sitemap.ts"),
  "utf8",
);
assert.equal(sitemapSource.includes("SEAFOOD_CATEGORY_LIST"), true);

const footerSeoSource = fs.readFileSync(
  path.join(__dirname, "../components/site-footer.tsx"),
  "utf8",
);
assert.equal(footerSeoSource.includes('href="/seafood/fresh"'), true);
assert.equal(footerSeoSource.includes('href="/seafood/dried"'), true);
assert.equal(footerSeoSource.includes('href="/seafood/frozen"'), true);
assert.equal(footerSeoSource.includes("tel:${phoneHref}"), true);
assert.equal(footerSeoSource.includes("mailto:${info.contact_email}"), true);
assert.equal(defaultPublicSiteSettings.contact_phone, "09924028116");
assert.equal(
  defaultPublicSiteSettings.contact_email,
  "islasource.support@gmail.com",
);

const blogSlugSeoSource = fs.readFileSync(
  path.join(__dirname, "../app/blog/[slug]/page.tsx"),
  "utf8",
);
assert.equal(blogSlugSeoSource.includes("getPublicProducts"), true);
assert.equal(blogSlugSeoSource.includes("Shop featured island catch."), true);

const layoutSeoSource = fs.readFileSync(
  path.join(__dirname, "../app/layout.tsx"),
  "utf8",
);
assert.equal(layoutSeoSource.includes("googleSiteVerification"), true);
assert.equal(layoutSeoSource.includes("summary_large_image"), true);

// Cloudflare Workers (vinext) & GitHub Actions CI/CD checks
const cfConfigSource = fs.readFileSync(
  path.join(__dirname, "../cloudflare.config.ts"),
  "utf8",
);
assert.equal(cfConfigSource.includes('name: "islasource-frontend"'), true);
assert.equal(cfConfigSource.includes('"islasource.shop"'), true);
assert.equal(cfConfigSource.includes("traces: { enabled: true }"), true);
assert.equal(
  fs.existsSync(
    path.join(__dirname, "../.github/workflows/deploy-cloudflare.yml"),
  ),
  true,
);

console.log(
  "Storefront checks passed: basket storage, quantity bounds, 10-item cap, live quote/order tokens, AI assistant, public cache options, security hardening, Schema.org JSON-LD, hero banner carousel, Option A motion suite, manual GCash/Maya payment flow, Cebu/Bantayan SEO core & category pages, Cloudflare Workers CI/CD.",
);
