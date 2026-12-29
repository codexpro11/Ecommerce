import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getProductById, getProductImageUrl } from '../api/client';
import Price from '../components/product/Price';
import ProductGrid from '../components/product/ProductGrid';
import ProductImage from '../components/product/ProductImage';
import Rating from '../components/product/Rating';
import Reviews from '../components/product/Reviews';
import WishlistButton from '../components/product/WishlistButton';
import Icon from '../components/ui/Icon';
import QuantityStepper from '../components/ui/QuantityStepper';
import StateMessage from '../components/ui/StateMessage';
import { useCart, useCatalogue, useChat } from '../context/contexts';
import { usePageMeta } from '../hooks/usePageMeta';
import { formatDate } from '../lib/format';
import { categoryKey, isBuyable, relatedTo, stockOf, stockStatus, toCartItem } from '../lib/products';
import './ProductDetail.css';

const RELATED_COUNT = 4;

export default function ProductDetail() {
  const { id } = useParams();
  // A new key starts each product with a fresh page
  return <ProductPage key={id} id={Number(id)} />;
}

function ProductPage({ id }) {
  const { byId } = useCatalogue();
  const [fetched, setFetched] = useState({ product: null, failed: false });

  // The catalogue shows the page at once. This request brings today's price and stock.
  useEffect(() => {
    let current = true;
    getProductById(id)
      .then((product) => current && setFetched({ product, failed: false }))
      .catch(() => current && setFetched({ product: null, failed: true }));
    return () => {
      current = false;
    };
  }, [id]);

  const product = fetched.product ?? byId.get(id);
  usePageMeta({
    title: product?.productName ?? 'Product',
    description: product?.description || undefined,
    index: !fetched.failed,
  });

  if (!product && fetched.failed) {
    return (
      <div className="container page">
        <StateMessage
          as="h1"
          title="We could not find that product"
          action={
            <Link to="/products" className="btn btn-primary">
              Shop everything
            </Link>
          }
        >
          It may have been taken off the shelves, or the link may be wrong.
        </StateMessage>
      </div>
    );
  }
  if (!product) return <ProductSkeleton />;
  return <ProductView product={product} />;
}

function ProductView({ product }) {
  const { products } = useCatalogue();
  const { cart, dispatch, addItem, open: openCart } = useCart();
  const { open: openChat } = useChat();
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(1);
  const zoomRef = useRef(null);
  const actionsRef = useRef(null);
  const actionsVisible = useIsVisible(actionsRef);

  const buyable = isBuyable(product);
  const inCart = cart.find((item) => item.productId === product.id)?.quantity ?? 0;
  const canAdd = stockOf(product) - inCart;
  const { label, level } = stockStatus(product);
  const related = relatedTo(product, products, RELATED_COUNT);
  const category = product.category?.trim();

  const addToBag = () => {
    addItem(toCartItem(product, Math.min(quantity, canAdd)));
    setQuantity(1);
    openCart();
  };

  const buyNow = () => {
    if (inCart === 0) addItem(toCartItem(product, quantity));
    else if (inCart < quantity) dispatch({ type: 'SET_QUANTITY', productId: product.id, quantity });
    navigate('/checkout');
  };

  const addButton = (
    <button type="button" className="btn btn-primary" onClick={addToBag} disabled={canAdd < 1}>
      {!buyable ? label : canAdd < 1 ? 'All in your bag' : 'Add to bag'}
    </button>
  );

  return (
    <>
      <article className="container product-page">
        <div className="product-page-photo">
          <ProductImage product={product} alt={product.productName} eager>
            {product.imageName && (
              <button
                type="button"
                className="product-page-zoom"
                onClick={() => zoomRef.current.showModal()}
                aria-label="See the full photo"
              >
                <Icon name="zoom" />
              </button>
            )}
          </ProductImage>
        </div>

        <div className="product-page-info">
          <nav className="breadcrumbs" aria-label="Breadcrumbs">
            <Link to="/products">Shop</Link>
            {category && (
              <>
                <span aria-hidden="true">/</span>
                <Link to={`/products?category=${encodeURIComponent(categoryKey(category))}`}>{category}</Link>
              </>
            )}
          </nav>
          <h1>{product.productName}</h1>
          {product.brand && <p className="product-page-brand">{product.brand}</p>}
          <Rating product={product} />
          <Price product={product} className="product-page-price" />
          <p className={`stock is-${level}`}>{label}</p>

          {buyable && canAdd > 0 && (
            <div className="product-page-quantity">
              <span id="quantity-label">Quantity</span>
              <QuantityStepper value={quantity} max={canAdd} onChange={setQuantity} label="Quantity" />
            </div>
          )}
          <div className="product-page-actions" ref={actionsRef}>
            {addButton}
            <WishlistButton product={product} />
            {buyable && (
              <button type="button" className="btn btn-accent" onClick={buyNow}>
                Buy now
              </button>
            )}
          </div>

          {product.description && <p className="product-page-description">{product.description}</p>}

          <dl className="product-facts">
            {[
              ['Brand', product.brand],
              ['Category', category],
              ['Released', formatDate(product.releaseDate)],
              ['Product number', product.id],
            ]
              .filter(([, value]) => value)
              .map(([term, value]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
          <button
            type="button"
            className="text-link"
            onClick={() => openChat(`Tell me more about ${product.productName}`)}
          >
            Ask about this product
          </button>
        </div>
      </article>

      <Reviews product={product} />

      {related.length > 0 && (
        <section className="container section product-related" aria-labelledby="related">
          <div className="section-head">
            <h2 id="related" className="section-title">
              You may also like
            </h2>
          </div>
          <ProductGrid products={related} />
        </section>
      )}

      {/* On phones this takes over while the main button is off screen */}
      <div className={`buy-bar ${actionsVisible ? 'is-hidden' : ''}`} inert={actionsVisible}>
        <div>
          <strong>{product.productName}</strong>
          <Price product={product} />
        </div>
        {addButton}
      </div>

      {product.imageName && (
        <dialog
          ref={zoomRef}
          className="zoom"
          aria-label={`${product.productName}, full photo`}
          onClick={() => zoomRef.current.close()}
        >
          <img src={getProductImageUrl(product.id)} alt={product.productName} loading="lazy" />
          <button type="button" className="icon-btn" aria-label="Close">
            <Icon name="close" />
          </button>
        </dialog>
      )}
      <ProductSchema product={product} />
    </>
  );
}

function useIsVisible(ref) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return visible;
}

/** Tells search engines the price and whether the product is in stock. */
function ProductSchema({ product }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.productName,
    description: product.description || undefined,
    category: product.category || undefined,
    brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
    image: product.imageName ? new URL(getProductImageUrl(product.id), window.location.origin).href : undefined,
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: 'INR',
      availability: `https://schema.org/${isBuyable(product) ? 'InStock' : 'OutOfStock'}`,
    },
  };
  // Escaped so that a product name cannot close the script tag
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

function ProductSkeleton() {
  return (
    <div className="container product-page product-page--loading" role="status" aria-label="Loading product">
      <div className="product-page-photo product-skeleton">
        <div />
      </div>
      <div className="product-page-info product-skeleton">
        <span />
        <span />
      </div>
    </div>
  );
}
