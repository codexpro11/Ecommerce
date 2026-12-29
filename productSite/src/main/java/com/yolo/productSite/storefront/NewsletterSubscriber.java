package com.yolo.productSite.storefront;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Entity
@Table(name = "newsletter_subscribers")
@Getter
@NoArgsConstructor
public class NewsletterSubscriber {

    /** Lower case, so the same address cannot sign up twice. */
    @Id
    private String email;

    @Column(nullable = false)
    private Instant subscribedAt;

    public NewsletterSubscriber(String email, Instant subscribedAt) {
        this.email = email;
        this.subscribedAt = subscribedAt;
    }
}
