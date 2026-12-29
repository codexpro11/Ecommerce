package com.yolo.productSite.storefront;

import java.util.List;

/** Best sellers of all time, and of the last 30 days. Most sold first. */
public record BestSellersResponse(List<ProductSales> allTime, List<ProductSales> recent) {
}
