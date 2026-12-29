export const RESULT_MESSAGES = {
  paid: { title: 'Thank you. Your order is paid.', text: 'Keep the order number below. You can come back to this page any time to check on it.' },
  awaiting_payment: {
    title: 'Confirming your payment',
    text: 'Your payment went through and we are waiting for confirmation. Please do not pay again.',
  },
  refund_due: {
    title: 'These items sold out',
    text: 'Your payment arrived after the items sold out. You will get a refund.',
  },
};

const STATUSES = {
  placed: { label: 'Placed', tone: 'ok', step: 0 },
  awaiting_payment: { label: 'Awaiting payment', tone: 'wait', step: 0 },
  paid: { label: 'Paid', tone: 'ok', step: 1 },
  shipped: { label: 'Shipped', tone: 'ok', step: 2 },
  delivered: { label: 'Delivered', tone: 'ok', step: 3 },
  cancelled: { label: 'Cancelled', tone: 'stop', step: null },
  refund_due: { label: 'Refund due', tone: 'stop', step: null },
};

export const ORDER_STEPS = ['Placed', 'Paid', 'Shipped', 'Delivered'];

export const statusOf = (status) =>
  STATUSES[(status || 'placed').toLowerCase()] ?? { label: status.replaceAll('_', ' '), tone: 'wait', step: 0 };

export const orderTotal = (order) => (order.items ?? []).reduce((sum, item) => sum + (Number(item.totalPrice) || 0), 0);
