package com.yolo.productSite.kafka;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.yolo.productSite.Productrepo.OrderRepo;
import com.yolo.productSite.Productrepo.Productrepo;
import com.yolo.productSite.model.dto.OrderItemRequest;
import com.yolo.productSite.model.dto.OrderRequest;
import com.yolo.productSite.model.product;
import com.yolo.productSite.service.OrderService;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.junit.jupiter.api.*;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration;
import org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration;
import org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration;
import org.springframework.boot.autoconfigure.kafka.KafkaAutoConfiguration;
import org.springframework.boot.autoconfigure.transaction.TransactionAutoConfiguration;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.kafka.core.*;
import org.springframework.kafka.test.EmbeddedKafkaBroker;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.kafka.test.utils.KafkaTestUtils;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import static org.assertj.core.api.Assertions.*;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@SpringBootTest(classes = OrderKafkaIntegrationTests.TestApplication.class, properties = {
        "spring.main.lazy-initialization=false",
        "spring.datasource.url=jdbc:h2:mem:kafka-tests;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE",
        "spring.kafka.admin.auto-create=true", "spring.kafka.listener.auto-startup=true",
        "app.kafka.dispatcher-enabled=false"})
@ActiveProfiles({"test", "kafka-integration"})
@EmbeddedKafka(partitions = 1, kraft = true, topics = {"orders.placed.v1", "orders.placed.v1.DLT"},
        bootstrapServersProperty = "spring.kafka.bootstrap-servers")
class OrderKafkaIntegrationTests {
    @Configuration
    @Profile("kafka-integration")
    @ImportAutoConfiguration({DataSourceAutoConfiguration.class, HibernateJpaAutoConfiguration.class,
            JacksonAutoConfiguration.class, KafkaAutoConfiguration.class, TransactionAutoConfiguration.class})
    @EntityScan(basePackages = {"com.yolo.productSite.model", "com.yolo.productSite.kafka"})
    @EnableJpaRepositories(basePackages = {"com.yolo.productSite.Productrepo", "com.yolo.productSite.kafka"})
    @Import({OrderService.class, OrderKafkaConfiguration.class, OrderIndexingConsumer.class, OrderSearchIndexer.class})
    static class TestApplication { }

    @Autowired OrderService orders;
    @Autowired Productrepo products;
    @Autowired OrderRepo orderRepository;
    @Autowired OrderOutboxRepository outbox;
    @Autowired OrderSearchIndexer indexer;
    @Autowired KafkaTemplate<String, String> kafka;
    @Autowired ObjectMapper mapper;
    @Autowired PlatformTransactionManager transactions;
    @Autowired EmbeddedKafkaBroker broker;
    @MockBean VectorStore vectorStore;

    @BeforeEach
    void clean() {
        outbox.deleteAll();
        orderRepository.deleteAll();
        products.deleteAll();
        reset(vectorStore);
    }

    private product productWithStock() {
        return products.save(product.builder().productName("Test product").price(100)
                .stockQuantity(10).brand("Test brand").category("Test category").build());
    }

    private OrderRequest request(product p) {
        return new OrderRequest("Customer", "customer@example.com", List.of(new OrderItemRequest(p.getId(), 2)));
    }

    /** Orders are queued for indexing once they are paid, not when they are created. */
    private String placePaidOrder(product p) {
        String orderId = orders.createUnpaidOrder(request(p), Instant.now().plusSeconds(1800)).getOrderid();
        orders.attachGatewayOrder(orderId, "order_" + orderId);
        assertThat(outbox.count()).isZero();
        assertThat(orders.recordPayment("order_" + orderId, "pay_1", 20000, "INR")).isEqualTo("paid");
        return orderId;
    }

    private OrderOutboxDispatcher dispatcher(KafkaTemplate<String, String> template) {
        return new OrderOutboxDispatcher(outbox, template, mapper, transactions, "orders.placed.v1");
    }

    @Test
    void outboxRollsBackTogetherWithAnAlreadySavedOrder() {
        product p = productWithStock();
        new TransactionTemplate(transactions).execute(status -> {
            placePaidOrder(p);
            assertThat(outbox.count()).isEqualTo(1);
            assertThat(orderRepository.count()).isEqualTo(1);
            status.setRollbackOnly();
            return null;
        });
        assertThat(outbox.count()).isZero();
        assertThat(orderRepository.count()).isZero();
        assertThat(products.findById(p.getId()).orElseThrow().getStockQuantity()).isEqualTo(10);
        verifyNoInteractions(vectorStore);
    }

