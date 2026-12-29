package com.yolo.productSite.kafka;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface OrderOutboxRepository extends JpaRepository<OrderOutbox, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from OrderOutbox e where e.publishedAt is null and e.nextAttemptAt <= :now order by e.createdAt, e.eventId")
    List<OrderOutbox> pending(@Param("now") Instant now, Pageable pageable);
}
