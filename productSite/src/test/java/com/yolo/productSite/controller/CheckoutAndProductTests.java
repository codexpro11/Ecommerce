package com.yolo.productSite.controller;

import com.yolo.productSite.Productrepo.OrderRepo;
import com.yolo.productSite.Productrepo.Productrepo;
import com.yolo.productSite.model.dto.OrderItemRequest;
import com.yolo.productSite.model.dto.OrderRequest;
import com.yolo.productSite.model.product;
import com.yolo.productSite.payment.PaymentGateway;
import com.yolo.productSite.service.AiImageService;
import com.yolo.productSite.service.OrderService;
import io.qdrant.client.QdrantClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Answers;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.image.ImageModel;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:checkout-tests;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CheckoutAndProductTests {

    @Autowired MockMvc mvc;
    @Autowired Productrepo products;
    @Autowired OrderRepo orderRepo;
    @Autowired OrderService orderService;
    @Autowired com.yolo.productSite.service.ProductService productService;

    @MockBean PaymentGateway paymentGateway;
    @MockBean VectorStore vectorStore;
    @MockBean AiImageService aiImageService;
    @MockBean(answer = Answers.RETURNS_DEEP_STUBS) ChatClient chatClient;
    @MockBean ChatMemory chatMemory;
    @MockBean EmbeddingModel embeddingModel;
    @MockBean ImageModel imageModel;
    @MockBean QdrantClient qdrantClient;

    @BeforeEach
    void clean() {
        orderRepo.deleteAll();
        products.deleteAll();
        when(paymentGateway.isConfigured()).thenReturn(true);
        when(paymentGateway.createOrder(anyString(), anyLong(), anyString()))
                .thenAnswer(call -> "order_" + call.getArgument(0));
    }

    private product save(Integer stock) {
        return products.save(product.builder().productName("Phone").price(100).stockQuantity(stock)
                .imageName("phone.png").imageType("image/png").imageData(new byte[]{1, 2, 3}).build());
    }

    private int stockOf(product p) {
        return products.findById(p.getId()).orElseThrow().getStockQuantity();
    }

    private ResultActions checkout(String items) throws Exception {
        return mvc.perform(post("/api/payments/checkout").contentType(MediaType.APPLICATION_JSON)
                .content("{\"customerName\":\"A\",\"email\":\"a@example.com\",\"items\":" + items + "}"));
    }

    private String item(product p, int quantity) {
        return "{\"productId\":" + p.getId() + ",\"quantity\":" + quantity + "}";
    }

    @Test
    void checkoutSavesQuantityAndTotalAndReducesStock() throws Exception {
        product p = save(10);
        checkout("[" + item(p, 3) + "]").andExpect(status().isCreated())
                .andExpect(jsonPath("$.amount").value(30000));
        mvc.perform(get("/api/orders"))
                .andExpect(jsonPath("$[0].items[0].quantity").value(3))
                .andExpect(jsonPath("$[0].items[0].totalPrice").value(300));
        assertThat(stockOf(p)).isEqualTo(7);
    }

    @Test
    void checkoutRejectsMissingZeroOrNegativeQuantity() throws Exception {
        product p = save(10);
        checkout("[" + item(p, -5) + "]").andExpect(status().isBadRequest());
        checkout("[" + item(p, 0) + "]").andExpect(status().isBadRequest());
        checkout("[{\"productId\":" + p.getId() + "}]").andExpect(status().isBadRequest());
        checkout("[]").andExpect(status().isBadRequest());
        assertThat(stockOf(p)).isEqualTo(10);
        assertThat(orderRepo.count()).isZero();
    }

    @Test
    void failedItemRollsBackTheWholeOrder() throws Exception {
        product available = save(10);
        product soldOut = save(1);
        checkout("[" + item(available, 2) + "," + item(soldOut, 2) + "]").andExpect(status().isConflict());
        assertThat(stockOf(available)).isEqualTo(10);
        assertThat(orderRepo.count()).isZero();
        verify(vectorStore, never()).add(anyList());
    }

    @Test
    void productsAreIndexedWithIdsThatQdrantAccepts() {
        product p = save(5);
        productService.SyncAllProductsToVectorStore();
        verify(vectorStore).add(argThat(docs -> docs.size() == 1
                && java.util.UUID.fromString(docs.getFirst().getId()) != null
                && docs.getFirst().getMetadata().get("product_id").equals(String.valueOf(p.getId()))));
    }

    @Test
    void lastItemIsSoldOnlyOnce() throws Exception {
        product p = save(1);
        int buyers = 8;
        ExecutorService pool = Executors.newFixedThreadPool(buyers);
        try {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<Boolean>> attempts = new ArrayList<>();
            for (int i = 0; i < buyers; i++) {
                attempts.add(pool.submit(() -> {
                    start.await();
                    try {
                        orderService.createUnpaidOrder(new OrderRequest("A", "a@example.com",
                                List.of(new OrderItemRequest(p.getId(), 1))), Instant.now());
                        return true;
                    } catch (RuntimeException e) {
                        return false;
                    }
                }));
            }
            start.countDown();
            int sold = 0;
            for (Future<Boolean> attempt : attempts) {
                if (attempt.get()) sold++;
            }
            assertThat(sold).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
        assertThat(stockOf(p)).isZero();
        assertThat(orderRepo.count()).isEqualTo(1);
    }

    @Test
    void updateKeepsImageUnlessANewOneIsSent() throws Exception {
        product p = save(10);
        MockMultipartFile json = new MockMultipartFile("product", "", "application/json",
                "{\"productName\":\"Phone 2\",\"price\":120,\"stockQuantity\":10}".getBytes());

        mvc.perform(multipart(HttpMethod.PUT, "/api/product/" + p.getId()).file(json)).andExpect(status().isOk());
        mvc.perform(get("/api/product/" + p.getId()))
                .andExpect(jsonPath("$.productName").value("Phone 2"))
                .andExpect(jsonPath("$.imageName").value("phone.png"));
        mvc.perform(get("/api/product/" + p.getId() + "/image"))
                .andExpect(content().contentType("image/png")).andExpect(content().bytes(new byte[]{1, 2, 3}));

        MockMultipartFile image = new MockMultipartFile("imageFile", "new.jpg", "image/jpeg", new byte[]{9});
        mvc.perform(multipart(HttpMethod.PUT, "/api/product/" + p.getId()).file(json).file(image))
                .andExpect(status().isOk());
        mvc.perform(get("/api/product/" + p.getId() + "/image"))
                .andExpect(content().contentType("image/jpeg")).andExpect(content().bytes(new byte[]{9}));
    }

    @Test
    void aiButtonsAcceptPost() throws Exception {
        when(chatClient.prompt(anyString()).call().chatResponse().getResult().getOutput().getText())
                .thenReturn("Nice phone");
        when(aiImageService.generateImage(any())).thenReturn(new byte[]{5});

        mvc.perform(post("/api/product/generate-description").param("productName", "Phone").param("category", "Tech"))
                .andExpect(status().isOk()).andExpect(content().string("Nice phone"));
        mvc.perform(post("/api/product/generate-image").param("productName", "Phone").param("category", "Tech")
                        .param("description", "Slim"))
                .andExpect(status().isOk()).andExpect(content().contentType("image/png"))
                .andExpect(content().bytes(new byte[]{5}));
        verify(aiImageService).generateImage(argThat(prompt ->
                prompt.contains("category: Tech") && prompt.contains("description: Slim")));
    }
}
