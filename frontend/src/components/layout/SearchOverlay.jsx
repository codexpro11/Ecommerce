import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCatalogue } from '../../context/contexts';
import { formatPrice } from '../../lib/format';
import { matchesText } from '../../lib/products';
import ProductImage from '../product/ProductImage';
import Drawer from '../ui/Drawer';
import Icon from '../ui/Icon';
import './SearchOverlay.css';

const MAX_SUGGESTIONS = 4;

export default function SearchOverlay({ isOpen, onClose }) {
  const { products, categories } = useCatalogue();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const query = text.trim();
  const suggestions = query ? products.filter((p) => matchesText(p, query)).slice(0, MAX_SUGGESTIONS) : [];

  const submit = (e) => {
    e.preventDefault();
    if (!query) return;
    onClose();
    navigate(`/products?q=${encodeURIComponent(query)}`);
  };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} title="Search" side="top" className="search">
      <div className="container">
        <form role="search" className="search-form" onSubmit={submit}>
          <label htmlFor="site-search" className="visually-hidden">
            Search the shop
          </label>
          <input
            id="site-search"
            type="search"
            data-autofocus
            autoComplete="off"
            enterKeyHint="search"
            placeholder="What are you after?"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" aria-label="Search">
            <Icon name="arrow" />
          </button>
        </form>
        <div onClick={(e) => e.target.closest('a') && onClose()}>
          {suggestions.length > 0 && (
            <ul className="search-suggestions" aria-label="Suggestions">
              {suggestions.map((product) => (
                <li key={product.id}>
                  <Link to={`/product/${product.id}`}>
                    <ProductImage product={product} />
                    <span>
                      {product.productName}
                      <span className="muted">{formatPrice(product.price)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {query && suggestions.length === 0 && (
            <p className="muted">No exact match. Press Enter to search by meaning, too.</p>
          )}
          {!query && categories.length > 0 && (
            <ul className="search-categories" aria-label="Categories">
              {categories.map((category) => (
                <li key={category.key}>
                  <Link to={`/products?category=${encodeURIComponent(category.key)}`}>{category.name}</Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Drawer>
  );
}
