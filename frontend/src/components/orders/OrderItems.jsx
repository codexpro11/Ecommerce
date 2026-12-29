import { formatPrice } from '../../lib/format';
import { orderTotal } from '../../lib/orders';
import './OrderItems.css';

export default function OrderItems({ order }) {
  return (
    <table className="order-items">
      <thead>
        <tr>
          <th scope="col">Product</th>
          <th scope="col">Quantity</th>
          <th scope="col">Total</th>
        </tr>
      </thead>
      <tbody>
        {order.items?.map((item, i) => (
          <tr key={i}>
            <td>{item.productName}</td>
            <td>{item.quantity}</td>
            <td>{formatPrice(item.totalPrice)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" colSpan="2">
            Order total
          </th>
          <td>{formatPrice(orderTotal(order))}</td>
        </tr>
      </tfoot>
    </table>
  );
}
