package com.yolo.productSite.Productrepo;

import com.yolo.productSite.model.Order;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface OrderRepo extends JpaRepository<Order,Long>
{
    /**
     * Find all orders with eager loading of order items and products
     * This prevents LazyInitializationException
     */
    @Query("SELECT DISTINCT o FROM Order o " +
            "LEFT JOIN FETCH o.orderitems oi " +
            "LEFT JOIN FETCH oi.p")
    List<Order> findAllWithItems();

    /**
     * Find order by order ID with eager loading
     */
    @Query("SELECT o FROM Order o " +
            "LEFT JOIN FETCH o.orderitems oi " +
            "LEFT JOIN FETCH oi.p " +
            "WHERE o.orderid = :orderId")
    Optional<Order> findByOrderidWithItems(String orderId);

    /**
     * Find orders by customer email with eager loading
     */
    @Query("SELECT DISTINCT o FROM Order o " +
            "LEFT JOIN FETCH o.orderitems oi " +
            "LEFT JOIN FETCH oi.p " +
            "WHERE o.email = :email")
    List<Order> findByEmailWithItems(String email);

    Optional<Order> findByOrderid(String orderId);

    /**
     * Load an order and lock its row until the transaction ends, so that a webhook,
     * the browser and the expiry check cannot settle the same order twice.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.orderid = :orderId")
    Optional<Order> findByOrderidForUpdate(String orderId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.gatewayOrderId = :gatewayOrderId")
    Optional<Order> findByGatewayOrderIdForUpdate(String gatewayOrderId);

    List<Order> findByStatusAndPaymentExpiresAtBefore(String status, Instant time);
}

