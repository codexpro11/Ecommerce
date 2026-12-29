import { Suspense, useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import * as M from 'motion/react-m';
import AnnouncementBar from './AnnouncementBar';
import CartDrawer from './CartDrawer';
import Chatbot from './Chatbot';
import Footer from './Footer';
import Header from './Header';
import SearchOverlay from './SearchOverlay';

export default function Layout({ children }) {
  const { pathname, key, state } = useLocation();
  const navigationType = useNavigationType();
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  // Back and forward return to where the shopper was, and filters stay in place.
  // Any other link starts at the top.
  useEffect(() => {
    if (navigationType !== 'POP' && !state?.keepScroll) window.scrollTo(0, 0);
  }, [key, navigationType, state]);

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <AnnouncementBar />
      <Header onSearch={() => setSearchOpen(true)} />
      <M.main
        key={pathname}
        id="main"
        tabIndex={-1}
        style={{ minHeight: '70vh', outline: 'none' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      >
        <Suspense fallback={null}>{children}</Suspense>
      </M.main>
      <Footer />
      <SearchOverlay isOpen={searchOpen} onClose={closeSearch} />
      <CartDrawer />
      <Chatbot />
    </>
  );
}
