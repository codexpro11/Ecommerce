package com.yolo.productSite.payment;

/** The provider rejected our API keys. Retrying cannot help until the keys are fixed. */
public class PaymentGatewayAuthException extends PaymentGatewayException {
    public PaymentGatewayAuthException(String message, Throwable cause) {
        super(message, cause);
    }
}
