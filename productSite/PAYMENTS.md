# Online payments (Razorpay)

Checkout reserves the items, opens Razorpay's payment window, and marks the order paid
only after the server has confirmed the payment. The amount always comes from product
prices in the database.

## Set up test mode

1. In the [Razorpay Dashboard](https://dashboard.razorpay.com/), switch to Test Mode and generate API keys.
2. Set these environment variables on the backend. On your own computer, put them in `productSite/.env`,
   one `NAME=value` per line, which the backend reads at startup. Never commit them; this repository is public.

   | Variable | Value |
   |---|---|
   | `RAZORPAY_KEY_ID` | Starts with `rzp_test_` |
   | `RAZORPAY_KEY_SECRET` | Shown once, when the key is generated |
   | `RAZORPAY_WEBHOOK_SECRET` | A long random string you choose, used again in step 3 |

3. Add a webhook in the Dashboard with the URL `https://<backend host>/api/payments/webhook`,
   the same secret, and the events `payment.captured` and `order.paid`.
4. Keep automatic payment capture on in the Dashboard (it is the default). An order is not
   marked paid while its payment is only authorized.
5. Pay with one of Razorpay's
   [test cards](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps).

Without the first two variables checkout answers 503 and no order is made. Without the webhook,
orders are still confirmed when the shopper returns from the payment window, or by the check
that runs when the reservation ends.

To go live, replace the test keys with live keys and add the webhook again in Live Mode.

## Endpoints

| Request | Body | Answer |
|---|---|---|
| `POST /api/payments/checkout` | `{customerName, email, items: [{productId, quantity}]}` | 201 `{orderId, keyId, gatewayOrderId, amount, currency, expiresAt}`, amount in paise |
| `POST /api/payments/verify` | `{orderId, paymentId, signature}` | 200 `{orderId, status}`, or 400 if the signature is wrong or a field is missing |
| `GET /api/payments/{orderId}` | | 200 `{orderId, status}` |
| `POST /api/payments/webhook` | Sent by Razorpay | 200, or 400 if the signature is wrong |

Errors have the form `{message}`. Checkout answers 400 for an invalid order, 404 for an unknown
product, 409 when stock is short, 401 when Razorpay rejects the keys, 500 when Razorpay fails, and
503 when keys are missing.
`POST /api/orders/placed` was removed because it created orders without payment.

## Order statuses

| Status | Meaning |
|---|---|
| `awaiting_payment` | Items are reserved for 30 minutes (`payments.hold-minutes`) |
| `paid` | The server confirmed the payment |
| `cancelled` | Not paid in time; stock was returned |
| `refund_due` | Paid after cancellation, and the items had sold out. Refund it in the Dashboard |
| `placed` | Made before online payment existed |

## Changing provider

Only `RazorpayGateway.java`, the webhook header in `PaymentController.java` and
`frontend/src/api/payments.js` know about Razorpay.
