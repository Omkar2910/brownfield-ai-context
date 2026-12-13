package com.ex.orders.service;
public interface OrderService {
    Object findAll(String status);
    Object findOne(Long id);
    Object cancel(Long id);
}
