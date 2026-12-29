package com.yolo.productSite.storefront;

import com.fasterxml.jackson.annotation.JsonFormat;

import java.util.Date;

/** A product as the shop lists it: every field except the image bytes. */
public record ProductSummary(
        int id,
        String productName,
        int price,
        Integer stockQuantity,
        String category,
        @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd") Date releaseDate,
        boolean productAvailable,
        String description,
        String imageName,
        String brand
) {
}
