import { heldQuantity } from '../api/payments';
import { useCart, useCatalogue } from '../context/contexts';
import { stockOf } from '../lib/products';

/**
 * The cart with today's price and stock on each line, since a cart can be days old.
 * `ready` is false when a line needs changing before checkout.
 */
export function useCartLines() {
  const { cart } = useCart();
  const { status, byId } = useCatalogue();

  const lines = cart.map((item) => {
    const product = byId.get(item.productId);
    if (status !== 'ready') return { ...item, product, max: item.quantity, problem: null };
    const max = product ? stockOf(product) + heldQuantity(item.productId) : 0;
    let problem = null;
    if (max === 0) problem = 'No longer available. Remove it to check out.';
    else if (item.quantity > max) problem = `Only ${max} left. Lower the quantity to check out.`;
    return { ...item, product, productName: product?.productName ?? item.productName, price: product?.price ?? item.price, max, problem };
  });

  return {
    lines,
    total: lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    ready: lines.length > 0 && lines.every((line) => !line.problem),
  };
}
