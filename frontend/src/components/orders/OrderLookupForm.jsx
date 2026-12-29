import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { lookUpOrder } from '../../api/client';
import './OrderLookupForm.css';

/** Finds an order by its number and email, then opens it. */
export default function OrderLookupForm({ orderId: givenOrderId = '' }) {
  const navigate = useNavigate();
  const [orderId, setOrderId] = useState(givenOrderId);
  const [email, setEmail] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setSearching(true);
    setError(null);
    try {
      const order = await lookUpOrder(orderId.trim(), email.trim());
      if (order) {
        navigate(`/orders/${order.orderId}`, { state: { email: email.trim() } });
        return;
      }
      setError('No order matches that number and email. Check both and try again.');
    } catch (e) {
      setError(e.message);
    }
    setSearching(false);
  };

  return (
    <form className="order-lookup" onSubmit={submit}>
      <div className="field">
        <label htmlFor="lookup-order">Order number</label>
        <input
          id="lookup-order"
          className="input"
          required
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="ORD-1A2B3C4D"
          value={orderId}
          onChange={(e) => setOrderId(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="lookup-email">Email used at checkout</label>
        <input
          id="lookup-email"
          className="input"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={searching}>
        {searching ? 'Looking…' : 'Find order'}
      </button>
    </form>
  );
}
