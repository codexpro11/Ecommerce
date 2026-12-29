package com.yolo.productSite.Productrepo;

import com.yolo.productSite.model.product;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Repository
public interface Productrepo extends JpaRepository<product, Integer>
{
    /**
     * Load a product and lock its row until the transaction ends, so that two
     * checkouts cannot both sell the last item.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM product p WHERE p.id = :id")
    Optional<product> findByIdForUpdate(@Param("id") int id);

    // PostgreSQL only reads the image and description columns inside a transaction
    @Transactional(readOnly = true)
    List<product> findByproductNameContaining(String keyword);
}
