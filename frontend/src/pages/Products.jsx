import { startTransition, useEffect, useOptimistic, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { searchProducts } from '../api/client';
import ProductGrid, { ProductGridSkeleton } from '../components/product/ProductGrid';
import Drawer from '../components/ui/Drawer';
import Icon from '../components/ui/Icon';
import StateMessage from '../components/ui/StateMessage';
import { useCatalogue } from '../context/contexts';
import { usePageMeta } from '../hooks/usePageMeta';
import { formatPrice, plural } from '../lib/format';
import { categoryKey, isBuyable, matchesText, SORTS } from '../lib/products';
import './Products.css';

const PAGE_SIZE = 24;
const LEAD_MIN = 5;

/** Products matching `query`: the server's search by meaning, plus plain text matches. */
function useSearch(query, products) {
  const [found, setFound] = useState({ query: null, ids: [] });
  useEffect(() => {
    if (!query) return undefined;
    let current = true;
    searchProducts(query)
      .then((results) => results.map((product) => product.id))
      .catch(() => []) // Text matches still work without the server's search
      .then((ids) => current && setFound({ query, ids }));
    return () => {
      current = false;
    };
  }, [query]);

  if (!query) return { searching: false, results: products };
  const byText = products.filter((product) => matchesText(product, query));
  const byId = new Map(products.map((product) => [product.id, product]));
  const fromServer = found.query === query ? found.ids.map((id) => byId.get(id)).filter(Boolean) : [];
  return { searching: found.query !== query, results: [...new Set([...byText, ...fromServer])] };
}

export default function Products() {
  const { status, products, categories, retry } = useCatalogue();
  const [address, setAddress] = useSearchParams();
  // The router updates the address a moment later, so controls follow the choice itself
  const [params, showParams] = useOptimistic(address);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const query = (params.get('q') ?? '').trim();
  const category = params.get('category') ?? '';
  const brand = params.get('brand') ?? '';
  const maxPrice = Number(params.get('max')) || null;
  const inStockOnly = params.get('stock') === '1';
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'featured';

  const { searching, results } = useSearch(query, products);
  const inCategory = results.filter((p) => !category || categoryKey(p.category) === category);
  let shown = inCategory.filter(
    (p) => (!brand || p.brand === brand) && (!maxPrice || p.price <= maxPrice) && (!inStockOnly || isBuyable(p))
  );
  if (SORTS[sort].compare) shown = [...shown].sort(SORTS[sort].compare);

  const brands = [...new Set(inCategory.map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const activeFilters = [brand, maxPrice, inStockOnly].filter(Boolean).length;
  const categoryName = categories.find((c) => c.key === category)?.name;
  const title = query ? `“${query}”` : categoryName ?? (sort === 'newest' ? 'New in' : 'Everything');

  usePageMeta({
    title: query ? `Search: ${query}` : categoryName ?? 'Shop everything',
    description: `${plural(shown.length, 'product')} to browse${categoryName ? ` in ${categoryName}` : ''}.`,
    index: !query,
  });

  /** Changes the address, so a filtered view can be shared and Back undoes it. */
  const applyParams = (next, { replace = false } = {}) =>
    startTransition(() => {
      showParams(next);
      setAddress(next, { replace, state: { keepScroll: true } });
    });

  const setParam = (name, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name === 'category') next.delete('brand');
    applyParams(next, { replace: name === 'max' }); // Dragging the price makes many small changes
  };

  const clearFilters = () => {
    const next = new URLSearchParams(params);
    ['brand', 'max', 'stock'].forEach((name) => next.delete(name));
    applyParams(next);
  };

  const loading = status === 'loading' || (searching && shown.length === 0);

  return (
    <div className="container page">
      <header className="listing-head">
        {query && <p>Results for</p>}
        <h1 className="page-title">{title}</h1>
      </header>

      {status === 'error' ? (
        <StateMessage
          isError
          title="The shelves did not load"
          action={
            <button type="button" className="btn btn-primary" onClick={retry}>
              Try again
            </button>
          }
        >
          We could not reach the shop just now. Check your connection and try again.
        </StateMessage>
      ) : (
        <>
          <div className="listing-bar">
            <div className="listing-tabs" role="group" aria-label="Category">
              <button type="button" aria-pressed={!category} onClick={() => setParam('category', '')}>
                All
              </button>
              {categories.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  aria-pressed={c.key === category}
                  onClick={() => setParam('category', c.key)}
                >
                  {c.name}
                </button>
              ))}
            </div>
            <div className="listing-tools">
              <button type="button" onClick={() => setFiltersOpen(true)}>
                <Icon name="filter" size={20} />
                Filter{activeFilters > 0 && ` (${activeFilters})`}
              </button>
              <label>
                <span className="visually-hidden">Sort by</span>
                <select value={sort} onChange={(e) => setParam('sort', e.target.value === 'featured' ? '' : e.target.value)}>
                  {Object.entries(SORTS).map(([key, { label }]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <p className="listing-count" role="status">
            {!loading && plural(shown.length, 'product')}
          </p>

          {loading && <ProductGridSkeleton />}
          {!loading && shown.length > 0 && (
            // A new key starts again from the first page when the view changes
            <PagedGrid key={params.toString()} products={shown} lead={!query && sort === 'featured' && activeFilters === 0} />
          )}
          {!loading && shown.length === 0 && (
            <StateMessage
              title={query ? 'Nothing by that name' : 'Nothing here right now'}
              action={
                activeFilters > 0 ? (
                  <button type="button" className="btn btn-primary" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : (
                  <Link to="/products" className="btn btn-primary">
                    Shop everything
                  </Link>
                )
              }
            >
              {activeFilters > 0
                ? 'No product fits every filter you picked.'
                : query
                  ? 'Try a shorter word, or a category instead.'
                  : 'New products show up here as they are added.'}
            </StateMessage>
          )}
        </>
      )}

      <Drawer
        isOpen={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filter"
        footer={
          <div className="filter-foot">
            <button type="button" className="btn" onClick={clearFilters} disabled={activeFilters === 0}>
              Clear
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setFiltersOpen(false)}>
              Show {plural(shown.length, 'product')}
            </button>
          </div>
        }
      >
        <div className="filters">
          <label className="filter-check">
            <input type="checkbox" checked={inStockOnly} onChange={(e) => setParam('stock', e.target.checked ? '1' : '')} />
            In stock only
          </label>
          <PriceFilter products={inCategory} value={maxPrice} onChange={(value) => setParam('max', value)} />
          {brands.length > 0 && (
            <fieldset>
              <legend>Brand</legend>
              {['', ...brands].map((name) => (
                <label key={name} className="filter-check">
                  <input type="radio" name="brand" checked={brand === name} onChange={() => setParam('brand', name)} />
                  {name || 'Any brand'}
                </label>
              ))}
            </fieldset>
          )}
        </div>
      </Drawer>
    </div>
  );
}

function PagedGrid({ products, lead }) {
  const [visible, setVisible] = useState(PAGE_SIZE);
  return (
    <>
      <ProductGrid products={products.slice(0, visible)} lead={lead && products.length >= LEAD_MIN} headingLevel="h2" />
      {products.length > visible && (
        <div className="listing-more">
          <p className="muted">
            {visible} of {products.length}
          </p>
          <button type="button" className="btn btn-outline" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
            Show more
          </button>
        </div>
      )}
    </>
  );
}

function PriceFilter({ products, value, onChange }) {
  const highest = Math.max(0, ...products.map((p) => p.price));
  const step = Math.max(1, 10 ** (String(highest).length - 2));
  const top = Math.ceil(highest / step) * step;
  const current = Math.min(value ?? top, top);
  if (highest === 0) return null;
  return (
    <div className="field">
      <label htmlFor="max-price">Up to {formatPrice(current)}</label>
      <input
        id="max-price"
        type="range"
        min={step}
        max={top}
        step={step}
        value={current}
        onChange={(e) => onChange(Number(e.target.value) >= top ? '' : e.target.value)}
      />
    </div>
  );
}
