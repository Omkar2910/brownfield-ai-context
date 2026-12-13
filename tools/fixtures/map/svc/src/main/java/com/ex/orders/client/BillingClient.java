package com.ex.orders.client;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;
@FeignClient(name = "billing", path = "/api")
public interface BillingClient {
    @GetMapping("/invoices/{id}")
    Object invoice(@PathVariable("id") Long id);
}
