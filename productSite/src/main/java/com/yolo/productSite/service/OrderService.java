package com.yolo.productSite.service;

import com.yolo.productSite.Productrepo.OrderRepo;
import com.yolo.productSite.Productrepo.Productrepo;
import com.yolo.productSite.kafka.OrderOutbox;
import com.yolo.productSite.kafka.OrderOutboxRepository;
import com.yolo.productSite.model.Order;
import com.yolo.productSite.model.OrderItem;
import com.yolo.productSite.model.OrderStatus;
import com.yolo.productSite.model.dto.OrderItemRequest;
import com.yolo.productSite.model.dto.OrderItemResponse;
import com.yolo.productSite.model.dto.OrderRequest;
import com.yolo.productSite.model.dto.OrderResponse;
import com.yolo.productSite.model.product;
import jakarta.persistence.EntityManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class OrderService {
    private static final Logger log = LoggerFactory.getLogger(OrderService.class);
    private static final long MIN_AMOUNT_IN_PAISE = 100; // Razorpay's minimum

    @Autowired
    private Productrepo pr;

    @Autowired
    private OrderRepo or;

    @Autowired
    private OrderOutboxRepository outbox;

    @Autowired
    private EntityManager em;

    /**
     * Reserve stock and save the order as awaiting payment. The amount comes from the
     * product prices in the database, never from the browser.
     */
    @Transactional
    public Order createUnpaidOrder(OrderRequest request, Instant paymentExpiresAt) {
        validateItems(request);

        Order order = new Order();
        String orderId = "ORD-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        order.setOrderid(orderId);
        order.setCustomerName(request.customerName());
        order.setEmail(request.email());
        order.setStatus(OrderStatus.AWAITING_PAYMENT);
        order.setOrderDate(LocalDate.now());
        order.setPaymentExpiresAt(paymentExpiresAt);

        // Lock products in a fixed order so that two overlapping orders cannot deadlock
        List<OrderItemRequest> itemRequests = request.items().stream()
                .sorted(Comparator.comparingInt(OrderItemRequest::productId))
                .toList();
        BigDecimal total = BigDecimal.ZERO;
        for (OrderItemRequest itemRequest : itemRequests) {
            product p = pr.findByIdForUpdate(itemRequest.productId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));

            if (p.getStockQuantity() == null || p.getStockQuantity() < itemRequest.quantity()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Insufficient stock for " + p.getProductName());
            }
            p.setStockQuantity(p.getStockQuantity() - itemRequest.quantity());

            BigDecimal itemTotal = BigDecimal.valueOf(p.getPrice()).multiply(BigDecimal.valueOf(itemRequest.quantity()));
            total = total.add(itemTotal);
            order.addOrderItem(OrderItem.builder()
                    .p(p)
                    .Quantity(itemRequest.quantity())
                    .TotalPrice(itemTotal)
                    .build());
        }
        long amountInPaise = total.movePointRight(2).longValueExact();
        if (amountInPaise < MIN_AMOUNT_IN_PAISE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Order total must be at least ₹1");
        }
        order.setAmountInPaise(amountInPaise);
        return or.save(order);
    }

    @Transactional
    public void attachGatewayOrder(String orderId, String gatewayOrderId) {
        lockOrder(orderId).setGatewayOrderId(gatewayOrderId);
    }

    /**
     * Mark the order paid. Only call this for a payment the provider has confirmed as
     * captured. Repeated calls change nothing.
     *
     * @return the order's status afterwards, or null if the payment belongs to no order here
     */
    @Transactional
    public String recordPayment(String gatewayOrderId, String paymentId, long amountInPaise, String currency) {
        Order order = or.findByGatewayOrderIdForUpdate(gatewayOrderId).orElse(null);
        if (order == null) {
            log.warn("Payment {} does not belong to any order", paymentId);
            return null;
        }
        em.refresh(order); // It may have been loaded earlier in this request, before the row was locked
        if (!"INR".equals(currency) || order.getAmountInPaise() == null || order.getAmountInPaise() != amountInPaise) {
            log.error("Payment {} does not match the amount of order {}, not marking it paid", paymentId, order.getOrderid());
            return order.getStatus();
        }

        switch (order.getStatus()) {
            case OrderStatus.AWAITING_PAYMENT -> markPaid(order, paymentId);
            case OrderStatus.CANCELLED -> {
                // Paid just after the order expired: honour it if the items are still there
                if (takeStockAgain(order)) {
                    markPaid(order, paymentId);
                } else {
                    order.setGatewayPaymentId(paymentId);
                    order.setStatus(OrderStatus.REFUND_DUE);
                }
            }
            default -> { }
        }
        return order.getStatus();
    }

    /** Cancel an order that was not paid and return its stock. Does nothing once it is settled. */
    @Transactional
    public void cancelUnpaid(String orderId) {
        Order order = lockOrder(orderId);
        if (!OrderStatus.AWAITING_PAYMENT.equals(order.getStatus())) {
            return;
        }
        order.setStatus(OrderStatus.CANCELLED);
        for (OrderItem item : itemsInLockOrder(order)) {
            product p = lockProduct(item);
            p.setStockQuantity((p.getStockQuantity() == null ? 0 : p.getStockQuantity()) + item.getQuantity());
        }
    }

    @Transactional(readOnly = true)
    public Order findOrder(String orderId) {
        return or.findByOrderid(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
    }

    @Transactional(readOnly = true)
    public List<Order> findExpiredUnpaid(Instant now) {
        return or.findByStatusAndPaymentExpiresAtBefore(OrderStatus.AWAITING_PAYMENT, now);
    }

    private void markPaid(Order order, String paymentId) {
        order.setGatewayPaymentId(paymentId);
        order.setStatus(OrderStatus.PAID);
        // Persist indexing intent in the same transaction as the payment (see KAFKA.md)
        outbox.save(new OrderOutbox(order.getOrderid()));
    }

    private boolean takeStockAgain(Order order) {
        // Lock and total up first, so that nothing changes unless every item is available
        Map<product, Integer> needed = new LinkedHashMap<>();
        for (OrderItem item : itemsInLockOrder(order)) {
            needed.merge(lockProduct(item), item.getQuantity(), Integer::sum);
        }
        boolean available = needed.entrySet().stream().allMatch(e ->
                e.getKey().getStockQuantity() != null && e.getKey().getStockQuantity() >= e.getValue());
        if (available) {
            needed.forEach((p, quantity) -> p.setStockQuantity(p.getStockQuantity() - quantity));
        }
        return available;
    }

    private List<OrderItem> itemsInLockOrder(Order order) {
        return order.getOrderitems().stream()
                .sorted(Comparator.comparingInt((OrderItem item) -> item.getP().getId()))
                .toList();
    }

    private product lockProduct(OrderItem item) {
        product p = pr.findByIdForUpdate(item.getP().getId()).orElseThrow();
        // The order already loaded this product, so re-read the stock now that the row is locked
        em.refresh(p);
        return p;
    }

    private Order lockOrder(String orderId) {
        Order order = or.findByOrderidForUpdate(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        em.refresh(order); // It may have been loaded earlier in this request, before the row was locked
        return order;
    }

    private void validateItems(OrderRequest request) {
        if (request.items() == null || request.items().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Order has no items");
        }
        for (OrderItemRequest item : request.items()) {
            if (item == null || item.quantity() < 1) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Quantity must be at least 1");
            }
        }
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getAllOrdersResponse() {
        // Use custom query with eager loading to prevent LazyInitializationException
        List<Order> orders = or.findAllWithItems();
        List<OrderResponse> orderResponses = new ArrayList<>();

        for (Order order : orders) {
            List<OrderItemResponse> itemResponses = new ArrayList<>();

            for (OrderItem item : order.getOrderitems()) {
                OrderItemResponse orderItemResponse = new OrderItemResponse(
                        item.getP().getProductName(),
                        item.getQuantity(),
                        item.getTotalPrice()
                );
                itemResponses.add(orderItemResponse);
            }
            OrderResponse orderResponse = new OrderResponse(
                    order.getOrderid(),
                    order.getCustomerName(),
                    order.getEmail(),
                    order.getStatus(),
                    order.getOrderDate(),
                    itemResponses
            );
            orderResponses.add(orderResponse);
        }
        return orderResponses;
    }
    /**
     * Get order by order ID with all details
     */
    @Transactional(readOnly = true)
    public OrderResponse getOrderById(String orderId) {
        Order order = or.findByOrderidWithItems(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found: " + orderId));

        List<OrderItemResponse> itemResponses = new ArrayList<>();
        for (OrderItem item : order.getOrderitems()) {
            OrderItemResponse orderItemResponse = new OrderItemResponse(
                    item.getP().getProductName(),
                    item.getQuantity(),
                    item.getTotalPrice()
            );
            itemResponses.add(orderItemResponse);
        }
        return new OrderResponse(
                order.getOrderid(),
                order.getCustomerName(),
                order.getEmail(),
                order.getStatus(),
                order.getOrderDate(),
                itemResponses
        );
    }

    /**
     * Get orders by customer email
     */
    @Transactional(readOnly = true)
    public List<OrderResponse> getOrdersByEmail(String email) {
        List<Order> orders = or.findByEmailWithItems(email);
        List<OrderResponse> orderResponses = new ArrayList<>();

        for (Order order : orders) {
            List<OrderItemResponse> itemResponses = new ArrayList<>();

            for (OrderItem item : order.getOrderitems()) {
                OrderItemResponse orderItemResponse = new OrderItemResponse(
                        item.getP().getProductName(),
                        item.getQuantity(),
                        item.getTotalPrice()
                );
                itemResponses.add(orderItemResponse);
            }
            OrderResponse orderResponse = new OrderResponse(
                    order.getOrderid(),
                    order.getCustomerName(),
                    order.getEmail(),
                    order.getStatus(),
                    order.getOrderDate(),
                    itemResponses
            );
            orderResponses.add(orderResponse);
        }
        return orderResponses;
    }
}