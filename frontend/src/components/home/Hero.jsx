import { Link } from 'react-router-dom';
import * as M from 'motion/react-m';
import wide2400 from '../../assets/hero-wide-2400.webp';
import wide1400 from '../../assets/hero-wide-1400.webp';
import tall1200 from '../../assets/hero-tall-1200.webp';
import tall720 from '../../assets/hero-tall-720.webp';
import { formatPrice } from '../../lib/format';
import ProductImage from '../product/ProductImage';
import './Hero.css';

const EASE = [0.22, 1, 0.36, 1];
const rise = (delay) => ({
  initial: { opacity: 0, y: 32 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.9, ease: EASE, delay },
});

export default function Hero({ product }) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <M.picture
        className="hero-picture"
        initial={{ scale: 1.06 }}
        animate={{ scale: 1 }}
        transition={{ duration: 1.8, ease: EASE }}
      >
        <source media="(max-aspect-ratio: 11/10)" srcSet={`${tall720} 720w, ${tall1200} 1200w`} sizes="100vw" type="image/webp" />
        <img src={wide1400} srcSet={`${wide1400} 1400w, ${wide2400} 2400w`} sizes="100vw" alt="" fetchPriority="high" />
      </M.picture>
      <div className="container hero-content">
        <M.h1 id="hero-title" {...rise(0.1)}>
          Good things,
          <br />
          well lit.
        </M.h1>
        <M.p className="hero-text" {...rise(0.22)}>
          Clear photos, straight prices, and a live count of what is left.
        </M.p>
        <M.div className="hero-actions" {...rise(0.32)}>
          <Link to="/products" className="btn btn-accent">
            Shop everything
          </Link>
          <Link to="/products?sort=newest" className="btn hero-secondary">
            See what is new
          </Link>
        </M.div>
      </div>
      {product && (
        <M.div className="hero-product" {...rise(0.55)}>
          <Link to={`/product/${product.id}`}>
            <ProductImage product={product} eager />
            <span>
              <span className="hero-product-label">Just in</span>
              <strong>{product.productName}</strong>
              {formatPrice(product.price)}
            </span>
          </Link>
        </M.div>
      )}
    </section>
  );
}
