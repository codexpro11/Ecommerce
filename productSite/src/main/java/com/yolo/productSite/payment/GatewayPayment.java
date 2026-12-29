package com.yolo.productSite.payment;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

/** A payment as the provider reports it. The amount is in paise. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GatewayPayment(
        String id,
        @JsonProperty("order_id") String orderId,
        long amount,
        String currency,
        String status
) {
    /** Authorized money is only reserved. The shop has been paid once it is captured. */
    public boolean isCaptured() {
        return "captured".equals(status);
    }

    public boolean isAuthorized() {
        return "authorized".equals(status);
    }
}
