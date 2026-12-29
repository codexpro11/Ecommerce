package com.yolo.productSite.kafka;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
public class OrderIndexingConsumer {
    private final ObjectMapper mapper;
    private final OrderSearchIndexer indexer;

    public OrderIndexingConsumer(ObjectMapper mapper, OrderSearchIndexer indexer) {
        this.mapper = mapper;
        this.indexer = indexer;
    }

    @KafkaListener(topics = "${app.kafka.order-topic:orders.placed.v1}",
            groupId = "${app.kafka.indexer-group:order-search-indexer}", concurrency = "1")
    public void consume(String json) throws JsonProcessingException {
        indexer.index(mapper.readValue(json, OrderPlacedEvent.class).orderId());
    }
}
