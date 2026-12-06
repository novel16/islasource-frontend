import type { MetadataRoute } from "next";
import { getPublicBlogPosts } from "@/lib/blog";
import { getPublicProducts } from "@/lib/products";
import { SEAFOOD_CATEGORY_LIST } from "@/lib/seafood-categories";
import { siteUrl } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: { path: string; priority: number }[] = [
    { path: "", priority: 1 },
    { path: "/seafood", priority: 0.9 },
    ...SEAFOOD_CATEGORY_LIST.map((category) => ({
      path: category.path,
      priority: 0.85,
    })),
    { path: "/blog", priority: 0.8 },
    { path: "/how-it-works", priority: 0.8 },
    { path: "/about", priority: 0.75 },
    { path: "/terms", priority: 0.6 },
  ];

  const entries: MetadataRoute.Sitemap = staticPages.map(
    ({ path, priority }) => ({
      url: `${siteUrl}${path}`,
      changeFrequency: "weekly",
      priority,
    }),
  );

  try {
    const { data } = await getPublicProducts({ perPage: 100 });
    for (const product of data) {
      if (!product.indexable) continue;
      const canonical = product.canonical_url || `${siteUrl}/seafood/${product.slug}`;
      if (new URL(canonical).origin !== new URL(siteUrl).origin) continue;
      entries.push({
        url: canonical,
        lastModified: product.updated_at,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  } catch {
    // Keep the public pages in the sitemap if the catalog API is unavailable.
  }

  try {
    const { data: posts } = await getPublicBlogPosts({ perPage: 100 });
    for (const post of posts) {
      entries.push({
        url: `${siteUrl}/blog/${post.slug}`,
        lastModified: post.updated_at,
        changeFrequency: "weekly",
        priority: 0.65,
      });
    }
  } catch {
    // Keep the public pages in the sitemap if the blog API is unavailable.
  }

  return entries;
}
