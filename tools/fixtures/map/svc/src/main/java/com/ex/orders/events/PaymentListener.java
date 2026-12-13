package com.ex.orders.events;
import org.springframework.kafka.annotation.KafkaListener;
public class PaymentListener {
    @KafkaListener(topics = "payments.settled", groupId = "orders")
    public void onSettled(String msg) { }
}
