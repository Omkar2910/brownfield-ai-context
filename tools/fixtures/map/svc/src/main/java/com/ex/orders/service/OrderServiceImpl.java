package com.ex.orders.service;

import com.ex.orders.domain.OrderRepository;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

@Service
public class OrderServiceImpl implements OrderService {
    public static final String VOIDED_TOPIC = "orders.voided";
    private final OrderRepository orderRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;

    public OrderServiceImpl(OrderRepository orderRepository, KafkaTemplate<String, String> kafkaTemplate) {
        this.orderRepository = orderRepository; this.kafkaTemplate = kafkaTemplate;
    }
    public Object findAll(String status) { return orderRepository.findAll(); }
    public Object findOne(Long id) { return orderRepository.findById(id); }
    public Object cancel(Long id) {
        kafkaTemplate.send(VOIDED_TOPIC, String.valueOf(id)); // {braces in a comment}
        return "cancelled";
    }
}
