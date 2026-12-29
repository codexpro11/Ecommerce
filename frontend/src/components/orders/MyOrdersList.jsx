import { Link } from 'react-router-dom';
import { useOrders } from '../../hooks/useOrders';
import { formatDate, formatPrice } from '../../lib/format';
import { orderTotal } from '../../lib/orders';
import OrderStatus from './OrderStatus';
import './MyOrdersList.css';

/** Takes [{ orderId, email }] from useMyOrders(). */
export default function MyOrdersList({ references }) {
  const { loading, orders } = useOrders(references);
  if (loading) {
    return (
      <p className="muted" role="status">
        Loading your orders…
      </p>
    );
  }
  return (
    <ul className="my-orders">
      {orders.map(({ orderId, email, order }) => (
        <li key={orderId}>
          <Link to={`/orders/${orderId}`} state={{ email }}>
            <span className="my-orders-main">
              <strong>{order ? order.items.map((item) => item.productName).join(', ') : orderId}</strong>
              <span className="muted">
                {order ? `${orderId}, ${formatDate(order.orderDate)}` : 'Details did not load. Open it to try again.'}
              </span>
            </span>
            {order && <OrderStatus status={order.status} />}
            {order && <span className="my-orders-total">{formatPrice(orderTotal(order))}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
