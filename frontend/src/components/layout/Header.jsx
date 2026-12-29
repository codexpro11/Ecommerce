import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import * as M from 'motion/react-m';
import { BRAND } from '../../config/brand';
import { useCart, useCatalogue } from '../../context/contexts';
import Drawer from '../ui/Drawer';
import Icon from '../ui/Icon';
import Logo from '../ui/Logo';
import './Header.css';

const HIDE_AFTER = 400;

/** True while the shopper scrolls down past the top of the page. */
function useHiddenOnScroll() {
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY.current) < 8) return;
      setHidden(y > HIDE_AFTER && y > lastY.current);
      lastY.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return hidden;
}

export default function Header({ onSearch }) {
  const { cart, open } = useCart();
  const { categories } = useCatalogue();
  const [menuOpen, setMenuOpen] = useState(false);
  const hidden = useHiddenOnScroll();
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className={`header ${hidden ? 'is-hidden' : ''}`}>
      <div className="container header-inner">
        <button type="button" className="icon-btn header-menu" onClick={() => setMenuOpen(true)} aria-label="Menu">
          <Icon name="menu" />
        </button>
        <Link to="/" className="header-logo" aria-label={`${BRAND.name}, home`}>
          <Logo />
        </Link>
        <nav className="header-nav" aria-label="Main">
          <NavLink to="/products" end>
            Shop all
          </NavLink>
          {categories.slice(0, 4).map((category) => (
            <Link key={category.key} to={`/products?category=${encodeURIComponent(category.key)}`}>
              {category.name}
            </Link>
          ))}
        </nav>
        <div className="header-tools">
          <button type="button" className="icon-btn" onClick={onSearch} aria-label="Search">
            <Icon name="search" />
          </button>
          <Link to="/account" className="icon-btn header-desktop" aria-label="Account">
            <Icon name="user" />
          </Link>
          <Link to="/wishlist" className="icon-btn header-desktop" aria-label="Wishlist">
            <Icon name="heart" />
          </Link>
          <button type="button" className="icon-btn header-bag" onClick={open} aria-label={`Bag, ${count} in it`}>
            <Icon name="bag" />
            {count > 0 && (
              <M.span
                key={count}
                className="header-count"
                initial={{ scale: 0.4 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 18 }}
              >
                {count}
              </M.span>
            )}
          </button>
        </div>
      </div>

      <Drawer isOpen={menuOpen} onClose={closeMenu} title="Menu" side="left">
        <nav className="mobile-nav" aria-label="Menu" onClick={(e) => e.target.closest('a') && closeMenu()}>
          <Link to="/products">Shop all</Link>
          {categories.map((category) => (
            <Link key={category.key} to={`/products?category=${encodeURIComponent(category.key)}`}>
              {category.name}
              <span>{category.count}</span>
            </Link>
          ))}
          <div className="mobile-nav-more">
            <Link to="/account">Account</Link>
            <Link to="/orders">Your orders</Link>
            <Link to="/track-order">Track an order</Link>
            <Link to="/wishlist">Wishlist</Link>
          </div>
        </nav>
      </Drawer>
    </header>
  );
}
