package com.yolo.productSite.model;

/** Values of Order.status. Orders made before online payment existed have "placed". */
public final class OrderStatus {
    /** Stock is reserved while the customer pays. */
    public static final String AWAITING_PAYMENT = "awaiting_payment";
    /** The server has confirmed that the money was captured. */
    public static final String PAID = "paid";
    /** Not paid in time. Stock was returned. */
    public static final String CANCELLED = "cancelled";
    /** Paid after being cancelled, when the items were no longer in stock. */
    public static final String REFUND_DUE = "refund_due";

    private OrderStatus() {}
}
