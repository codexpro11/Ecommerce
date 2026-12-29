import { useState } from 'react';
import { Link } from 'react-router-dom';
import ProductImage from '../components/product/ProductImage';
import Icon from '../components/ui/Icon';
import StateMessage from '../components/ui/StateMessage';
import { useCatalogue } from '../context/contexts';
import { usePageMeta } from '../hooks/usePageMeta';
import { formatPrice } from '../lib/format';
import { matchesText, newestFirst, stockStatus } from '../lib/products';
import './Manage.css';

export default function Manage() {
  usePageMeta({ title: 'Manage products', index: false });
  const { status, products, retry } = useCatalogue();
  const [text, setText] = useState('');
  const shown = newestFirst(products).filter((product) => matchesText(product, text));

  return (
    <div className="container page manage-page">
      <header className="manage-head">
        <h1 className="page-title">Products</h1>
        <div className="manage-actions">
          <Link to="/manage/orders" className="btn btn-outline">
            All orders
          </Link>
          <Link to="/add-product" className="btn btn-primary">
            Add product
          </Link>
        </div>
      </header>

      {status === 'loading' && <p role="status">Loading products…</p>}
      {status === 'error' && (
        <StateMessage
          isError
          title="Products did not load"
          action={
            <button type="button" className="btn btn-primary" onClick={retry}>
              Try again
            </button>
          }
        />
      )}
      {status === 'ready' && products.length === 0 && (
        <StateMessage title="No products yet">Add your first one and it goes straight into the shop.</StateMessage>
      )}
      {status === 'ready' && products.length > 0 && (
        <>
          <div className="field manage-search">
            <label htmlFor="manage-search">Find a product</label>
            <input
              id="manage-search"
              type="search"
              className="input"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
          <ul className="manage-list">
            {shown.map((product) => (
              <li key={product.id}>
                <ProductImage product={product} />
                <div>
                  <strong>{product.productName}</strong>
                  <span className="muted">{[product.brand, product.category].filter(Boolean).join(', ')}</span>
                </div>
                <span className="manage-price">{formatPrice(product.price)}</span>
                <span className="manage-stock">
                  {product.stockQuantity ?? 0} in stock
                  {!product.productAvailable && <span className="muted"> ({stockStatus(product).label})</span>}
                </span>
                <Link
                  to={`/update-product/${product.id}`}
                  className="icon-btn"
                  aria-label={`Edit ${product.productName}`}
                >
                  <Icon name="edit" />
                </Link>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="muted">No product matches that.</p>}
        </>
      )}
    </div>
  );
}
