import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export interface OrderItem {
  id: number;
  item_type: string;
  status: string;
  priority: string;
  name: string;
  quantity: string;
  unit_price: string;
  total_price: string;
  requires_production: boolean;
}

export interface Order {
  id: number;
  order_number: string;

  company: number;
  client: number;
  client_name: string;
  client_email?: string;
  client_phone?: string;

  quote: number | null;
  quote_number: string | null;

  status: string;
  priority: string;
  sale_type: string;
  payment_status: string;

  items_count: number;
  items: OrderItem[];

  final_price: string;
  paid_amount: string;
  pending_amount: string;
  estimated_profit: string;
  real_profit: string;

  due_date: string | null;
  is_overdue: boolean;
  progress_percent: number;

  notes: string;
  internal_notes: string;

  created_at: string;
  updated_at: string;
}

@Injectable({
  providedIn: 'root'
})
export class OrdersService {
  private apiUrl = `${environment.apiUrl}/orders/`;

  constructor(
    private http: HttpClient
  ) {}

  getOrders(): Observable<Order[]> {
    return this.http.get<Order[]>(this.apiUrl);
  }

  getOrder(id: number): Observable<Order> {
    return this.http.get<Order>(`${this.apiUrl}${id}/`);
  }

  updateOrderStatus(id: number, status: string): Observable<Order> {
    return this.http.patch<Order>(
      `${this.apiUrl}${id}/`,
      { status }
    );
  }
}