import { Component } from '@angular/core';
import { OrdersService } from '../orders.service';
@Component({ selector: 'ex-order-view', templateUrl: './order-view.component.html' })
export class OrderViewComponent {
  constructor(private ordersService: OrdersService) {}
  cancel(id: string) { this.ordersService.cancel(id).subscribe(); }
  invoice(id: string) { return this.ordersService.getInvoice(id); }
}
