package com.yolo.productSite.storefront;

import com.yolo.productSite.model.OrderStatus;
import com.yolo.productSite.model.dto.OrderResponse;
import com.yolo.productSite.service.OrderService;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/** What the shop pages need on top of the existing product and order endpoints. */
@RestController
@RequestMapping("/api/storefront")
public class StorefrontController {

    private static final List<String> UNSOLD_STATUSES =
            List.of(OrderStatus.AWAITING_PAYMENT, OrderStatus.CANCELLED, OrderStatus.REFUND_DUE);
    private static final Limit BEST_SELLER_LIMIT = Limit.of(12);
    private static final int RECENT_DAYS = 30;
    private static final Pattern EMAIL = Pattern.compile("[^@\\s]+@[^@\\s]+\\.[^@\\s]+");
    private static final int MAX_EMAIL_LENGTH = 254;

    private final StorefrontRepo storefront;
    private final NewsletterRepo newsletter;
    private final OrderService orders;

    public StorefrontController(StorefrontRepo storefront, NewsletterRepo newsletter, OrderService orders) {
        this.storefront = storefront;
        this.newsletter = newsletter;
        this.orders = orders;
    }

    /** The product list without image bytes, which /api/products includes in full. */
    @GetMapping("/products")
    public List<ProductSummary> products() {
        return storefront.findSummaries();
    }

    @GetMapping("/best-sellers")
    public BestSellersResponse bestSellers() {
        return new BestSellersResponse(
                storefront.findBestSellers(UNSOLD_STATUSES, LocalDate.EPOCH, BEST_SELLER_LIMIT),
                storefront.findBestSellers(UNSOLD_STATUSES, LocalDate.now().minusDays(RECENT_DAYS), BEST_SELLER_LIMIT));
    }

    /**
     * One order, for a shopper who knows both its number and its email address. A wrong
     * number and a wrong email get the same answer, so this does not reveal which orders exist.
     */
    @PostMapping("/orders/lookup")
    public ResponseEntity<OrderResponse> lookUpOrder(@RequestBody OrderLookupRequest request) {
        if (request.orderId() == null || request.email() == null) {
            return ResponseEntity.badRequest().build();
        }
        String orderId = request.orderId().strip().toUpperCase(Locale.ROOT);
        String email = request.email().strip();
        return storefront.findOrderEmail(orderId)
                .filter(orderEmail -> orderEmail.strip().equalsIgnoreCase(email))
                .map(orderEmail -> ResponseEntity.ok(orders.getOrderById(orderId)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/newsletter")
    public ResponseEntity<Void> subscribe(@RequestBody NewsletterRequest request) {
        String email = request.email() == null ? "" : request.email().strip().toLowerCase(Locale.ROOT);
        if (email.length() > MAX_EMAIL_LENGTH || !EMAIL.matcher(email).matches()) {
            return ResponseEntity.badRequest().build();
        }
        if (!newsletter.existsById(email)) {
            newsletter.save(new NewsletterSubscriber(email, Instant.now()));
        }
        return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
    }
}
