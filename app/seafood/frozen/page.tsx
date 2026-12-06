import { SeafoodCategoryPage } from "@/components/seafood-category-page";
import { SEAFOOD_CATEGORY_PAGES } from "@/lib/seafood-categories";
import { pageMetadata } from "@/lib/seo";

const category = SEAFOOD_CATEGORY_PAGES.frozen;

export const metadata = pageMetadata(
  category.metaTitle,
  category.metaDescription,
  category.path,
  category.ogImage,
);

export default function FrozenSeafoodPage() {
  return <SeafoodCategoryPage slug="frozen" />;
}