    @Test
    void checkoutRollsBackStockOrderAndOutboxWhenLaterItemFails() {
        product p = productWithStock();
        OrderRequest request = new OrderRequest("Customer", "customer@example.com", List.of(
                new OrderItemRequest(p.getId(), 2), new OrderItemRequest(Integer.MAX_VALUE, 1)));
        assertThatThrownBy(() -> orders.createUnpaidOrder(request, Instant.now())).isInstanceOf(RuntimeException.class);
        assertThat(products.findById(p.getId()).orElseThrow().getStockQuantity()).isEqualTo(10);
        assertThat(orderRepository.count()).isZero();
        assertThat(outbox.count()).isZero();
        verifyNoInteractions(vectorStore);
    }

    @Test
    void checkoutPersistsDuringOutageThenPublishesJsonAndIndexesCurrentStockWithoutDuplicates() throws Exception {
        product p = productWithStock();
        String orderId = placePaidOrder(p);
        assertThat(products.findById(p.getId()).orElseThrow().getStockQuantity()).isEqualTo(8);
        verifyNoInteractions(vectorStore);

        @SuppressWarnings("unchecked")
        KafkaTemplate<String, String> unavailable = mock(KafkaTemplate.class);
        when(unavailable.send(anyString(), anyString(), anyString()))
                .thenReturn(CompletableFuture.failedFuture(new IllegalStateException("Broker unavailable")));
        dispatcher(unavailable).dispatch();
        var pending = outbox.findAll().getFirst();
        assertThat(pending.getPublishedAt()).isNull();
        assertThat(pending.getAttempts()).isEqualTo(1);
        var event = mapper.readValue(mapper.writeValueAsString(pending.event()), OrderPlacedEvent.class);
        assertThat(event.orderId()).isEqualTo(orderId);
        assertThat(event.schemaVersion()).isEqualTo(1);

        // Another checkout has committed before this event is consumed: read current stock.
        p.setStockQuantity(6);
        products.save(p);
        Thread.sleep(2100);
        dispatcher(kafka).dispatch();
        assertThat(outbox.findById(pending.getEventId()).orElseThrow().getPublishedAt()).isNotNull();
        await().atMost(Duration.ofSeconds(20)).untilAsserted(() -> verify(vectorStore, atLeastOnce())
                .add(argThat(docs -> docs.getFirst().getMetadata().get("type").equals("order"))));
        verify(vectorStore).add(argThat(docs -> docs.getFirst().getText().contains("Stock: 6")));

        clearInvocations(vectorStore);
        indexer.index(orderId);
        indexer.index(orderId);
        var documents = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(vectorStore, times(4)).add(documents.capture());
        @SuppressWarnings("unchecked")
        var captured = (List<List<Document>>) (List<?>) documents.getAllValues();
        assertThat(captured.get(0).getFirst().getId()).isEqualTo(captured.get(2).getFirst().getId());
        assertThat(captured.get(1).getFirst().getId()).isEqualTo(captured.get(3).getFirst().getId());
        captured.forEach(docs -> assertThatCode(() -> UUID.fromString(docs.getFirst().getId())).doesNotThrowAnyException());
    }

    @Test
    void indexingFailuresAreRetriedThenOriginalEventIsDeadLettered() throws Exception {
        product p = productWithStock();
        placePaidOrder(p);
        doThrow(new IllegalStateException("Index unavailable")).when(vectorStore).add(anyList());
        try (Consumer<String, String> consumer = new DefaultKafkaConsumerFactory<>(
                KafkaTestUtils.consumerProps("dlt-test-" + UUID.randomUUID(), "false", broker),
                new StringDeserializer(), new StringDeserializer()).createConsumer()) {
            broker.consumeFromAnEmbeddedTopic(consumer, "orders.placed.v1.DLT");
            dispatcher(kafka).dispatch();
            var deadLetter = KafkaTestUtils.getSingleRecord(consumer, "orders.placed.v1.DLT", Duration.ofSeconds(30));
            assertThat(mapper.readValue(deadLetter.value(), OrderPlacedEvent.class).eventId())
                    .isEqualTo(outbox.findAll().getFirst().getEventId());
            verify(vectorStore, times(4)).add(anyList());
            assertThat(outbox.findAll().getFirst().getPublishedAt()).isNotNull();
        }
    }
}
