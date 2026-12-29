import { Link } from 'react-router-dom';
import ProductGrid from '../components/product/ProductGrid';
import { useCatalogue } from '../context/contexts';
import { usePageMeta } from '../hooks/usePageMeta';
import { isBuyable, newestFirst } from '../lib/products';
import './NotFound.css';

export default function NotFound() {
  usePageMeta({ title: 'Page not found', index: false });
  const { products } = useCatalogue();
  const newest = newestFirst(products).filter(isBuyable).slice(0, 4);
  return (
    <>
      <section className="not-found">
        <div className="container">
          <p className="not-found-number" aria-hidden="true">
            4
            <svg viewBox="0 0 16 18">
              <path d="M0 18V8a8 8 0 0 1 16 0v10h-5V8a3 3 0 0 0-6 0v10z" />
            </svg>
            4
          </p>
          <h1>This page is not on the shelf.</h1>
          <p>The link may be old, or the address has a typo.</p>
          <div className="not-found-actions">
            <Link to="/products" className="btn btn-primary">
              Shop everything
            </Link>
            <Link to="/" className="btn btn-outline">
              Go home
            </Link>
          </div>
        </div>
      </section>
      {newest.length > 0 && (
        <section className="container page" aria-labelledby="not-found-new">
          <div className="section-head">
            <h2 id="not-found-new" className="section-title">
              New in
            </h2>
          </div>
          <ProductGrid products={newest} />
        </section>
      )}
    </>
  );
}
