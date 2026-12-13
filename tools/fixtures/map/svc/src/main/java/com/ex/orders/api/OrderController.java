package com.ex.orders.api;

import com.ex.orders.service.OrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping(OrderApiConstants.BASE)
@RequiredArgsConstructor
public class OrderController {
    private final OrderService orderService;

    @GetMapping
    @PreAuthorize("hasAuthority('READ_ORDER')")
    public Object list(@RequestParam("status") String status) {
        return orderService.findAll(status);
    }

    @GetMapping("/{id}")
    public Object one(@PathVariable Long id) {
        return load(id);
    }

    @PostMapping(value = "/{id}/cancel", consumes = "application/json")
    @PreAuthorize("hasAuthority('CANCEL_ORDER')")
    public Object cancel(@PathVariable("id") Long id) {
        return orderService.cancel(id);
    }

    private Object load(Long id) {
        return orderService.findOne(id);
    }
}
