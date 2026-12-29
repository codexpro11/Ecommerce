import { useCallback, useEffect, useMemo, useState } from 'react';
import { getWishlist, toggleWishlist } from '../api/client';
import { WishlistContext } from './contexts';

export function WishlistProvider({ children }) {
  const [status, setStatus] = useState('loading');
  const [items, setItems] = useState([]);

  const load = useCallback(
    () =>
      getWishlist()
        .then((loaded) => {
          setItems(loaded);
          setStatus('ready');
        })
        .catch(() => setStatus('error')),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  /** Shows the change at once, then follows whatever the server saved. */
  const toggle = useCallback(
    ({ id, productName }) => {
      setItems((current) =>
        current.some((item) => item.productId === id)
          ? current.filter((item) => item.productId !== id)
          : [...current, { productId: id, productName }]
      );
      return toggleWishlist({ productId: id, productName })
        .catch(() => {})
        .then(load);
    },
    [load]
  );

  const value = useMemo(() => {
    const ids = new Set(items.map((item) => item.productId));
    return { status, items, has: (id) => ids.has(id), toggle };
  }, [status, items, toggle]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}
