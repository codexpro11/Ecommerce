import { Link } from 'react-router-dom';
import Reveal from '../ui/Reveal';
import './Testimonials.css';

const MAX_SHOWN = 3;

/** Quotes from real reviews, `product.reviews`. Shows nothing until there are some. */
export default function Testimonials({ products }) {
  const reviews = products
    .flatMap((product) => (product.reviews ?? []).map((review) => ({ ...review, product })))
    .filter((review) => review.text && review.rating >= 4)
    .slice(0, MAX_SHOWN);
  if (reviews.length === 0) return null;

  return (
    <section className="container section" aria-labelledby="reviews">
      <h2 id="reviews" className="section-title">
        What people say
      </h2>
      <ul className="testimonials">
        {reviews.map((review, i) => (
          <Reveal as="li" key={review.id ?? i} index={i}>
            <blockquote>{review.text}</blockquote>
            <p>
              {review.author} on <Link to={`/product/${review.product.id}`}>{review.product.productName}</Link>
            </p>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
