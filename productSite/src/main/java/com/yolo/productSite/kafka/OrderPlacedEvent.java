package com.yolo.productSite.kafka;

import java.time.Instant;
import java.util.UUID;

public record OrderPlacedEvent(UUID eventId, int schemaVersion, String orderId, Instant occurredAt) {
    public OrderPlacedEvent {
        if (eventId == null || schemaVersion != 1 || orderId == null || orderId.isBlank() || occurredAt == null) {
            throw new IllegalArgumentException("Invalid order event");
        }
    }
}
