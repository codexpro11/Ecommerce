package com.yolo.productSite.payment;

import java.util.List;

/**
 * Everything the shop needs from a payment provider. Provider-specific code stays
 * behind this interface, so changing provider means writing one new implementation.
 */
public interface PaymentGateway {

    boolean isConfigured();

    /** The key the browser uses to open the provider's checkout. Not a secret. */
    String publicKey();

    /** Registers an amount to be collected and returns the provider's order id. */
    String createOrder(String receipt, long amountInPaise, String currency);

    GatewayPayment fetchPayment(String paymentId);

    List<GatewayPayment> fetchPayments(String gatewayOrderId);

    boolean isValidCheckoutSignature(String gatewayOrderId, String paymentId, String signature);

    boolean isValidWebhookSignature(byte[] rawBody, String signature);
}
