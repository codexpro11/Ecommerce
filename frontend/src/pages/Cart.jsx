import { Link } from 'react-router-dom';
import CartLine from '../components/CartLine';
import ProductGrid from '../components/product/ProductGrid';
import StateMessage from '../components/ui/StateMessage';
import { useCatalogue } from '../context/contexts';
import { useCartLines } from '../hooks/useCartLines';
import { usePageMeta } from '../hooks/usePageMeta';
import { formatPrice, plural } from '../lib/format';
import { isBuyable, newestFirst } from '../lib/products';
import './Cart.css';

export default function Cart() {
  usePageMeta({ title: 'Your bag', index: false });
  const { products, bestSellers } = useCatalogue();
  const { lines, total, count, ready } = useCartLines();

  const inBag = new Set(lines.map((line) => line.productId));
  const suggestions = [...new Set([...bestSellers, ...newestFirst(products)])]
    .filter((p) => isBuyable(p) && !inBag.has(p.id))
    .slice(0, 4);

  return (
    <div className="container page">
      <h1 className="page-title">Your bag</h1>
      {count === 0 ? (
        <div className="cart-empty">
          <StateMessage
            title="Nothing in here yet"
            action={
              <Link to="/products" className="btn btn-primary">
                Shop everything
              </Link>
            }
          >
            What you add stays here, even if you close this page.
          </StateMessage>
        </div>
      ) : (
        <div className="cart-layout">
          <ul className="cart-lines">
            {lines.map((line) => (
              <CartLine key={line.productId} line={line} />
            ))}
          </ul>
          <aside className="summary" aria-label="Summary">
            <p>
              {plural(count, 'item')} <span>{formatPrice(total)}</span>
            </p>
            <p className="summary-total">
              Total <span>{formatPrice(total)}</span>
            </p>
            {ready ? (
              <Link to="/checkout" className="btn btn-primary btn-block">
                Check out
              </Link>
            ) : (
              <button type="button" className="btn btn-primary btn-block" disabled>
                Check out
              </button>
            )}
            {!ready && <p className="field-hint">Fix the lines marked in red to check out.</p>}
          </aside>
        </div>
      )}
      {suggestions.length > 0 && (
        <section className="section" aria-labelledby="cart-more">
          <div className="section-head">
            <h2 id="cart-more" className="section-title">
              While you are here
            </h2>
          </div>
          <ProductGrid products={suggestions} />
        </section>
      )}
    </div>
  );
}
