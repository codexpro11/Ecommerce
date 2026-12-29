package com.yolo.productSite.kafka;

import com.yolo.productSite.Productrepo.OrderRepo;
import com.yolo.productSite.model.Order;
import com.yolo.productSite.model.OrderItem;
import com.yolo.productSite.model.product;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class OrderSearchIndexer {
    private final OrderRepo orders;
    private final VectorStore vectorStore;

    public OrderSearchIndexer(OrderRepo orders, VectorStore vectorStore) {
        this.orders = orders;
        this.vectorStore = vectorStore;
    }

    @Transactional(readOnly = true)
    public void index(String orderId) {
        Order order = orders.findByOrderidWithItems(orderId)
                .orElseThrow(() -> new IllegalStateException("Order for indexing is missing"));
        Set<Integer> indexed = new HashSet<>();
        for (OrderItem item : order.getOrderitems()) {
            if (indexed.add(item.getP().getId())) updateProductInVectorStore(item.getP());
        }
        addOrderToVectorStore(order);
    }

    // Qdrant only accepts UUIDs as ids.
    public static String stableId(String key) {
        return UUID.nameUUIDFromBytes(key.getBytes(StandardCharsets.UTF_8)).toString();
    }

    /**
     * Update product information in vector store
     */
    private void updateProductInVectorStore(product p) {
        // Delete old product entry
        String filter = String.format("product_id == '%s'", String.valueOf(p.getId()));
        vectorStore.delete(filter);

        // Create updated content with all product information
        String updatedContent = String.format(
                "Product: %s, Brand: %s, Category: %s, Description: %s, Price: %.2f, Stock: %d, Available: %s",
                p.getProductName(),
                p.getBrand() != null ? p.getBrand() : "",
                p.getCategory() != null ? p.getCategory() : "",
                p.getDescription() != null ? p.getDescription() : "",
                (double) p.getPrice(),
                p.getStockQuantity(),
                p.isProductAvailable()
        );

        Document updatedDoc = new Document(
                stableId("product-" + p.getId()),
                updatedContent,
                Map.of(
                        "type", "product",
                        "product_id", String.valueOf(p.getId()),
                        "name", p.getProductName(),
                        "brand", p.getBrand() != null ? p.getBrand() : "",
                        "category", p.getCategory() != null ? p.getCategory() : "",
                        "price", String.valueOf(p.getPrice())
                )
        );

        vectorStore.add(List.of(updatedDoc));

    }

    /**
     * Add order to vector store for chatbot retrieval
     */
    private void addOrderToVectorStore(Order order) {
        StringBuilder content = new StringBuilder();
        content.append("Order ID: ").append(order.getOrderid()).append("\n");
        content.append("Customer: ").append(order.getCustomerName()).append("\n");
        content.append("Email: ").append(order.getEmail()).append("\n");
        content.append("Order Date: ").append(order.getOrderDate()).append("\n");
        content.append("Status: ").append(order.getStatus()).append("\n");
        content.append("Products ordered:\n");

        BigDecimal totalAmount = BigDecimal.ZERO;
        for (OrderItem item : order.getOrderitems()) {
            content.append("- ").append(item.getP().getProductName())
                    .append(" (Qty: ").append(item.getQuantity())
                    .append(", Price: $").append(item.getTotalPrice()).append(")\n");
            totalAmount = totalAmount.add(item.getTotalPrice());
        }
        content.append("Total Amount: $").append(totalAmount);

        vectorStore.delete("orderId == '" + order.getOrderid() + "'");
        Document document = new Document(
                stableId("order-" + order.getOrderid()),
                content.toString(),
                Map.of(
                        "type", "order",
                        "orderId", order.getOrderid(),
                        "customerName", order.getCustomerName(),
                        "email", order.getEmail(),
                        "status", order.getStatus()
                )
        );
        vectorStore.add(List.of(document));
    }
}
