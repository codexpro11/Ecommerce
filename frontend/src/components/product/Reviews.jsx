import { useChat } from '../../context/contexts';
import { formatDate } from '../../lib/format';
import './Reviews.css';

/** Reviews from `product.reviews`, or an empty state until a product has some. */
export default function Reviews({ product }) {
  const { open: openChat } = useChat();
  const reviews = product.reviews ?? [];
  return (
    <section className="container section reviews" aria-labelledby="product-reviews">
      <h2 id="product-reviews" className="section-title">
        Reviews
      </h2>
      {reviews.length === 0 ? (
        <div className="reviews-empty">
          <p>No reviews yet. If you want to know something before you buy, ask the assistant.</p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => openChat(`I have a question about ${product.productName}: `)}
          >
            Ask a question
          </button>
        </div>
      ) : (
        <ul>
          {reviews.map((review, i) => (
            <li key={review.id ?? i}>
              <p className="reviews-score">{review.rating} out of 5</p>
              <p>{review.text}</p>
              <p className="muted">{[review.author, formatDate(review.date)].filter(Boolean).join(', ')}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
