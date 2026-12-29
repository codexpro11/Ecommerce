package com.yolo.productSite.kafka;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "order_outbox", indexes = @Index(name = "idx_outbox_pending", columnList = "publishedAt,nextAttemptAt"))
@Getter
@NoArgsConstructor
public class OrderOutbox {
    @Id
    private UUID eventId;
    @Column(nullable = false)
    private String orderId;
    @Column(nullable = false)
    private Instant createdAt;
    private Instant publishedAt;
    @Column(nullable = false)
    private Instant nextAttemptAt;
    private int attempts;
    // Store only the exception class, never a message which could contain payloads or credentials.
    private String lastFailure;

    public OrderOutbox(String orderId) {
        this.eventId = UUID.randomUUID();
        this.orderId = orderId;
        this.createdAt = Instant.now();
        this.nextAttemptAt = createdAt;
    }

    public OrderPlacedEvent event() {
        return new OrderPlacedEvent(eventId, 1, orderId, createdAt);
    }

    public void published() {
        publishedAt = Instant.now();
        lastFailure = null;
    }

    public void failed(Exception failure) {
        attempts++;
        lastFailure = failure.getClass().getSimpleName();
        nextAttemptAt = Instant.now().plusSeconds(Math.min(60, 1L << Math.min(attempts, 6)));
    }
}
