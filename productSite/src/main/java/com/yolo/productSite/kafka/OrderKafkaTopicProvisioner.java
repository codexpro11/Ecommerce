package com.yolo.productSite.kafka;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.core.KafkaAdmin;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "app.kafka.dispatcher-enabled", havingValue = "true", matchIfMissing = true)
public class OrderKafkaTopicProvisioner {
    private final KafkaAdmin admin;

    public OrderKafkaTopicProvisioner(KafkaAdmin admin) {
        this.admin = admin;
    }

    // Topics are created here, not during startup, so the shop starts without waiting for a broker.
    @Scheduled(initialDelay = 1000, fixedDelay = 30000)
    public void ensureTopics() {
        admin.initialize();
    }
}
