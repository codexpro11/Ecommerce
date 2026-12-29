package com.yolo.productSite.storefront;

import org.springframework.data.jpa.repository.JpaRepository;

public interface NewsletterRepo extends JpaRepository<NewsletterSubscriber, String> {
}
