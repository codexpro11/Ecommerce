import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { lookUpOrder } from '../api/client';
import OrderItems from '../components/orders/OrderItems';
import OrderLookupForm from '../components/orders/OrderLookupForm';
import OrderStatus from '../components/orders/OrderStatus';
import { useMyOrders } from '../hooks/useMyOrders';
import { usePageMeta } from '../hooks/usePageMeta';
import { formatDate } from '../lib/format';
import { ORDER_STEPS, RESULT_MESSAGES, statusOf } from '../lib/orders';
import './OrderDetail.css';
import './TrackOrder.css';

export default function OrderDetail() {
  const { orderId } = useParams();
  const { state } = useLocation();
  const { myOrders } = useMyOrders();
  usePageMeta({ title: `Order ${orderId}`, index: false });

  const email = state?.email ?? myOrders.find((order) => order.orderId === orderId)?.email;
  if (!email) {
    return (
      <div className="container page track-page">
        <div>
          <h1 className="page-title">Is this your order?</h1>
          <p>Enter the email used at checkout to see order {orderId}.</p>
        </div>
        <OrderLookupForm orderId={orderId} />
      </div>
    );
  }
  return <LoadedOrder key={orderId} orderId={orderId} email={email} result={state?.result} />;
}

/** `result` is set when the shopper has just paid. */
function LoadedOrder({ orderId, email, result }) {
  const [{ status, order }, setState] = useState({ status: 'loading', order: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    lookUpOrder(orderId, email)
      .then((order) => current && setState({ status: order ? 'ready' : 'missing', order }))
      .catch(() => current && setState({ status: 'error', order: null }));
    return () => {
      current = false;
    };
  }, [orderId, email, attempt]);

  const outcome = result && (RESULT_MESSAGES[order?.status] ?? RESULT_MESSAGES[result] ?? RESULT_MESSAGES.awaiting_payment);

  return (
    <div className="container page order-page">
      <header className={outcome ? 'order-outcome' : undefined} role={outcome ? 'status' : undefined}>
        <h1 className="page-title">{outcome ? outcome.title : 'Your order'}</h1>
        {outcome && <p>{outcome.text}</p>}
        <p>
          Order number <strong className="order-number">{orderId}</strong>
        </p>
      </header>

      {status === 'loading' && <p role="status">Loading the order…</p>}
      {status === 'missing' && <p>We could not find this order. Check the number and email and try again.</p>}
      {status === 'error' && (
        <div role="alert">
          <p>The order details did not load. Your order is not affected.</p>
          <button type="button" className="text-link" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}
      {order && (
        <>
          <OrderProgress status={order.status} />
          <div className="order-columns">
            <OrderItems order={order} />
            <dl className="order-facts">
              <div>
                <dt>Status</dt>
                <dd>
                  <OrderStatus status={order.status} />
                </dd>
              </div>
              <div>
                <dt>Placed on</dt>
                <dd>{formatDate(order.orderDate)}</dd>
              </div>
              <div>
                <dt>Name</dt>
                <dd>{order.customerName}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{order.email}</dd>
              </div>
            </dl>
          </div>
        </>
      )}
      <Link to="/products" className="btn btn-outline">
        Keep shopping
      </Link>
    </div>
  );
}

function OrderProgress({ status }) {
  const { step, label } = statusOf(status);
  if (step === null) return null;
  return (
    <ol className="order-progress" aria-label={`Progress: ${label}`}>
      {ORDER_STEPS.map((name, i) => (
        <li key={name} className={i <= step ? 'is-done' : ''} aria-current={i === step ? 'step' : undefined}>
          {name}
        </li>
      ))}
    </ol>
  );
}
