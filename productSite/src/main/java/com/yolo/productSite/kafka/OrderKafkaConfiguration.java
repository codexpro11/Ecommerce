package com.yolo.productSite.kafka;

import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.common.TopicPartition;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.util.backoff.FixedBackOff;

@Configuration
@EnableScheduling
public class OrderKafkaConfiguration {
    @Bean
    NewTopic orderTopic(@Value("${app.kafka.order-topic:orders.placed.v1}") String topic) {
        return topic(topic);
    }

    @Bean
    NewTopic orderDeadLetterTopic(@Value("${app.kafka.order-topic:orders.placed.v1}") String topic) {
        return topic(topic + ".DLT");
    }

    private NewTopic topic(String name) {
        return TopicBuilder.name(name).partitions(1).replicas(1)
                .config("retention.ms", "604800000")
                .config("retention.bytes", "1073741824")
                .config("segment.bytes", "134217728").build();
    }

    @Bean
    DeadLetterPublishingRecoverer orderDeadLetterRecoverer(KafkaTemplate<String, String> template) {
        DeadLetterPublishingRecoverer recoverer = new DeadLetterPublishingRecoverer(template,
                (record, failure) -> new TopicPartition(record.topic() + ".DLT", record.partition()));
        recoverer.setFailIfSendResultIsError(true);
        recoverer.setWaitForSendResultTimeout(java.time.Duration.ofSeconds(10));
        return recoverer;
    }

    @Bean
    DefaultErrorHandler orderErrorHandler(DeadLetterPublishingRecoverer recoverer) {
        DefaultErrorHandler handler = new DefaultErrorHandler((record, failure) -> {
            recoverer.accept(record, failure);
            LoggerFactory.getLogger(OrderKafkaConfiguration.class)
                    .warn("Order indexing sent to DLT: topic={}, partition={}, offset={}",
                            record.topic(), record.partition(), record.offset());
        }, new FixedBackOff(2000, 3));
        // Retry invalid events too, then retain their original JSON in the DLT.
        handler.addRetryableExceptions(Exception.class);
        return handler;
    }
}
