package com.yolo.productSite.storefront;

import com.yolo.productSite.model.product;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

// PostgreSQL only reads the description column inside a transaction
@Transactional(readOnly = true)
public interface StorefrontRepo extends Repository<product, Integer> {

    @Query("""
            SELECT new com.yolo.productSite.storefront.ProductSummary(
                p.id, p.productName, p.price, p.stockQuantity, p.category, p.releaseDate,
                p.productAvailable, p.description, p.imageName, p.brand)
            FROM product p
            ORDER BY p.id""")
    List<ProductSummary> findSummaries();

    @Query("""
            SELECT new com.yolo.productSite.storefront.ProductSales(oi.p.id, SUM(oi.Quantity))
            FROM OrderItem oi
            WHERE oi.order.status NOT IN :unsold AND oi.order.orderDate >= :since
            GROUP BY oi.p.id
            HAVING SUM(oi.Quantity) > 0
            ORDER BY SUM(oi.Quantity) DESC, oi.p.id""")
    List<ProductSales> findBestSellers(@Param("unsold") Collection<String> unsoldStatuses,
                                       @Param("since") LocalDate since,
                                       Limit limit);

    @Query("SELECT o.email FROM Order o WHERE o.orderid = :orderId")
    Optional<String> findOrderEmail(@Param("orderId") String orderId);
}
