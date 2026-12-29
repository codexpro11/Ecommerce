import { Link } from 'react-router-dom';
import MyOrdersList from '../components/orders/MyOrdersList';
import StateMessage from '../components/ui/StateMessage';
import { useMyOrders } from '../hooks/useMyOrders';
import { usePageMeta } from '../hooks/usePageMeta';
import './Orders.css';

export default function Orders() {
  usePageMeta({ title: 'Your orders', index: false });
  const { myOrders } = useMyOrders();
  return (
    <div className="container page orders-page">
      <h1 className="page-title">Your orders</h1>
      {myOrders.length > 0 ? (
        <>
          <MyOrdersList references={myOrders} />
          <p className="muted">
            These are the orders placed from this device.{' '}
            <Link to="/track-order">Find one placed somewhere else</Link>.
          </p>
        </>
      ) : (
        <StateMessage
          title="No orders from this device"
          action={
            <Link to="/track-order" className="btn btn-primary">
              Find an order
            </Link>
          }
        >
          Orders you place here show up on this page. For one placed on another device, use its number and your email.
        </StateMessage>
      )}
    </div>
  );
}
