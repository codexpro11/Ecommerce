package com.yolo.productSite.controller;

import com.yolo.productSite.model.dto.OrderRequest;
import com.yolo.productSite.payment.PaymentGatewayAuthException;
import com.yolo.productSite.payment.PaymentGatewayException;
import com.yolo.productSite.payment.PaymentService;
import com.yolo.productSite.payment.dto.CheckoutResponse;
import com.yolo.productSite.payment.dto.PaymentStatusResponse;
import com.yolo.productSite.payment.dto.VerifyPaymentRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private static final Logger log = LoggerFactory.getLogger(PaymentController.class);

    private final PaymentService payments;

    public PaymentController(PaymentService payments) {
        this.payments = payments;
    }

    @PostMapping("/checkout")
    public ResponseEntity<CheckoutResponse> checkout(@RequestBody OrderRequest request) {
        return new ResponseEntity<>(payments.startCheckout(request), HttpStatus.CREATED);
    }

    @PostMapping("/verify")
    public PaymentStatusResponse verify(@RequestBody VerifyPaymentRequest request) {
        return payments.verify(request);
    }

    @GetMapping("/{orderId}")
    public PaymentStatusResponse status(@PathVariable String orderId) {
        return payments.status(orderId);
    }

    /** The body stays as raw bytes because the signature covers it exactly as sent. */
    @PostMapping("/webhook")
    public ResponseEntity<Void> webhook(@RequestBody byte[] body,
                                        @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature) {
        payments.handleWebhook(body, signature);
        return ResponseEntity.ok().build();
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> rejected(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("message", String.valueOf(e.getReason())));
    }

    @ExceptionHandler(PaymentGatewayAuthException.class)
    ResponseEntity<Map<String, String>> keysRejected(PaymentGatewayAuthException e) {
        log.error("Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET", e);
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("message", "Online payment is not set up correctly. Please try again later."));
    }

    @ExceptionHandler(PaymentGatewayException.class)
    ResponseEntity<Map<String, String>> gatewayFailed(PaymentGatewayException e) {
        log.error("Payment provider call failed", e);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("message", "Payment could not be started. Please try again."));
    }
}
