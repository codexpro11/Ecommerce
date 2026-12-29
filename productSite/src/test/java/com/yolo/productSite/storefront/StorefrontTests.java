package com.yolo.productSite.storefront;

import com.yolo.productSite.Productrepo.OrderRepo;
import com.yolo.productSite.Productrepo.Productrepo;
import com.yolo.productSite.model.Order;
import com.yolo.productSite.model.OrderItem;
import com.yolo.productSite.model.OrderStatus;
import com.yolo.productSite.model.product;
import io.qdrant.client.QdrantClient;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:storefront-tests;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class StorefrontTests {

    @Autowired MockMvc mvc;
    @Autowired Productrepo products;
    @Autowired OrderRepo orders;
    @Autowired NewsletterRepo newsletter;

    @MockBean VectorStore vectorStore;
    @MockBean ChatClient chatClient;
    @MockBean ChatMemory chatMemory;
    @MockBean EmbeddingModel embeddingModel;
    @MockBean ImageModel imageModel;
    @MockBean QdrantClient qdrantClient;

    private product lamp;
    private product mug;

    @BeforeEach
    void setUp() {
        orders.deleteAll();
        products.deleteAll();
        newsletter.deleteAll();
        lamp = products.save(product.builder().productName("Lamp").price(4200).stockQuantity(5)
                .imageName("lamp.png").imageData(new byte[]{1, 2, 3}).build());
        mug = products.save(product.builder().productName("Mug").price(600).stockQuantity(9).build());
    }

    @Test
    void productListLeavesOutImageBytes() throws Exception {
        mvc.perform(get("/api/storefront/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].productName").value("Lamp"))
                .andExpect(jsonPath("$[0].imageName").value("lamp.png"))
                .andExpect(jsonPath("$[0].imageData").doesNotExist());
    }

    @Test
    void bestSellersCountOnlySoldUnits() throws Exception {
        saveOrder("ORD-OLD", "placed", LocalDate.now().minusDays(90), lamp, 5);
        saveOrder("ORD-NEW", OrderStatus.PAID, LocalDate.now(), mug, 2);
        saveOrder("ORD-UNPAID", OrderStatus.AWAITING_PAYMENT, LocalDate.now(), mug, 50);
        saveOrder("ORD-CANCELLED", OrderStatus.CANCELLED, LocalDate.now(), mug, 50);
        saveOrder("ORD-REFUND", OrderStatus.REFUND_DUE, LocalDate.now(), mug, 50);
        saveOrder("ORD-ZERO", "placed", LocalDate.now(), lamp, 0);

        mvc.perform(get("/api/storefront/best-sellers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.allTime.length()").value(2))
                .andExpect(jsonPath("$.allTime[0].productId").value(lamp.getId()))
                .andExpect(jsonPath("$.allTime[0].unitsSold").value(5))
                .andExpect(jsonPath("$.allTime[1].unitsSold").value(2))
                .andExpect(jsonPath("$.recent.length()").value(1))
                .andExpect(jsonPath("$.recent[0].productId").value(mug.getId()));
    }

    @Test
    void orderLookupNeedsTheMatchingEmail() throws Exception {
        saveOrder("ORD-1A2B3C4D", OrderStatus.PAID, LocalDate.now(), lamp, 1);

        lookUp("ord-1a2b3c4d ", "Asha@Example.com")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderId").value("ORD-1A2B3C4D"))
                .andExpect(jsonPath("$.items[0].productName").value("Lamp"));
        lookUp("ORD-1A2B3C4D", "someone@example.com").andExpect(status().isNotFound());
        lookUp("ORD-99999999", "asha@example.com").andExpect(status().isNotFound());
    }

    @Test
    void newsletterStoresEachAddressOnce() throws Exception {
        subscribe("Asha@Example.com").andExpect(status().isNoContent());
        subscribe("asha@example.com").andExpect(status().isNoContent());
        subscribe("not an email").andExpect(status().isBadRequest());

        assertThat(newsletter.findAll()).extracting(NewsletterSubscriber::getEmail).containsExactly("asha@example.com");
    }

    private ResultActions lookUp(String orderId, String email) throws Exception {
        return mvc.perform(post("/api/storefront/orders/lookup").contentType(MediaType.APPLICATION_JSON)
                .content("{\"orderId\":\"" + orderId + "\",\"email\":\"" + email + "\"}"));
    }

    private ResultActions subscribe(String email) throws Exception {
        return mvc.perform(post("/api/storefront/newsletter").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\"}"));
    }

    private void saveOrder(String orderId, String status, LocalDate date, product p, int quantity) {
        Order order = Order.builder().orderid(orderId).customerName("Asha").email("asha@example.com")
                .status(status).orderDate(date).build();
        order.addOrderItem(OrderItem.builder().p(p).Quantity(quantity)
                .TotalPrice(BigDecimal.valueOf((long) p.getPrice() * quantity)).build());
        orders.save(order);
    }
}
