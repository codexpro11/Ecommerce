import { Link } from 'react-router-dom';
import { BRAND } from '../../config/brand';
import { useCatalogue } from '../../context/contexts';
import { isBuyable, newestFirst } from '../../lib/products';
import './AnnouncementBar.css';

export default function AnnouncementBar() {
  const { products } = useCatalogue();
  const newest = newestFirst(products).find(isBuyable);
  return (
    <aside className="announcement" aria-label="Announcement">
      <div className="container announcement-inner">
        {newest ? (
          <Link to={`/product/${newest.id}`}>
            Just in: <strong>{newest.productName}</strong>
          </Link>
        ) : (
          <span>{BRAND.tagline}</span>
        )}
        <Link to="/track-order" className="announcement-track">
          Track an order
        </Link>
      </div>
    </aside>
  );
}
