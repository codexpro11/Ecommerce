import { useCallback, useEffect, useMemo, useState } from 'react';
import { getBestSellers, getProducts } from '../api/client';
import { categoriesOf } from '../lib/products';
import { CatalogueContext } from './contexts';

const NO_SALES = { allTime: [], recent: [] };

/** Loads the catalogue once and shares it, so moving between pages needs no new request. */
export function CatalogueProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', products: [], sales: NO_SALES });

  const load = useCallback(
    () =>
      // Best sellers are an extra. The shop still works without them.
      Promise.all([getProducts(), getBestSellers().catch(() => NO_SALES)])
        .then(([products, sales]) => setState({ status: 'ready', products, sales }))
        .catch(() => setState((previous) => ({ ...previous, status: 'error' }))),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  const value = useMemo(() => {
    const byId = new Map(state.products.map((product) => [product.id, product]));
    const ranked = (sales) => sales.map((sale) => byId.get(sale.productId)).filter(Boolean);
    return {
      status: state.status,
      products: state.products,
      byId,
      categories: categoriesOf(state.products),
      bestSellers: ranked(state.sales.allTime),
      trending: ranked(state.sales.recent),
      reload: load,
      retry: () => {
        setState((previous) => ({ ...previous, status: 'loading' }));
        load();
      },
    };
  }, [state, load]);

  return <CatalogueContext.Provider value={value}>{children}</CatalogueContext.Provider>;
}
