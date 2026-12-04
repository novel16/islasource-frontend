"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  BLOG_CATEGORIES,
  formatBlogDate,
  getPublicBlogPosts,
  PUBLIC_BLOG_PER_PAGE,
  type BlogCategory,
  type PublicBlogPage,
  type PublicBlogPostSummary,
} from "@/lib/blog";
import { productImageSrc } from "@/lib/products";
import { Icon } from "./ui/icon";
import { Reveal } from "./ui/reveal";
import { Badge } from "./ui/shared";

export function BlogPostCard({
  post,
  stagger = 0,
}: {
  post: PublicBlogPostSummary;
  stagger?: number;
}) {
  const cover = productImageSrc(post.cover_image);
  const dateLabel = formatBlogDate(post.published_at);

  return (
    <Reveal as="article" className="product-card blog-card" stagger={stagger}>
      <Link
        href={`/blog/${post.slug}`}
        className="product-image-link"
        aria-label={`Read ${post.title}`}
      >
        <Image
          src={cover}
          alt={post.cover_image_alt || post.title}
          fill
          unoptimized={/^https?:\/\//i.test(cover)}
          sizes="(max-width: 600px) 90vw, (max-width: 1000px) 45vw, 32vw"
        />
        <Badge>
          <Icon name="fish" size={13} />
          {post.category}
        </Badge>
        <span className="image-arrow">
          <Icon name="arrow" size={20} />
        </span>
      </Link>
      <div className="product-card-body">
        <span className="product-local">
          {dateLabel ? `${dateLabel} · Bantayan Island` : post.category}
        </span>
        <h3>
          <Link href={`/blog/${post.slug}`}>{post.title}</Link>
        </h3>
        <p className="blog-card-excerpt">{post.excerpt}</p>
        <div className="product-card-bottom">
          <span>Read island story</span>
          <Link
            href={`/blog/${post.slug}`}
            aria-label={`Open ${post.title}`}
          >
            <Icon name="arrow" size={18} />
          </Link>
        </div>
      </div>
    </Reveal>
  );
}

export function BlogFeed({ initialPage }: { initialPage: PublicBlogPage }) {
  const [blogPage, setBlogPage] = useState<PublicBlogPage>(initialPage);
  const [category, setCategory] = useState<BlogCategory | "All">("All");
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const counts =
    blogPage.meta.category_counts ?? initialPage.meta.category_counts ?? {};
  const availableCategories = BLOG_CATEGORIES.filter(
    (cat) => (counts[cat] ?? 0) > 0,
  );
  const publishedTotal = Object.keys(counts).length
    ? Object.values(counts).reduce((sum, count) => sum + (count ?? 0), 0)
    : initialPage.meta.total;

  async function fetchPosts(
    nextPage: number,
    nextCategory: BlogCategory | "All",
    nextQuery: string,
  ) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsLoading(true);
    setLoadError(null);
    try {
      const next = await getPublicBlogPosts({
        page: nextPage,
        perPage: PUBLIC_BLOG_PER_PAGE,
        category: nextCategory === "All" ? undefined : nextCategory,
        search: nextQuery.trim() || undefined,
        signal: controller.signal,
      });
      setBlogPage(next);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setLoadError(
        error instanceof Error
          ? error.message
          : "We couldn’t load blog updates right now.",
      );
    } finally {
      if (abortRef.current === controller) {
        setIsLoading(false);
      }
    }
  }

  function handleCategory(nextCat: BlogCategory | "All") {
    if (nextCat === category && blogPage.meta.current_page === 1) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setCategory(nextCat);
    void fetchPosts(1, nextCat, query);
  }

  function handleSearch(nextQuery: string) {
    setQuery(nextQuery);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void fetchPosts(1, category, nextQuery);
    }, 250);
  }

  return (
    <>
      <div className="catalog-toolbar" ref={toolbarRef}>
        <div className="filter-tabs" role="tablist" aria-label="Blog category">
          <button
            type="button"
            role="tab"
            aria-selected={category === "All"}
            className={category === "All" ? "selected" : ""}
            onClick={() => handleCategory("All")}
          >
            All stories <span>{publishedTotal}</span>
          </button>
          {availableCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              className={category === cat ? "selected" : ""}
              onClick={() => handleCategory(cat)}
            >
              {cat} <span>{counts[cat] ?? 0}</span>
            </button>
          ))}
        </div>
        <label className="search-field" aria-label="Search island stories">
          <Icon name="search" size={15} />
          <input
            type="search"
            value={query}
            placeholder="Search boat visits or catches…"
            onChange={(event) => handleSearch(event.target.value)}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => handleSearch("")}
            >
              <Icon name="close" size={14} />
            </button>
          )}
        </label>
      </div>

      <p className="result-count" aria-live="polite">
        {isLoading
          ? "Updating stories…"
          : `Showing ${blogPage.data.length} of ${blogPage.meta.total} island ${blogPage.meta.total === 1 ? "story" : "stories"}`}
      </p>

      {loadError ? (
        <div className="empty-state compact">
          <h3>Couldn’t load stories</h3>
          <p>{loadError}</p>
          <button
            type="button"
            className="button button-outline"
            onClick={() =>
              void fetchPosts(blogPage.meta.current_page, category, query)
            }
          >
            Try again
          </button>
        </div>
      ) : blogPage.data.length > 0 ? (
        <div
          className={`product-grid blog-grid catalog-grid${isLoading ? " is-loading" : ""}`}
        >
          {blogPage.data.map((post, index) => (
            <BlogPostCard key={post.id} post={post} stagger={index % 4} />
          ))}
        </div>
      ) : (
        <div className="empty-state compact">
          <h3>No matching island stories</h3>
          <p>Try clearing your search or selecting another category.</p>
          <button
            type="button"
            className="button button-outline"
            onClick={() => {
              setQuery("");
              setCategory("All");
              void fetchPosts(1, "All", "");
            }}
          >
            Show all stories
          </button>
        </div>
      )}

      {blogPage.meta.last_page > 1 && (
        <nav className="catalog-pagination" aria-label="Blog pages">
          {Array.from(
            { length: blogPage.meta.last_page },
            (_, idx) => idx + 1,
          ).map((pageNum) => (
            <button
              key={pageNum}
              type="button"
              disabled={isLoading}
              aria-label={`Page ${pageNum}`}
              aria-current={
                pageNum === blogPage.meta.current_page ? "page" : undefined
              }
              className={`catalog-page-dot${pageNum === blogPage.meta.current_page ? " is-active" : ""}`}
              onClick={() => {
                toolbarRef.current?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                });
                void fetchPosts(pageNum, category, query);
              }}
            >
              <span />
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
