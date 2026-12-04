"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { revealDelayMs, shouldDeferReveal } from "@/lib/motion";

type RevealTag = "div" | "section" | "article";
type RevealVariant = "up" | "scale";

export function Reveal({
  children,
  as = "div",
  variant = "up",
  stagger = 0,
  className,
  id,
  ariaLabel,
}: {
  children: ReactNode;
  as?: RevealTag;
  variant?: RevealVariant;
  stagger?: number;
  className?: string;
  id?: string;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      el.dataset.reveal = "done";
      return;
    }

    const rect = el.getBoundingClientRect();
    if (!shouldDeferReveal(rect.top, window.innerHeight, reducedMotion)) {
      el.dataset.reveal = "done";
      return;
    }

    const delay = revealDelayMs(stagger);
    if (delay > 0) {
      el.style.setProperty("--reveal-delay", `${delay}ms`);
    }
    el.dataset.reveal = "pending";

    let doneTimer: number | null = null;
    const finishReveal = () => {
      el.dataset.reveal = "done";
      el.style.removeProperty("--reveal-delay");
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (
            entry.isIntersecting ||
            entry.boundingClientRect.top < window.innerHeight * 0.94
          ) {
            el.dataset.reveal = "visible";
            observer.unobserve(el);
            doneTimer = window.setTimeout(finishReveal, delay + 720);
            break;
          }
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (doneTimer !== null) {
        window.clearTimeout(doneTimer);
      }
    };
  }, [stagger]);

  const sharedProps = {
    id,
    className,
    "aria-label": ariaLabel,
    "data-reveal-variant": variant === "scale" ? "scale" : undefined,
  };

  if (as === "section") {
    return (
      <section
        ref={(node) => {
          ref.current = node;
        }}
        {...sharedProps}
      >
        {children}
      </section>
    );
  }

  if (as === "article") {
    return (
      <article
        ref={(node) => {
          ref.current = node;
        }}
        {...sharedProps}
      >
        {children}
      </article>
    );
  }

  return (
    <div
      ref={(node) => {
        ref.current = node;
      }}
      {...sharedProps}
    >
      {children}
    </div>
  );
}
