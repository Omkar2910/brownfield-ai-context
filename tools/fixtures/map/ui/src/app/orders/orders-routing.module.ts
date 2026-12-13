import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { OrderListComponent } from './order-list/order-list.component';
import { OrderViewComponent } from './order-view/order-view.component';
import { OrderResolver } from './order.resolver';
import { authGuard } from 'app/core/auth.guard';

const routes: Routes = [
  Shell.wrap([
    {
      path: '',
      canActivate: [authGuard],
      children: [
        { path: '', component: OrderListComponent },
        { path: ':orderId', component: OrderViewComponent, resolve: { order: OrderResolver } }
      ]
    }
  ])
];

@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class OrdersRoutingModule {}
