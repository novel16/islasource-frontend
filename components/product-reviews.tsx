"use client";

import { useEffect, useRef, useState } from "react";
import { orderAttachmentSrc } from "@/lib/orders";
import {
  formatRatingStars,
  getPublicProductReviews,
  PUBLIC_REVIEWS_PER_PAGE,
  visibleReviewPages,
  type PublicProductReview,
  type PublicProductReviewsMeta,
} from "@/lib/products";
import { Eyebrow } from "./ui/shared";

export function ProductReviews({
  slug,
  initialReviews,
  initialMeta,
  ratingAvg,
  serviceRatingAvg,
  packingRatingAvg,
}: {
  slug: string;
  initialReviews: PublicProductReview[];
  initialMeta?: PublicProductReviewsMeta;
  ratingAvg: number | null;
  serviceRatingAvg: number | null;
  packingRatingAvg: number | null;
}) {
  const fallbackMeta: PublicProductReviewsMeta = initialMeta ?? {
    current_page: 1,
    last_page: 1,
    per_page: PUBLIC_REVIEWS_PER_PAGE,
    total: initialReviews.length,
  };

  const [reviews, setReviews] = useState<PublicProductReview[]>(initialReviews);
  const [meta, setMeta] = useState<PublicProductReviewsMeta>(fallbackMeta);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lightbox, setLightbox] = useState<{
    src: string;
    author: string;
  } | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!lightbox) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setLightbox(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  if (meta.total === 0 && reviews.length === 0) {
    return null;
  }

  async function goToPage(nextPage: number) {
    if (
      loading ||
      nextPage < 1 ||
      nextPage > meta.last_page ||
      nextPage === meta.current_page
    ) {
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError("");

    try {
      const pageData = await getPublicProductReviews(
        slug,
        nextPage,
        controller.signal,
      );
      setReviews(pageData.data);
      setMeta(pageData.meta);
      sectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError("We couldn’t load that page of reviews. Please try again.");
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }

  const fromIndex =
    meta.total === 0 ? 0 : (meta.current_page - 1) * meta.per_page + 1;
  const toIndex = Math.min(meta.total, fromIndex + reviews.length - 1);
  const pages = visibleReviewPages(meta.current_page, meta.last_page);

  return (
    <section
      id="reviews"
      ref={sectionRef}
      className="verified-reviews-section"
      style={{ scrollMarginTop: 28 }}
    >
      <div className="section-heading">
        <div>
          <Eyebrow>100% VERIFIED ISLAND ORDERS</Eyebrow>
          <h2>Verified buyer reviews.</h2>
        </div>
        <div className="review-breakdown-strip">
          {ratingAvg != null && (
            <span>
              Seafood quality: <strong>★ {Number(ratingAvg).toFixed(1)}</strong>
            </span>
          )}
          {serviceRatingAvg != null && (
            <span>
              Customer service:{" "}
              <strong>★ {Number(serviceRatingAvg).toFixed(1)}</strong>
            </span>
          )}
          {packingRatingAvg != null && (
            <span>
              Ice &amp; cargo packing:{" "}
              <strong>★ {Number(packingRatingAvg).toFixed(1)}</strong>
            </span>
          )}
        </div>
      </div>

      {error && (
        <p className="form-error" role="alert" style={{ marginBottom: 14 }}>
          {error}
        </p>
      )}

      <div
        className={`verified-reviews-list${loading ? " is-loading" : ""}`}
        aria-busy={loading}
      >
        {reviews.map((rev) => {
          const photoSrc = orderAttachmentSrc(rev.photo_path);
          return (
            <article key={rev.id} className="panel verified-review-card">
              <div className="verified-review-top">
                <div>
                  <strong>{rev.masked_author}</strong>
                  <span className="verified-order-pill">✓ Verified Order</span>
                </div>
                {rev.published_at && (
                  <time dateTime={rev.published_at}>
                    {new Intl.DateTimeFormat("en-PH", {
                      dateStyle: "medium",
                    }).format(new Date(rev.published_at))}
                  </time>
                )}
              </div>
              <div className="verified-review-stars">
                <span>
                  Seafood:{" "}
                  <strong className="rating-star">
                    {formatRatingStars(rev.item_rating)}
                  </strong>
                </span>
                <span className="muted">
                  · Service {rev.service_rating}★ · Packing {rev.packing_rating}
                  ★
                </span>
              </div>
              <p className="verified-review-comment">{rev.comment}</p>
              {photoSrc && (
                <div className="verified-review-photo-row">
                  <button
                    type="button"
                    className="verified-review-photo-btn"
                    aria-label={`View photo shared by ${rev.masked_author}`}
                    onClick={() =>
                      setLightbox({ src: photoSrc, author: rev.masked_author })
                    }
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- Uploaded runtime storage photo */}
                    <img
                      src={photoSrc}
                      alt={`Seafood photo shared by ${rev.masked_author}`}
                      loading="lazy"
                    />
                  </button>
                </div>
              )}
              {rev.admin_reply && (
                <div className="verified-review-reply">
                  <strong>IslaSource Seafoods replied:</strong>
                  <p>{rev.admin_reply}</p>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {meta.last_page > 1 && (
        <nav
          className="reviews-pagination"
          aria-label="Buyer reviews pagination"
        >
          <span className="reviews-pagination-summary">
            Showing {fromIndex}–{toIndex} of {meta.total} verified reviews
          </span>
          <div className="reviews-pagination-controls">
            <button
              type="button"
              className="button button-outline"
              disabled={loading || meta.current_page <= 1}
              onClick={() => void goToPage(meta.current_page - 1)}
            >
              ← Previous
            </button>
            <div className="reviews-page-numbers">
              {pages.map((entry, idx) =>
                entry === "..." ? (
                  <span key={`gap-${idx}`} className="reviews-page-gap">
                    …
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    disabled={loading}
                    aria-label={`Page ${entry}`}
                    aria-current={
                      entry === meta.current_page ? "page" : undefined
                    }
                    className={entry === meta.current_page ? "is-active" : ""}
                    onClick={() => void goToPage(entry)}
                  >
                    {entry}
                  </button>
                ),
              )}
            </div>
            <button
              type="button"
              className="button button-outline"
              disabled={loading || meta.current_page >= meta.last_page}
              onClick={() => void goToPage(meta.current_page + 1)}
            >
              Next →
            </button>
          </div>
        </nav>
      )}

      {lightbox && (
        <div
          className="receive-modal-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label={`Buyer photo from ${lightbox.author}`}
          onClick={() => setLightbox(null)}
        >
          <div
            className="panel review-lightbox-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="review-lightbox-header">
              <strong>Photo shared by {lightbox.author}</strong>
              <button
                type="button"
                className="button button-outline"
                onClick={() => setLightbox(null)}
              >
                Close ✕
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- Uploaded runtime storage photo */}
            <img src={lightbox.src} alt={`Seafood photo from ${lightbox.author}`} />
          </div>
        </div>
      )}
    </section>
  );
}
