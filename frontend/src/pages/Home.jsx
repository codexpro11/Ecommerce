import { Link } from 'react-router-dom';
import CategoryShowcase from '../components/home/CategoryShowcase';
import Hero from '../components/home/Hero';
import Newsletter from '../components/home/Newsletter';
import Spotlight from '../components/home/Spotlight';
import Story from '../components/home/Story';
import Testimonials from '../components/home/Testimonials';
import ProductGrid, { ProductGridSkeleton } from '../components/product/ProductGrid';
import ProductRail from '../components/product/ProductRail';
import StateMessage from '../components/ui/StateMessage';
import { useCatalogue } from '../context/contexts';
import { usePageMeta } from '../hooks/usePageMeta';
import { isBuyable, newestFirst } from '../lib/products';

const GRID_SIZE = 5;
const RAIL_SIZE = 8;

export default function Home() {
  usePageMeta({});
  const { status, products, categories, bestSellers, trending, retry } = useCatalogue();

  if (status !== 'ready') {
    return (
      <>
        <Hero />
        <div className="container section">
          {status === 'loading' ? (
            <ProductGridSkeleton count={4} />
          ) : (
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
          )}
        </div>
      </>
    );
  }

  const newest = newestFirst(products);
  const inStock = newest.filter(isBuyable);
  const withPhoto = inStock.filter((p) => p.imageName);
  const heroProduct = withPhoto[0] ?? inStock[0];
  // The priciest piece that has a photo, unless the hero already shows it
  const spotlight = withPhoto.filter((p) => p !== heroProduct).sort((a, b) => b.price - a.price)[0];
  const popularNow = trending.filter(isBuyable).slice(0, GRID_SIZE);

  return (
    <>
      <Hero product={heroProduct} />

      {products.length === 0 && (
        <div className="container section">
          <StateMessage title="The shop opens soon">There is nothing on the shelves yet. Please come back later.</StateMessage>
        </div>
      )}

      {categories.length > 1 && <CategoryShowcase categories={categories} />}

      {bestSellers.length > 0 && (
        <section className="container section" aria-labelledby="best-sellers">
          <div className="section-head">
            <h2 id="best-sellers" className="section-title">
              Best sellers
            </h2>
          </div>
          <ProductRail products={bestSellers.slice(0, RAIL_SIZE)} ranked label="Best sellers" />
        </section>
      )}

      {spotlight && <Spotlight product={spotlight} />}

      {/* A handful of recent sales is too few to call a trend */}
      {popularNow.length === GRID_SIZE && (
        <section className="container section" aria-labelledby="trending">
          <div className="section-head">
            <h2 id="trending" className="section-title">
              Trending this month
            </h2>
          </div>
          <ProductGrid products={popularNow} lead />
        </section>
      )}

      {products.length > 0 && (
        <section className="container section" aria-labelledby="new-in">
          <div className="section-head">
            <h2 id="new-in" className="section-title">
              New in
            </h2>
            <Link to="/products?sort=newest" className="text-link">
              See all {products.length}
            </Link>
          </div>
          <ProductGrid products={newest.slice(0, 4)} />
        </section>
      )}

      <Story />
      <Testimonials products={products} />
      <Newsletter />
    </>
  );
}
