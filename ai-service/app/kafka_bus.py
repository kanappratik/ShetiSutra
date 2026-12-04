from __future__ import annotations

import json
import logging
import os

from kafka import KafkaProducer

log = logging.getLogger("shetisutra.ai.kafka")


class EventPublisher:
    def __init__(self) -> None:
        self._bootstrap = os.getenv("KAFKA_BOOTSTRAP", "localhost:9092")
        self._producer: KafkaProducer | None = None

    def _get_producer(self) -> KafkaProducer | None:
        if self._producer is not None:
            return self._producer
        try:
            self._producer = KafkaProducer(
                bootstrap_servers=self._bootstrap,
                value_serializer=lambda v: json.dumps(v).encode("utf-8"),
                request_timeout_ms=2000,
                max_block_ms=2000,
            )
        except Exception as exc:
            log.info("Kafka unavailable (%s); continuing without event publish", exc)
            self._producer = None
        return self._producer

    def publish_disease(self, event: dict) -> bool:
        producer = self._get_producer()
        if producer is None:
            return False
        try:
            producer.send("disease.detected", value=event)
            producer.flush(timeout=1.5)
            return True
        except Exception as exc:
            log.info("Could not publish disease.detected event: %s", exc)
            return False
