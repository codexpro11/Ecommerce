# Kafka order indexing

Checkout reserves stock and saves an unpaid order. When the payment is confirmed (see `PAYMENTS.md`), the order is marked paid and an `order_outbox` row is saved in one database transaction. Unpaid and cancelled orders are never published. Checkout and payment do not contact Kafka or the vector store. A dispatcher publishes pending rows every second; failures remain pending with exponential backoff capped at 60 seconds. A crash after publication but before marking the row can deliver duplicates, so indexing uses stable UUID document IDs and replaces old documents by their existing metadata filters.

The `orders.placed.v1` topic contains JSON with `eventId`, `schemaVersion`, `orderId`, and `occurredAt`. Customer information stays in the database. The `order-search-indexer` consumer reloads committed order and product data, including current stock, then updates the vector store. Chatbot search is eventually consistent. Existing orders are not backfilled. Product-management indexing is unchanged.

## Run locally

From `productSite`, start the broker (requires Docker Desktop running with Linux containers):

```sh
docker compose up -d kafka
docker compose ps kafka
docker compose exec kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka:9092 --list
```

Keep the application's existing database and AI/vector-store environment settings. Run the backend with Java 21:

```sh
# Windows
.\mvnw.cmd spring-boot:run
# Linux/macOS
./mvnw spring-boot:run
```

The application creates the event topic and dead-letter topic, each with one partition, replication factor one, seven-day retention, and a 1 GiB limit per partition. Kafka data and cluster identity persist in the Compose volume. Do not delete this volume if you need retained events. The 1 GiB limits are retention targets, not a hard limit on total disk usage; segments, internal topics, and temporary data also occupy disk.

The host connection defaults to `localhost:9092`, published only on loopback. Containers on the Compose network use `kafka:9092`. This project setup does not deploy or modify EC2.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `KAFKA_BOOTSTRAP_SERVERS` | `localhost:9092` | Broker address |
| `KAFKA_ORDER_TOPIC` | `orders.placed.v1` | Event topic; DLT is this name plus `.DLT` |
| `KAFKA_INDEXER_GROUP` | `order-search-indexer` | Consumer group |
| `KAFKA_DISPATCHER_ENABLED` | `true` | Enable pending-event publication |
| `KAFKA_OUTBOX_DELAY_MS` | `1000` | Delay between dispatcher polls |

## Failure recovery

Broker outages do not prevent checkout. Pending outbox rows retry when Kafka becomes available. Topic initialization is retried every 30 seconds if the broker was absent at application startup. Indexing failures retry three times with a two-second pause; after those attempts the original event is sent to `orders.placed.v1.DLT`. If DLT publication fails, the original record remains eligible for retry. Outbox publication means broker receipt, not successful indexing. Published outbox rows are retained; periodic cleanup can be added separately.

Inspect pending events without customer details:

```sql
SELECT event_id, order_id, created_at, attempts, next_attempt_at, last_failure
FROM order_outbox WHERE published_at IS NULL ORDER BY created_at;
```

Inspect dead-letter messages:

```sh
docker compose exec kafka /opt/kafka/bin/kafka-console-consumer.sh \
  --bootstrap-server kafka:9092 --topic orders.placed.v1.DLT --from-beginning
```

After fixing the indexing issue, replay only the selected JSON event. Start the producer below, paste the `orderId`, a TAB, and the original JSON on one line, then end input. This preserves the order ID as the Kafka key and does not reset the consumer group's offsets:

```sh
docker compose exec kafka /opt/kafka/bin/kafka-console-producer.sh \
  --bootstrap-server kafka:9092 --topic orders.placed.v1 \
  --property parse.key=true
```

## Verification

```sh
.\mvnw.cmd test
```

Tests start an embedded Kafka broker and use H2 with a mocked vector store. They check transactional rollback, pending-event retention after publication failure, successful recovery, JSON delivery, current stock indexing, stable document IDs, indexing retries, and DLT publication failure. They require neither Docker nor paid AI services. Actual Qdrant connectivity and embedding quality depend on the application's external service configuration.
