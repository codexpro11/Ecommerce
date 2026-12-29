package com.yolo.productSite.storefront;

/** Units sold for one product. Carries nothing about who bought it. */
public record ProductSales(int productId, long unitsSold) {
}
