"use client";

import Image from "next/image";
import { Fragment, useEffect, useState } from "react";
import {
  HERO_CAROUSEL_INTERVAL_MS,
  resolveHeroSlides,
  type HomepageSettings,
} from "@/lib/site-settings";
import { ButtonLink } from "./ui/shared";

function renderHeroHeadline(headline: string) {
  const lines = headline
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return "Island seafood.";

  return lines.map((line, index) => {
    const isLast = index === lines.length - 1 && lines.length > 1;
    return (
      <Fragment key={`${line}-${index}`}>
        {index > 0 && <br />}
        {isLast ? <em>{line}</em> : line}
      </Fragment>
    );
  });
}

export function HeroBannerCarousel({
  homepage,
}: {
  homepage: HomepageSettings;
}) {
  const slides = resolveHeroSlides(homepage);
  const slideCount = slides.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);

  const safeIndex = activeIndex < slideCount ? activeIndex : 0;
  const isPaused = hoverPaused || focusPaused || slideCount <= 1;

  useEffect(() => {
    if (isPaused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const id = window.setInterval(() => {
      if (document.hidden) return;
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, HERO_CAROUSEL_INTERVAL_MS);

    return () => window.clearInterval(id);
  }, [isPaused, slideCount, safeIndex]);

  function stepSlide(delta: number) {
    if (slideCount <= 1) return;
    setActiveIndex((prev) => (prev + delta + slideCount) % slideCount);
  }

  const currentSlide = slides[safeIndex];

  return (
    <section
      className={`hero-banner${isPaused ? " is-paused" : ""}`}
      aria-roledescription={slideCount > 1 ? "carousel" : undefined}
      aria-label="Featured Bantayan Island seafood"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocusCapture={() => setFocusPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocusPaused(false);
        }
      }}
    >
      <div className="hero-banner-slides" aria-hidden="true">
        {slides.map((slide, index) => {
          const isActive = index === safeIndex;
          return (
            <div
              key={`${slide.src}-${index}`}
              className={`hero-banner-slide${isActive ? " is-active" : ""}`}
            >
              <Image
                src={slide.src}
                alt={slide.alt}
                fill
                priority={index === 0}
                unoptimized={/^https?:\/\//i.test(slide.src)}
                sizes="100vw"
              />
            </div>
          );
        })}
      </div>

      <div className="hero-banner-scrim" aria-hidden="true" />

      <div className="shell hero-banner-inner">
        <div className="hero-banner-copy">
          <p className="hero-banner-eyebrow">{homepage.hero_eyebrow}</p>
          <h1>{renderHeroHeadline(homepage.hero_headline)}</h1>
          <p className="hero-banner-subtext">{homepage.hero_subtext}</p>
          <div className="button-row hero-banner-actions">
            <ButtonLink href="/seafood" variant="coral" arrow>
              Explore our seafood
            </ButtonLink>
            <ButtonLink href="/how-it-works" variant="hero-outline">
              How it works <span className="hero-banner-arrow">↗</span>
            </ButtonLink>
          </div>
          <div className="hero-banner-footnote">
            <span className="tiny-wave" aria-hidden="true">
              ≈
            </span>
            <span>
              Fresh. Frozen. Dried.{" "}
              <strong>Sourced on request. Quoted with care.</strong>
            </span>
          </div>
        </div>
      </div>

      {(slideCount > 1 || Boolean(currentSlide?.caption)) && (
        <div className="hero-banner-controls">
          {currentSlide?.caption && (
            <span className="hero-banner-caption">{currentSlide.caption}</span>
          )}
          {slideCount > 1 && (
            <div className="hero-banner-nav">
              <div
                className="hero-banner-dots"
                role="tablist"
                aria-label="Choose banner photo"
              >
                {slides.map((slide, index) => {
                  const active = index === safeIndex;
                  return (
                    <button
                      key={`dot-${slide.src}-${index}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Show banner slide ${index + 1} of ${slideCount}`}
                      className={`hero-banner-dot${active ? " is-active" : ""}`}
                      onClick={() => setActiveIndex(index)}
                    >
                      <span
                        key={active ? `fill-${safeIndex}` : `idle-${index}`}
                        className="hero-banner-dot-fill"
                      />
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="hero-banner-arrow-btn"
                aria-label="Previous banner photo"
                onClick={() => stepSlide(-1)}
              >
                ‹
              </button>
              <button
                type="button"
                className="hero-banner-arrow-btn"
                aria-label="Next banner photo"
                onClick={() => stepSlide(1)}
              >
                ›
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
