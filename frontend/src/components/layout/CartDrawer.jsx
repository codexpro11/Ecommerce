import { Link } from 'react-router-dom';
import { useCart } from '../../context/contexts';
import { useCartLines } from '../../hooks/useCartLines';
import { formatPrice } from '../../lib/format';
import CartLine from '../CartLine';
import Drawer from '../ui/Drawer';
import StateMessage from '../ui/StateMessage';
import './CartDrawer.css';

export default function CartDrawer() {
  const { isOpen, close, lastAdded } = useCart();
  const { lines, total, count, ready } = useCartLines();

  return (
    <>
      <p className="visually-hidden" role="status">
        {lastAdded && <span key={lastAdded.at}>{lastAdded.name} added to your bag.</span>}
      </p>
      <Drawer
        isOpen={isOpen}
        onClose={close}
        title={count ? `Your bag (${count})` : 'Your bag'}
        className="cart-drawer"
        footer={
          count > 0 && (
            <>
              <p className="cart-drawer-total">
                Total <span>{formatPrice(total)}</span>
              </p>
              <Link
                to={ready ? '/checkout' : '/cart'}
                className="btn btn-primary btn-block"
                onClick={close}
              >
                {ready ? 'Check out' : 'Review your bag'}
              </Link>
              <Link to="/cart" className="btn btn-block" onClick={close}>
                View bag
              </Link>
            </>
          )
        }
      >
        {count > 0 ? (
          <ul>
            {lines.map((line) => (
              <CartLine key={line.productId} line={line} onNavigate={close} />
            ))}
          </ul>
        ) : (
          <StateMessage
            title="Nothing in here yet"
            action={
              <Link to="/products" className="btn btn-primary" onClick={close}>
                Shop everything
              </Link>
            }
          />
        )}
      </Drawer>
    </>
  );
}
