import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAllOrders } from '../api/client';
import OrderItems from '../components/orders/OrderItems';
import OrderStatus from '../components/orders/OrderStatus';
import StateMessage from '../components/ui/StateMessage';
import { usePageMeta } from '../hooks/usePageMeta';
import { formatDate, formatPrice } from '../lib/format';
import { orderTotal } from '../lib/orders';
import './Manage.css';
import './ManageOrders.css';

/** Every customer's orders, for whoever runs the shop. Shoppers have /orders. */
export default function ManageOrders() {
  usePageMeta({ title: 'All orders', index: false });
  const [{ status, orders }, setState] = useState({ status: 'loading', orders: [] });

  const load = useCallback(
    () =>
      getAllOrders()
        .then((orders) => setState({ status: 'ready', orders: [...orders].reverse() }))
        .catch(() => setState({ status: 'error', orders: [] })),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="container page manage-page">
      <header className="manage-head">
        <h1 className="page-title">All orders</h1>
        <Link to="/manage" className="btn btn-outline">
          Products
        </Link>
      </header>
      {status === 'loading' && <p role="status">Loading orders…</p>}
      {status === 'error' && (
        <StateMessage
          isError
          title="Orders did not load"
          action={
            <button type="button" className="btn btn-primary" onClick={load}>
              Try again
            </button>
          }
        />
      )}
      {status === 'ready' && orders.length === 0 && (
        <StateMessage title="No orders yet">Orders show up here as customers place them.</StateMessage>
      )}
      <div className="all-orders">
        {orders.map((order) => (
          <details key={order.orderId}>
            <summary>
              <strong>{order.orderId}</strong>
              <span>{order.customerName}</span>
              <OrderStatus status={order.status} />
              <span className="muted">{formatDate(order.orderDate)}</span>
              <span className="all-orders-total">{formatPrice(orderTotal(order))}</span>
            </summary>
            <div>
              <p>
                <a href={`mailto:${order.email}`}>{order.email}</a>
              </p>
              <OrderItems order={order} />
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
