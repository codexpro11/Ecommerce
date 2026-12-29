import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { payForOrder } from '../api/payments';
import ProductImage from '../components/product/ProductImage';
import StateMessage from '../components/ui/StateMessage';
import { useCart, useCatalogue } from '../context/contexts';
import { useCartLines } from '../hooks/useCartLines';
import { rememberOrder } from '../hooks/useMyOrders';
import { usePageMeta } from '../hooks/usePageMeta';
import { useProfile } from '../hooks/useProfile';
import { formatPrice } from '../lib/format';
import './Cart.css';
import './Checkout.css';

export default function Checkout() {
  usePageMeta({ title: 'Checkout', index: false });
  const { dispatch } = useCart();
  const { reload } = useCatalogue();
  const { lines, total, ready } = useCartLines();
  const { profile, save } = useProfile();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState(null);
  const [paid, setPaid] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!ready || submitting) return;
    setSubmitting(true);
    setNotice(null);
    const customer = { name: name.trim(), email: email.trim() };
    try {
      const order = await payForOrder({
        customerName: customer.name,
        email: customer.email,
        items: lines.map(({ productId, quantity }) => ({ productId, quantity })),
      });
      rememberOrder(order.orderId, customer.email);
      if (remember) save(customer);
      setPaid({ ...order, email: customer.email });
      dispatch({ type: 'CLEAR' });
      reload(); // The order changed the stock
    } catch (error) {
      setNotice({ message: error.message, isError: !error.dismissed });
    } finally {
      setSubmitting(false);
    }
  };

  if (paid) {
    return <Navigate to={`/orders/${paid.orderId}`} state={{ email: paid.email, result: paid.status }} replace />;
  }

  if (lines.length === 0) {
    return (
      <div className="container page">
        <StateMessage
          as="h1"
          title="Nothing to check out yet"
          action={
            <Link to="/products" className="btn btn-primary">
              Shop everything
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container page">
      <h1 className="page-title">Checkout</h1>
      <div className="cart-layout">
        <form id="checkout" className="checkout-form" onSubmit={handleSubmit}>
          <section aria-labelledby="checkout-details">
            <h2 id="checkout-details">Your details</h2>
            <div className="field">
              <label htmlFor="name">Name</label>
              <input
                id="name"
                className="input"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                className="input"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-describedby="email-hint"
              />
              <p id="email-hint" className="field-hint">
                You will need this email to track the order.
              </p>
            </div>
            <label className="checkout-remember">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Remember me on this device
            </label>
          </section>

          <section aria-labelledby="checkout-payment">
            <h2 id="checkout-payment">Payment</h2>
            <p>
              Pay by UPI, card, or netbanking in Razorpay’s secure window. It opens when you press the button, and we
              never see your card number.
            </p>
            {notice && (
              <p className={notice.isError ? 'form-error' : 'checkout-notice'} role="alert">
                {notice.message}
              </p>
            )}
            <button type="submit" className="btn btn-primary btn-block checkout-pay" disabled={submitting || !ready}>
              {submitting ? 'Waiting for payment…' : `Pay ${formatPrice(total)}`}
            </button>
            {!ready && (
              <p className="field-hint">
                Something in your bag has changed. <Link to="/cart">Review your bag</Link> to continue.
              </p>
            )}
          </section>
        </form>

        <aside className="summary checkout-summary" aria-label="Order summary">
          <ul>
            {lines.map((line) => (
              <li key={line.productId}>
                <ProductImage product={line.product ?? { id: line.productId, productName: line.productName }} />
                <span>
                  {line.productName}
                  <span className="muted">Quantity {line.quantity}</span>
                </span>
                <span>{formatPrice(line.price * line.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="summary-total">
            Total <span>{formatPrice(total)}</span>
          </p>
          <Link to="/cart" className="text-link">
            Edit bag
          </Link>
        </aside>
      </div>
    </div>
  );
}
