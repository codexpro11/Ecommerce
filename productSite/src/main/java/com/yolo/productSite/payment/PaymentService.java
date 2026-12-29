package com.yolo.productSite.payment;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yolo.productSite.model.Order;
import com.yolo.productSite.model.OrderStatus;
import com.yolo.productSite.model.dto.OrderRequest;
import com.yolo.productSite.payment.dto.CheckoutResponse;
import com.yolo.productSite.payment.dto.PaymentStatusResponse;
import com.yolo.productSite.payment.dto.VerifyPaymentRequest;
import com.yolo.productSite.service.OrderService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * Takes an order from "awaiting payment" to "paid". Calls to the provider are made
 * here, outside database transactions, so a slow provider never holds stock rows locked.
 */
@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    private static final String CURRENCY = "INR";

    private final PaymentGateway gateway;
    private final OrderService orders;
    private final ObjectMapper json;
    private final Duration hold;

    public PaymentService(PaymentGateway gateway, OrderService orders, ObjectMapper json,
                          @Value("${payments.hold-minutes:30}") long holdMinutes) {
        this.gateway = gateway;
        this.orders = orders;
        this.json = json;
        this.hold = Duration.ofMinutes(holdMinutes);
    }

    public CheckoutResponse startCheckout(OrderRequest request) {
        if (!gateway.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Online payment is not set up yet");
        }
        Instant expiresAt = Instant.now().plus(hold);
        Order order = orders.createUnpaidOrder(request, expiresAt);
        try {
            String gatewayOrderId = gateway.createOrder(order.getOrderid(), order.getAmountInPaise(), CURRENCY);
            orders.attachGatewayOrder(order.getOrderid(), gatewayOrderId);
            return new CheckoutResponse(order.getOrderid(), gateway.publicKey(), gatewayOrderId,
                    order.getAmountInPaise(), CURRENCY, expiresAt);
        } catch (PaymentGatewayException e) {
            orders.cancelUnpaid(order.getOrderid());
            throw e;
        }
    }

    /**
     * Called by the browser after the customer pays. The signature proves the ids came
     * from the provider, and the provider is then asked whether the money was captured.
     */
    public PaymentStatusResponse verify(VerifyPaymentRequest request) {
        if (isBlank(request.orderId()) || isBlank(request.paymentId()) || isBlank(request.signature())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "orderId, paymentId and signature are required");
        }
        Order order = orders.findOrder(request.orderId());
        if (order.getGatewayOrderId() == null
                || !gateway.isValidCheckoutSignature(order.getGatewayOrderId(), request.paymentId(), request.signature())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment could not be verified");
        }
        try {
            recordIfCaptured(gateway.fetchPayment(request.paymentId()));
        } catch (PaymentGatewayException e) {
            // The payment is genuine but unconfirmed. The webhook or the scheduled check will settle it.
            log.warn("Could not confirm payment for order {} yet", order.getOrderid(), e);
        }
        return status(order.getOrderid());
    }

    public PaymentStatusResponse status(String orderId) {
        return new PaymentStatusResponse(orderId, orders.findOrder(orderId).getStatus());
    }

    /** Safe to receive more than once and in any order, which the provider warns can happen. */
    public void handleWebhook(byte[] rawBody, String signature) {
        if (!gateway.isValidWebhookSignature(rawBody, signature)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid signature");
        }
        try {
            JsonNode payment = json.readTree(rawBody).path("payload").path("payment").path("entity");
            if (payment.isObject()) {
                recordIfCaptured(json.treeToValue(payment, GatewayPayment.class));
            }
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unreadable webhook", e);
        }
    }

    /**
     * Settles orders whose payment window has passed. The provider is asked first, so
     * an order that was paid while its webhook got lost is confirmed, not cancelled.
     */
    @Scheduled(fixedDelayString = "${payments.expiry-check-ms:60000}", initialDelayString = "${payments.expiry-check-ms:60000}")
    public void settleExpiredOrders() {
        if (!gateway.isConfigured()) {
            return;
        }
        for (Order order : orders.findExpiredUnpaid(Instant.now())) {
            try {
                settle(order);
            } catch (RuntimeException e) {
                log.warn("Could not settle order {}, will retry", order.getOrderid(), e);
            }
        }
    }

    private void settle(Order order) {
        if (order.getGatewayOrderId() != null) {
            List<GatewayPayment> payments = gateway.fetchPayments(order.getGatewayOrderId());
            payments.forEach(this::recordIfCaptured);
            if (payments.stream().anyMatch(GatewayPayment::isAuthorized)) {
                return; // Money is reserved and about to be captured or released
            }
        }
        orders.cancelUnpaid(order.getOrderid());
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private void recordIfCaptured(GatewayPayment payment) {
        if (!payment.isCaptured()) {
            return;
        }
        String status = orders.recordPayment(payment.orderId(), payment.id(), payment.amount(), payment.currency());
        if (OrderStatus.REFUND_DUE.equals(status)) {
            log.error("Payment {} arrived after its order was cancelled and the items sold out. Refund it.", payment.id());
        }
    }
}
