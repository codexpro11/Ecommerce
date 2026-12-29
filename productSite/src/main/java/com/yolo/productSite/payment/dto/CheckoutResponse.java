package com.yolo.productSite.payment.dto;

import java.time.Instant;

/** What the browser needs to open the payment window. The amount is in paise. */
public record CheckoutResponse(
        String orderId,
        String keyId,
        String gatewayOrderId,
        long amount,
        String currency,
        Instant expiresAt
) {
}
