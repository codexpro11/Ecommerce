package com.yolo.productSite.payment.dto;

public record VerifyPaymentRequest(
        String orderId,
        String paymentId,
        String signature
) {
}
