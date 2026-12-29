package com.yolo.productSite.payment;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.ClientHttpRequestFactories;
import org.springframework.boot.web.client.ClientHttpRequestFactorySettings;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

@Component
public class RazorpayGateway implements PaymentGateway {

    private final String keyId;
    private final String keySecret;
    private final String webhookSecret;
    private final RestClient http;

    public RazorpayGateway(@Value("${razorpay.key-id:}") String keyId,
                           @Value("${razorpay.key-secret:}") String keySecret,
                           @Value("${razorpay.webhook-secret:}") String webhookSecret,
                           @Value("${razorpay.base-url:https://api.razorpay.com/v1}") String baseUrl) {
        this.keyId = keyId;
        this.keySecret = keySecret;
        this.webhookSecret = webhookSecret;
        this.http = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(ClientHttpRequestFactories.get(ClientHttpRequestFactorySettings.DEFAULTS
                        .withConnectTimeout(Duration.ofSeconds(5))
                        .withReadTimeout(Duration.ofSeconds(15))))
                .defaultHeaders(headers -> headers.setBasicAuth(keyId, keySecret))
                .build();
    }

    @Override
    public boolean isConfigured() {
        return !keyId.isBlank() && !keySecret.isBlank();
    }

    @Override
    public String publicKey() {
        return keyId;
    }

    @Override
    public String createOrder(String receipt, long amountInPaise, String currency) {
        RazorpayOrder order = call("create order", () -> http.post().uri("/orders")
                .body(Map.of("amount", amountInPaise, "currency", currency, "receipt", receipt))
                .retrieve().body(RazorpayOrder.class));
        return order.id();
    }

    @Override
    public GatewayPayment fetchPayment(String paymentId) {
        return call("fetch payment", () -> http.get().uri("/payments/{id}", paymentId)
                .retrieve().body(GatewayPayment.class));
    }

    @Override
    public List<GatewayPayment> fetchPayments(String gatewayOrderId) {
        return call("fetch order payments", () -> http.get().uri("/orders/{id}/payments", gatewayOrderId)
                .retrieve().body(PaymentList.class)).items();
    }

    @Override
    public boolean isValidCheckoutSignature(String gatewayOrderId, String paymentId, String signature) {
        return matches(keySecret, (gatewayOrderId + "|" + paymentId).getBytes(StandardCharsets.UTF_8), signature);
    }

    @Override
    public boolean isValidWebhookSignature(byte[] rawBody, String signature) {
        return matches(webhookSecret, rawBody, signature);
    }

    private static boolean matches(String secret, byte[] data, String signature) {
        if (secret.isBlank() || signature == null) {
            return false;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String expected = HexFormat.of().formatHex(mac.doFinal(data));
            // Constant-time comparison, so response times don't help anyone guess a signature
            return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
                    signature.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private static <T> T call(String action, Supplier<T> request) {
        T body;
        try {
            body = request.get();
        } catch (HttpClientErrorException.Unauthorized e) {
            throw new PaymentGatewayAuthException("Razorpay rejected the API keys, could not " + action, e);
        } catch (RestClientException e) {
            throw new PaymentGatewayException("Razorpay could not " + action, e);
        }
        if (body == null) {
            throw new PaymentGatewayException("Razorpay returned an empty response to " + action, null);
        }
        return body;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record RazorpayOrder(String id) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record PaymentList(List<GatewayPayment> items) {}
}
