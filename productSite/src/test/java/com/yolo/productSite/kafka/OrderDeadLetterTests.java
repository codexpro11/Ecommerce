package com.yolo.productSite.kafka;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.junit.jupiter.api.Test;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.core.ProducerFactory;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class OrderDeadLetterTests {
    @Test
    @SuppressWarnings("unchecked")
    void failedDeadLetterPublicationThrowsSoSourceRecordIsNotRecovered() {
        KafkaTemplate<String, String> template = mock(KafkaTemplate.class);
        ProducerFactory<String, String> factory = mock(ProducerFactory.class);
        when(template.getProducerFactory()).thenReturn(factory);
        when(factory.getConfigurationProperties()).thenReturn(Map.of("delivery.timeout.ms", 5000));
        when(template.send(any(ProducerRecord.class)))
                .thenReturn(CompletableFuture.failedFuture(new IllegalStateException("Broker unavailable")));
        var recoverer = new OrderKafkaConfiguration().orderDeadLetterRecoverer(template);
        recoverer.setVerifyPartition(false);
        var record = new ConsumerRecord<>("orders.placed.v1", 0, 0L, "ORD-TEST", "{}");
        assertThatThrownBy(() -> recoverer.accept(record, new IllegalStateException("Index unavailable")))
                .isInstanceOf(org.springframework.kafka.KafkaException.class);
        verify(template).send(any(ProducerRecord.class));
    }
}
