import './Rating.css';

/** Shows nothing until a product has a `rating` and a `reviewCount`. */
export default function Rating({ product }) {
  if (!product.reviewCount) return null;
  return (
    <p className="rating">
      <span className="rating-stars" style={{ '--filled': `${(product.rating / 5) * 100}%` }} aria-hidden="true">
        ★★★★★
      </span>
      <span>
        <span className="visually-hidden">Rated </span>
        {Number(product.rating).toFixed(1)}
        <span className="visually-hidden"> out of 5 from {product.reviewCount} reviews</span>
        <span aria-hidden="true"> ({product.reviewCount})</span>
      </span>
    </p>
  );
}
