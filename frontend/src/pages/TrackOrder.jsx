import OrderLookupForm from '../components/orders/OrderLookupForm';
import { usePageMeta } from '../hooks/usePageMeta';
import './TrackOrder.css';

export default function TrackOrder() {
  usePageMeta({ title: 'Track an order', description: 'See where an order is with its number and your email.' });
  return (
    <div className="container page track-page">
      <div>
        <h1 className="page-title">Track an order</h1>
        <p>You need the order number from the end of checkout and the email you used.</p>
      </div>
      <OrderLookupForm />
    </div>
  );
}
