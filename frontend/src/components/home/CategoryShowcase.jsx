import { Link } from 'react-router-dom';
import { plural } from '../../lib/format';
import ProductImage from '../product/ProductImage';
import Reveal from '../ui/Reveal';
import './CategoryShowcase.css';

const MAX_TILES = 5;

export default function CategoryShowcase({ categories }) {
  const shown = categories.slice(0, MAX_TILES);
  return (
    <section className="container section" aria-labelledby="categories">
      <h2 id="categories" className="visually-hidden">
        Shop by category
      </h2>
      <ul className={`categories categories--${shown.length}`}>
        {shown.map((category, i) => (
          <Reveal as="li" key={category.key} index={i}>
            <Link to={`/products?category=${encodeURIComponent(category.key)}`} className="category-tile">
              <ProductImage product={category.cover ?? { id: null, productName: '', category: category.key }} />
              <span className="category-name">
                {category.name}
                <span>{plural(category.count, 'piece')}</span>
              </span>
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
