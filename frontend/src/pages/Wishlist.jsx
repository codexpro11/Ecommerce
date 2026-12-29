import { Link } from 'react-router-dom';
import ProductGrid, { ProductGridSkeleton } from '../components/product/ProductGrid';
import StateMessage from '../components/ui/StateMessage';
import { useCatalogue, useWishlist } from '../context/contexts';
import { usePageMeta } from '../hooks/usePageMeta';
import './Wishlist.css';

export default function Wishlist() {
  usePageMeta({ title: 'Wishlist', index: false });
  const catalogue = useCatalogue();
  const { status, items } = useWishlist();
  const products = items.map((item) => catalogue.byId.get(item.productId)).filter(Boolean);
  const failed = status === 'error' || catalogue.status === 'error';
  const loading = !failed && (status === 'loading' || catalogue.status === 'loading');

  return (
    <div className="container page wishlist-page">
      <h1 className="page-title">Wishlist</h1>
      {loading && <ProductGridSkeleton count={4} />}
      {failed && (
        <StateMessage
          isError
          title="Your wishlist did not load"
          action={
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Try again
            </button>
          }
        >
          Check your connection and try again.
        </StateMessage>
      )}
      {!loading && !failed && products.length === 0 && (
        <StateMessage
          title="Nothing saved yet"
          action={
            <Link to="/products" className="btn btn-primary">
              Shop everything
            </Link>
          }
        >
          Tap the heart on a product to keep it here.
        </StateMessage>
      )}
      {!loading && !failed && products.length > 0 && <ProductGrid products={products} headingLevel="h2" />}
    </div>
  );
}
