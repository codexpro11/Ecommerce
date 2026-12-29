import { Link } from 'react-router-dom';
import { BRAND } from '../../config/brand';
import { useCatalogue, useChat } from '../../context/contexts';
import './Footer.css';

export default function Footer() {
  const { categories } = useCatalogue();
  const { open: openChat } = useChat();
  const social = Object.entries(BRAND.social).filter(([, url]) => url);

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-columns">
          <p className="footer-tagline">{BRAND.tagline}</p>
          <nav aria-labelledby="footer-shop">
            <h2 id="footer-shop">Shop</h2>
            <Link to="/products">Everything</Link>
            <Link to="/products?sort=newest">New in</Link>
            {categories.slice(0, 5).map((category) => (
              <Link key={category.key} to={`/products?category=${encodeURIComponent(category.key)}`}>
                {category.name}
              </Link>
            ))}
          </nav>
          <nav aria-labelledby="footer-help">
            <h2 id="footer-help">Your things</h2>
            <Link to="/account">Account</Link>
            <Link to="/orders">Orders</Link>
            <Link to="/track-order">Track an order</Link>
            <Link to="/wishlist">Wishlist</Link>
            <button type="button" onClick={() => openChat()}>
              Ask the assistant
            </button>
          </nav>
          {social.length > 0 && (
            <nav aria-labelledby="footer-social">
              <h2 id="footer-social">Follow</h2>
              {social.map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noreferrer">
                  {name}
                </a>
              ))}
            </nav>
          )}
        </div>
        <p className="footer-wordmark" aria-hidden="true">
          {BRAND.name}
        </p>
        <div className="footer-base">
          <p>
            © {new Date().getFullYear()} {BRAND.name}
          </p>
          <Link to="/manage">Manage the shop</Link>
        </div>
      </div>
    </footer>
  );
}
