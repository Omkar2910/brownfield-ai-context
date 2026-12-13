package com.ex.orders.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "orders")
public class Order {
    @Id
    private Long id;
    @Column(name = "status_code", nullable = false)
    private String status;
    @ManyToOne
    @JoinColumn(name = "customer_id")
    private Customer customer;
    private java.time.Instant createdAt;
    @Transient
    private String label;
}
