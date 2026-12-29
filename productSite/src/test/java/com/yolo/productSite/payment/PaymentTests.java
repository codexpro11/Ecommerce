package com.yolo.productSite.payment;

import com.sun.net.httpserver.HttpServer;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yolo.productSite.Productrepo.OrderRepo;
import com.yolo.productSite.Productrepo.Productrepo;
import com.yolo.productSite.kafka.OrderOutbox;
import com.yolo.productSite.kafka.OrderOutboxRepository;
import com.yolo.productSite.model.Order;
import com.yolo.productSite.model.product;
import com.yolo.productSite.service.AiImageService;
import io.qdrant.client.QdrantClient;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.image.ImageModel;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Runs the real Razorpay client against a small local stand-in for Razorpay's API. */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:payment-tests;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE",
        "razorpay.key-id=rzp_test_key", "razorpay.key-secret=key-secret", "razorpay.webhook-secret=hook-secret"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PaymentTests {

    private static final Map<String, String> RESPONSES = new ConcurrentHashMap<>();
    private static final Map<String, String> REQUESTS = new ConcurrentHashMap<>();
    private static HttpServer razorpay;

    @DynamicPropertySource
    static void startRazorpay(DynamicPropertyRegistry registry) throws Exception {
        razorpay = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        razorpay.createContext("/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            REQUESTS.put(path, exchange.getRequestHeaders().getFirst("Authorization") + " "
                    + new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            String response = RESPONSES.get(path);
            byte[] body = (response == null ? "{}" : response).getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(response == null ? 500 : "UNAUTHORIZED".equals(response) ? 401 : 200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        razorpay.start();
        registry.add("razorpay.base-url", () -> "http://127.0.0.1:" + razorpay.getAddress().getPort());
    }

    @AfterAll
    static void stopRazorpay() {
        razorpay.stop(0);
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired Productrepo products;
    @Autowired OrderRepo orders;
    @Autowired PaymentService payments;
    @Autowired OrderOutboxRepository outbox;

    @MockBean VectorStore vectorStore;
    @MockBean AiImageService aiImageService;
    @MockBean ChatClient chatClient;
    @MockBean ChatMemory chatMemory;
    @MockBean EmbeddingModel embeddingModel;
    @MockBean ImageModel imageModel;
    @MockBean QdrantClient qdrantClient;

    private product phone;

    @BeforeEach
    void reset() {
        outbox.deleteAll();
        orders.deleteAll();
        products.deleteAll();
        RESPONSES.clear();
        REQUESTS.clear();
        RESPONSES.put("/orders", "{\"id\":\"order_1\",\"status\":\"created\"}");
        phone = products.save(product.builder().productName("Phone").price(250).stockQuantity(5).build());
    }

    private String checkout(int quantity) throws Exception {
        String body = post("/api/payments/checkout", "{\"customerName\":\"A\",\"email\":\"a@example.com\",\"amount\":1,"
                + "\"items\":[{\"productId\":" + phone.getId() + ",\"quantity\":" + quantity + ",\"price\":1}]}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return json.readTree(body).path("orderId").asText();
    }

    private ResultActions post(String url, String body) throws Exception {
        return mvc.perform(MockMvcRequestBuilders.post(url)
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions verifyPayment(String orderId, String signature) throws Exception {
        return post("/api/payments/verify",
                "{\"orderId\":\"" + orderId + "\",\"paymentId\":\"pay_1\",\"signature\":\"" + signature + "\"}");
    }

    private ResultActions webhook(String body, String signature) throws Exception {
        return mvc.perform(MockMvcRequestBuilders.post("/api/payments/webhook")
                .contentType(MediaType.APPLICATION_JSON).header("X-Razorpay-Signature", signature).content(body));
    }

    private static String paymentJson(String status, long amount) {
        return "{\"id\":\"pay_1\",\"entity\":\"payment\",\"order_id\":\"order_1\",\"amount\":" + amount
                + ",\"currency\":\"INR\",\"status\":\"" + status + "\"}";
    }

    private static String event(String status, long amount) {
        return "{\"event\":\"payment." + status + "\",\"payload\":{\"payment\":{\"entity\":" + paymentJson(status, amount) + "}}}";
    }

    private static String hmac(String secret, String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
    }

    private String statusOf(String orderId) {
        return orders.findByOrderid(orderId).orElseThrow().getStatus();
    }

    private int stock() {
        return products.findById(phone.getId()).orElseThrow().getStockQuantity();
    }

    private void expire(String orderId) {
        Order order = orders.findByOrderid(orderId).orElseThrow();
        order.setPaymentExpiresAt(Instant.now().minusSeconds(1));
        orders.save(order);
    }

    @Test
    void checkoutChargesTheDatabasePriceAndLeavesTheOrderUnpaid() throws Exception {
        String orderId = checkout(2);
        assertThat(REQUESTS.get("/orders")).startsWith("Basic ").contains("\"amount\":50000", "\"currency\":\"INR\"", orderId);
        assertThat(statusOf(orderId)).isEqualTo("awaiting_payment");
        assertThat(stock()).isEqualTo(3);
    }

    @Test
    void checkoutReturnsStockWhenRazorpayFails() throws Exception {
        RESPONSES.remove("/orders");
        post("/api/payments/checkout", "{\"customerName\":\"A\",\"email\":\"a@example.com\",\"items\":[{\"productId\":"
                + phone.getId() + ",\"quantity\":2}]}").andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message").isNotEmpty());
        assertThat(stock()).isEqualTo(5);
        assertThat(orders.findAll()).extracting(Order::getStatus).containsExactly("cancelled");
    }

    @Test
    void rejectedKeysAnswer401AndReturnStock() throws Exception {
        RESPONSES.put("/orders", "UNAUTHORIZED");
        post("/api/payments/checkout", "{\"customerName\":\"A\",\"email\":\"a@example.com\",\"items\":[{\"productId\":"
                + phone.getId() + ",\"quantity\":2}]}").andExpect(status().isUnauthorized());
        assertThat(stock()).isEqualTo(5);
    }

    @Test
    void verifyNeedsEveryField() throws Exception {
        String orderId = checkout(1);
        post("/api/payments/verify", "{}").andExpect(status().isBadRequest());
        post("/api/payments/verify", "{\"orderId\":\"" + orderId + "\",\"paymentId\":\"pay_1\"}").andExpect(status().isBadRequest());
        assertThat(statusOf(orderId)).isEqualTo("awaiting_payment");
    }

    @Test
    void outOfStockTellsTheCustomerWhy() throws Exception {
        post("/api/payments/checkout", "{\"customerName\":\"A\",\"email\":\"a@example.com\",\"items\":[{\"productId\":"
                + phone.getId() + ",\"quantity\":6}]}").andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Insufficient stock for Phone"));
    }

    @Test
    void signedAndCapturedPaymentMarksTheOrderPaid() throws Exception {
        String orderId = checkout(2);
        RESPONSES.put("/payments/pay_1", paymentJson("captured", 50000));
        verifyPayment(orderId, hmac("key-secret", "order_1|pay_1")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("paid"));
        assertThat(orders.findByOrderid(orderId).orElseThrow().getGatewayPaymentId()).isEqualTo("pay_1");
        assertThat(stock()).isEqualTo(3);
    }

    @Test
    void forgedSignatureIsRejected() throws Exception {
        String orderId = checkout(2);
        RESPONSES.put("/payments/pay_1", paymentJson("captured", 50000));
        verifyPayment(orderId, "0".repeat(64)).andExpect(status().isBadRequest());
        verifyPayment(orderId, hmac("key-secret", "order_other|pay_1")).andExpect(status().isBadRequest());
        assertThat(statusOf(orderId)).isEqualTo("awaiting_payment");
    }

    @Test
    void authorizedOrUnconfirmedOrWrongAmountIsNotPaid() throws Exception {
        String orderId = checkout(2);
        String signature = hmac("key-secret", "order_1|pay_1");
        verifyPayment(orderId, signature).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("awaiting_payment"));
        RESPONSES.put("/payments/pay_1", paymentJson("authorized", 50000));
        verifyPayment(orderId, signature).andExpect(jsonPath("$.status").value("awaiting_payment"));
        RESPONSES.put("/payments/pay_1", paymentJson("captured", 100));
        verifyPayment(orderId, signature).andExpect(jsonPath("$.status").value("awaiting_payment"));
    }

    @Test
    void webhookMarksPaidOnceAndNeedsAValidSignature() throws Exception {
        String orderId = checkout(2);
        String body = event("captured", 50000);
        webhook(body, "bad").andExpect(status().isBadRequest());
        webhook(body, hmac("key-secret", body)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/payments/" + orderId)).andExpect(jsonPath("$.status").value("awaiting_payment"));

        String signature = hmac("hook-secret", body);
        assertThat(outbox.count()).isZero();
        webhook(body, signature).andExpect(status().isOk());
        webhook(body, signature).andExpect(status().isOk());
        assertThat(outbox.count()).isEqualTo(1);
        mvc.perform(get("/api/payments/" + orderId)).andExpect(jsonPath("$.status").value("paid"));
        assertThat(stock()).isEqualTo(3);

        String failed = event("failed", 50000);
        webhook(failed, hmac("hook-secret", failed)).andExpect(status().isOk());
        assertThat(statusOf(orderId)).isEqualTo("paid");
    }

    @Test
    void paymentSucceedsWhenVectorStoreIsDown() throws Exception {
        doThrow(new RuntimeException("down")).when(vectorStore).add(anyList());
        String orderId = checkout(1);
        String body = event("captured", 25000);
        webhook(body, hmac("hook-secret", body)).andExpect(status().isOk());
        assertThat(statusOf(orderId)).isEqualTo("paid");
        // Indexing is only queued, so a broken vector store cannot affect the payment
        assertThat(outbox.findAll()).extracting(OrderOutbox::getOrderId).containsExactly(orderId);
        verify(vectorStore, never()).add(anyList());
    }

    @Test
    void unpaidOrderExpiresAndReturnsStock() throws Exception {
        String orderId = checkout(2);
        RESPONSES.put("/orders/order_1/payments", "{\"items\":[" + paymentJson("failed", 50000) + "]}");
        payments.settleExpiredOrders();
        assertThat(statusOf(orderId)).isEqualTo("awaiting_payment");

        expire(orderId);
        payments.settleExpiredOrders();
        payments.settleExpiredOrders();
        assertThat(statusOf(orderId)).isEqualTo("cancelled");
        assertThat(stock()).isEqualTo(5);
    }

    @Test
    void expiryCheckConfirmsAPaymentWhoseWebhookWasLost() throws Exception {
        String orderId = checkout(2);
        expire(orderId);
        payments.settleExpiredOrders(); // Razorpay unreachable: leave the order alone
        assertThat(statusOf(orderId)).isEqualTo("awaiting_payment");

        RESPONSES.put("/orders/order_1/payments", "{\"items\":[" + paymentJson("captured", 50000) + "]}");
        payments.settleExpiredOrders();
        assertThat(statusOf(orderId)).isEqualTo("paid");
        assertThat(stock()).isEqualTo(3);
    }

    @Test
    void latePaymentIsHonouredOnlyIfStockIsLeft() throws Exception {
        String body = event("captured", 50000);
        String signature = hmac("hook-secret", body);
        RESPONSES.put("/orders/order_1/payments", "{\"items\":[]}");

        String orderId = checkout(2);
        expire(orderId);
        payments.settleExpiredOrders();
        webhook(body, signature).andExpect(status().isOk());
        assertThat(statusOf(orderId)).isEqualTo("paid");
        assertThat(stock()).isEqualTo(3);

        orders.deleteAll();
        String second = checkout(2);
        expire(second);
        payments.settleExpiredOrders();
        phone = products.findById(phone.getId()).orElseThrow();
        phone.setStockQuantity(1);
        products.save(phone);
        webhook(body, signature).andExpect(status().isOk());
        assertThat(statusOf(second)).isEqualTo("refund_due");
        assertThat(stock()).isEqualTo(1);
    }
}
