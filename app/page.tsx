import { Fragment, Suspense } from "react";
import { connection } from "next/server";
import Image from "next/image";
import { getPublicProducts, type Product } from "@/lib/products";
import { pageMetadata } from "@/lib/seo";
import {
  defaultPublicSiteSettings,
  getPublicSiteSettings,
  siteImageSrc,
  type HomepageSettings,
} from "@/lib/site-settings";
import { ProductCard } from "@/components/product-card";
import { HeroBannerCarousel } from "@/components/hero-banner-carousel";
import { JsonLd } from "@/components/json-ld";
import { Reveal } from "@/components/ui/reveal";
import { ButtonLink, Eyebrow } from "@/components/ui/shared";
import { Icon } from "@/components/ui/icon";
import { WaveMark } from "@/components/brand";
import { organizationSchema, websiteSchema } from "@/lib/structured-data";

const homeTitle =
  "Bantayan Island Fresh Seafood & Buwad Supplier Cebu | IslaSource";
const homeDescription =
  "Order fresh alimasag, scallops, squid & Bantayan danggit buwad sourced direct from fishermen. Free Bantayan delivery (3 kg+) & Cebu North Bus (5 kg+).";
const homeBaseMetadata = pageMetadata(homeTitle, homeDescription, "/");

export const metadata = {
  ...homeBaseMetadata,
  title: { absolute: homeTitle },
  openGraph: {
    ...homeBaseMetadata.openGraph,
    title: homeTitle,
  },
  twitter: {
    ...homeBaseMetadata.twitter,
    title: homeTitle,
  },
};

function renderMultilineHeading(heading: string) {
  const lines = heading
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.map((line, index) => (
    <Fragment key={`${line}-${index}`}>
      {index > 0 && <br />}
      {line}
    </Fragment>
  ));
}

