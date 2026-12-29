package com.yolo.productSite.payment.dto;

public record PaymentStatusResponse(
        String orderId,
        String status
) {
}
