import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class OrdersService {
  private http = inject(HttpClient);
  private readonly base = '/api/orders';

  getOrders(status: string) {
    return this.http.get<{ id: number }[]>(this.base, { params: new HttpParams().set('status', status) });
  }
  getOrder(id: string) {
    return this.http.get(`${this.base}/${id}`);
  }
  cancel(id: string) {
    return this.http.post('/api/orders/' + id + '/cancel', {});
  }
  getInvoice(id: string) {
    return this.http.get(`/invoices/${id}?full=true`);
  }
  report() {
    return this.http.get(`${environment.reportsUrl}/orders`);
  }
  search(url: string) {
    return this.http.get(url);
  }
}
