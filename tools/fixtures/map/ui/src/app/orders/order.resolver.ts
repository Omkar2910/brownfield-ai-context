import { Injectable, inject } from '@angular/core';
import { OrdersService } from './orders.service';
@Injectable()
export class OrderResolver {
  private ordersService = inject(OrdersService);
  resolve(route: any) { return this.ordersService.getOrder(route.paramMap.get('orderId')); }
}
