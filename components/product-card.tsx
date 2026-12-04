import Image from "next/image";
import Link from "next/link";
import { productImageSrc, type Product } from "@/lib/products";
import { Badge } from "./ui/shared";
import { Icon } from "./ui/icon";
import { Reveal } from "./ui/reveal";

export function ProductCard({
  product,
  stagger = 0,
}: {
  product: Product;
  stagger?: number;
}) {
  const image = productImageSrc(product.image);
  const reviewsCount = product.reviews_count ?? 0;
  const hasRating = reviewsCount > 0 && product.rating_avg != null;

  return (
    <Reveal as="article" className="product-card" stagger={stagger}>
      <Link
        href={`/seafood/${product.slug}`}
        className="product-image-link"
        aria-label={`View ${product.name}`}
      >
        <Image
          src={image}
          alt={product.image_alt}
          fill
          unoptimized={/^https?:\/\//i.test(image)}
          sizes="(max-width: 600px) 90vw, (max-width: 1000px) 45vw, 25vw"
        />
        <Badge>
          {product.category === "Dried seafood" ? (
            <Icon name="sun" size={12} />
          ) : product.category === "Frozen seafood" ? (
            <Icon name="snow" size={12} />
          ) : (
            <Icon name="fish" size={13} />
          )}
          {product.category}
        </Badge>
        <span className="image-arrow">
          <Icon name="arrow" size={20} />
        </span>
      </Link>
      <div className="product-card-body">
        <span className="product-local">{product.category}</span>
        <h3>
          <Link href={`/seafood/${product.slug}`}>{product.name}</Link>
        </h3>
        {hasRating && (
          <div
            className="product-card-rating"
            aria-label={`Rated ${Number(product.rating_avg).toFixed(1)} out of 5 from ${reviewsCount} verified reviews`}
          >
            <span className="rating-star">★</span>
            <strong>{Number(product.rating_avg).toFixed(1)}</strong>
            <span>
              ({reviewsCount} {reviewsCount === 1 ? "review" : "reviews"})
            </span>
          </div>
        )}
        <div className="product-card-bottom">
          <span>Price on request</span>
          <Link
            href={`/seafood/${product.slug}`}
            aria-label={`Request ${product.name}`}
          >
            <Icon name="plus" size={19} />
          </Link>
        </div>
      </div>
    </Reveal>
  );
}
