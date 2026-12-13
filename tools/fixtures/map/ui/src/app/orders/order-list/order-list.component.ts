import { Component } from '@angular/core';
import { OrdersService } from '../orders.service';
@Component({ selector: 'ex-order-list', templateUrl: './order-list.component.html' })
export class OrderListComponent {
  constructor(private ordersService: OrdersService) {}
  load() { this.ordersService.getOrders('open').subscribe(); }
}
