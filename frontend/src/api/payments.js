import { BRAND } from '../config/brand';
import { startPayment, verifyPayment, getPaymentStatus } from './client';

const CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';
const SAVED_PAYMENT = 'pendingPayment';
const MIN_SECONDS_TO_PAY = 180;
const STATUS_CHECKS = 5;
const STATUS_CHECK_DELAY_MS = 2000;

/** `dismissed` is true when the shopper closed the payment window without paying. */
export class PaymentError extends Error {
  constructor(message, { dismissed = false } = {}) {
    super(message);
    this.name = 'PaymentError';
    this.dismissed = dismissed;
  }
}

/**
 * Reserves the items, opens the payment window and waits for the server to confirm.
 *
 * Takes { customerName, email, items: [{ productId, quantity }] }.
 * Resolves with { orderId, status } once the shopper has paid. Do not offer to pay
 * again after this, whatever the status:
 *   'paid'              confirmed
 *   'awaiting_payment'  the payment went through but confirmation is taking longer
 *   'refund_due'        paid too late, after the items sold out
 * Rejects with a PaymentError if nothing was paid.
 */
export async function payForOrder(orderRequest) {
  let payment;
  try {
    await loadCheckoutScript();
    payment = savedPaymentFor(orderRequest) || (await startPayment(orderRequest));
  } catch (e) {
    throw new PaymentError(e.message);
  }
  savePayment(orderRequest, payment);

  const result = await openPaymentWindow(payment, orderRequest);
  sessionStorage.removeItem(SAVED_PAYMENT);
  return confirmPayment(payment.orderId, result);
}

let scriptLoading = null;

function loadCheckoutScript() {
  if (window.Razorpay) return Promise.resolve();
  if (!scriptLoading) {
    scriptLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = CHECKOUT_SCRIPT;
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        scriptLoading = null;
        reject(new Error('Could not load the payment window. Check your connection and try again.'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptLoading;
}

function openPaymentWindow(payment, { customerName, email }) {
  return new Promise((resolve, reject) => {
    let failure = null;
    const checkout = new window.Razorpay({
      key: payment.keyId,
      order_id: payment.gatewayOrderId,
      amount: payment.amount,
      currency: payment.currency,
      name: BRAND.name,
      description: `Order ${payment.orderId}`,
      prefill: { name: customerName, email },
      // Close the window before the server gives the reserved items back
      timeout: Math.floor(secondsLeft(payment)),
      handler: resolve,
      modal: {
        ondismiss: () =>
          reject(
            failure
              ? new PaymentError(`Payment failed: ${failure} You have not placed an order yet.`)
              : new PaymentError('Payment was not completed. You have not placed an order yet.', { dismissed: true })
          ),
      },
    });
    // The window stays open so the shopper can retry. The reason is shown if they give up.
    checkout.on('payment.failed', ({ error }) => {
      failure = error?.description || 'The bank did not accept it.';
    });
    checkout.open();
  });
}

async function confirmPayment(orderId, result) {
  let status = 'awaiting_payment';
  try {
    ({ status } = await verifyPayment({
      orderId,
      paymentId: result.razorpay_payment_id,
      signature: result.razorpay_signature,
    }));
  } catch {
    // The shopper has paid, so keep asking for the status instead of reporting a failure
  }
  for (let i = 0; i < STATUS_CHECKS && status === 'awaiting_payment'; i++) {
    await new Promise((r) => setTimeout(r, STATUS_CHECK_DELAY_MS));
    try {
      ({ status } = await getPaymentStatus(orderId));
    } catch {
      // Try again on the next round
    }
  }
  return { orderId, status };
}

// A shopper who closes the window and tries again gets the same order back. A new one
// would reserve the items a second time, which fails when they hold the last one.
function savedPaymentFor(orderRequest) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SAVED_PAYMENT));
    if (saved?.request === JSON.stringify(orderRequest) && secondsLeft(saved.payment) > MIN_SECONDS_TO_PAY) {
      return saved.payment;
    }
  } catch {
    // Unreadable, so start a new payment
  }
  return null;
}

/**
 * How many of a product this shopper's own unfinished payment has reserved. The shop's
 * stock count leaves these out, but the shopper can still pay for them.
 */
export function heldQuantity(productId) {
  try {
    const { request, payment } = JSON.parse(sessionStorage.getItem(SAVED_PAYMENT));
    if (secondsLeft(payment) <= MIN_SECONDS_TO_PAY) return 0;
    return JSON.parse(request).items.find((item) => item.productId === productId)?.quantity ?? 0;
  } catch {
    return 0; // Nothing is reserved
  }
}

function savePayment(orderRequest, payment) {
  sessionStorage.setItem(SAVED_PAYMENT, JSON.stringify({ request: JSON.stringify(orderRequest), payment }));
}

function secondsLeft(payment) {
  return (new Date(payment.expiresAt).getTime() - Date.now()) / 1000 - 60;
}
