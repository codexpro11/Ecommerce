package com.yolo.productSite.kafka;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.PageRequest;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.concurrent.TimeUnit;

@Component
@ConditionalOnProperty(name = "app.kafka.dispatcher-enabled", havingValue = "true", matchIfMissing = true)
public class OrderOutboxDispatcher {
    private static final Logger log = LoggerFactory.getLogger(OrderOutboxDispatcher.class);
    private final OrderOutboxRepository repository;
    private final KafkaTemplate<String, String> kafka;
    private final ObjectMapper mapper;
    private final TransactionTemplate transaction;
    private final String topic;

    public OrderOutboxDispatcher(OrderOutboxRepository repository, KafkaTemplate<String, String> kafka,
                                 ObjectMapper mapper, PlatformTransactionManager manager,
                                 @Value("${app.kafka.order-topic:orders.placed.v1}") String topic) {
        this.repository = repository;
        this.kafka = kafka;
        this.mapper = mapper;
        this.transaction = new TransactionTemplate(manager);
        this.topic = topic;
    }

    @Scheduled(fixedDelayString = "${app.kafka.outbox-delay-ms:1000}")
    public void dispatch() {
        // Bound the work per poll and hold a row lock through broker acknowledgement.
        for (int i = 0; i < 20; i++) {
            Boolean found = transaction.execute(status -> {
                var pending = repository.pending(Instant.now(), PageRequest.of(0, 1));
                if (pending.isEmpty()) return false;
                OrderOutbox event = pending.getFirst();
                try {
                    kafka.send(topic, event.getOrderId(), mapper.writeValueAsString(event.event())).get(5, TimeUnit.SECONDS);
                    event.published();
                } catch (Exception failure) {
                    if (failure instanceof InterruptedException) Thread.currentThread().interrupt();
                    event.failed(failure);
                    log.warn("Outbox event {} publication failed ({})", event.getEventId(), failure.getClass().getSimpleName());
                }
                repository.save(event);
                return true;
            });
            if (!Boolean.TRUE.equals(found) || Thread.currentThread().isInterrupted()) return;
        }
    }
}