function HomeSections({
  homepage,
  featuredSlot,
}: {
  homepage: HomepageSettings;
  featuredSlot: React.ReactNode;
}) {
  const storySrc = siteImageSrc(homepage.story_image);

  return (
    <>
      {homepage.advisory_enabled && homepage.advisory_text.trim() && (
        <div className="shell" style={{ paddingBlock: "14px" }}>
          <div className="island-advisory-banner" role="status">
            <Icon name="shield" size={16} />
            <span>{homepage.advisory_text.trim()}</span>
          </div>
        </div>
      )}
      <HeroBannerCarousel homepage={homepage} />
      <div className="service-strip shell">
        <Reveal stagger={0}>
          <Icon name="fish" size={29} />
          <span>
            <strong>No own seafood stocks.</strong>
            <small>We start sourcing after your request.</small>
          </span>
        </Reveal>
        <Reveal stagger={1}>
          <Icon name="shield" size={28} />
          <span>
            <strong>Direct supplier connections.</strong>
            <small>Competitive quotes for your needs.</small>
          </span>
        </Reveal>
        <Reveal stagger={2}>
          <Icon name="truck" size={30} />
          <span>
            <strong>Availability confirmed first.</strong>
            <small>Catch and supply can vary each day.</small>
          </span>
        </Reveal>
      </div>
      <section className="section shell home-selection">
        <Reveal className="section-heading">
          <div>
            <Eyebrow>A LITTLE TASTE OF THE ISLAND</Eyebrow>
            <h2>Meet your next good meal.</h2>
          </div>
          <ButtonLink href="/seafood" variant="text" arrow>
            View all seafood
          </ButtonLink>
        </Reveal>
        <div className="product-grid">{featuredSlot}</div>
        <p className="catalog-disclaimer">
          <span />
          Every catch has its season. Prices and availability are confirmed
          after your request.
        </p>
      </section>
      <section className="how-section">
        <div className="shell">
          <Reveal className="section-heading">
            <div>
              <Eyebrow>GOOD SEAFOOD. SIMPLE STEPS.</Eyebrow>
              <h2>
                From your wish list
                <br />
                to your dinner table.
              </h2>
            </div>
            <p>
              You bring the appetite.
              <br />
              We’ll take care of the island connections.
            </p>
          </Reveal>
          <div className="process-grid">
            {[
              {
                n: "01",
                icon: "bag" as const,
                title: "Make your selection",
                text: "Browse our seafood or tell us what you have in mind. Add quantities to your quote request.",
              },
              {
                n: "02",
                icon: "fish" as const,
                title: "We ask the island",
                text: "Our local partners check the catch. We confirm specifications, current prices, and availability.",
              },
              {
                n: "03",
                icon: "check" as const,
                title: "You give the go-ahead",
                text: "Review your personal quotation. Approve the details and complete full payment via GCash or Maya.",
              },
              {
                n: "04",
                icon: "truck" as const,
                title: "The island comes to you",
                text: "We arrange procurement, packing, and delivery. Follow your request every step of the way.",
              },
            ].map((step, index) => (
              <Reveal as="article" key={step.n} stagger={index}>
                <div className="process-top">
                  <span>{step.n}</span>
                  <Icon name={step.icon} size={27} />
                </div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </Reveal>
            ))}
          </div>
          <Reveal>
            <ButtonLink href="/how-it-works" variant="text" arrow>
              A closer look at how it works
            </ButtonLink>
          </Reveal>
        </div>
      </section>
      <section className="island-section shell">
        <Reveal className="island-story-image" variant="scale">
          <Image
            src={storySrc}
            alt={homepage.story_image_alt}
            fill
            unoptimized={/^https?:\/\//i.test(storySrc)}
            sizes="(max-width: 760px) 90vw, 46vw"
          />
          <span className="image-label">
            <Icon name="pin" size={15} />
            Bantayan Island, Cebu
          </span>
        </Reveal>
        <Reveal className="island-story-copy" stagger={2}>
          <Eyebrow>ABOUT ISLASOURCE SEAFOODS</Eyebrow>
          <h2>{renderMultilineHeading(homepage.story_heading)}</h2>
          {homepage.story_paragraphs.map((paragraph, index) => (
            <p key={`story-p-${index}`}>{paragraph}</p>
          ))}
          <ButtonLink href="/about" variant="text" arrow>
            Get to know IslaSource
          </ButtonLink>
          <span className="story-signature">
            Sourced on request. Quoted with care.
          </span>
        </Reveal>
      </section>
      <section className="home-cta">
        <Reveal className="shell">
          <WaveMark size={48} />
          <Eyebrow>LET’S BRING THE ISLAND TO YOUR TABLE</Eyebrow>
          <h2>
            Something good
            <br />
            is on the horizon.
          </h2>
          <p>
            Family feast, restaurant kitchen, or a taste of home.
            <br />
            Tell us what you need. We’ll start with a quote.
          </p>
          <ButtonLink href="/request-quote" arrow>
            Request your seafood quote
          </ButtonLink>
          <small>No account needed. No payment to get started.</small>
        </Reveal>
      </section>
    </>
  );
}

async function LiveHome() {
  await connection();
  const [settings, productsResult] = await Promise.all([
    getPublicSiteSettings(),
    getPublicProducts({ perPage: 4 }).catch(() => null),
  ]);

  const products: Product[] | null = productsResult
    ? productsResult.data
    : null;

  const featuredSlot =
    products === null ? (
      <p className="loading-text">
        The seafood catalog is temporarily unavailable.
      </p>
    ) : !products.length ? (
      <p className="loading-text">
        Published seafood will appear here when available.
      </p>
    ) : (
      products.map((product, index) => (
        <ProductCard key={product.id} product={product} stagger={index} />
      ))
    );

  return (
    <>
      <JsonLd
        data={[
          organizationSchema(settings),
          websiteSchema(settings.business_name),
        ]}
      />
      <HomeSections homepage={settings.homepage} featuredSlot={featuredSlot} />
    </>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <HomeSections
          homepage={defaultPublicSiteSettings.homepage}
          featuredSlot={<p className="loading-text">Loading published seafood…</p>}
        />
      }
    >
      <LiveHome />
    </Suspense>
  );
}
