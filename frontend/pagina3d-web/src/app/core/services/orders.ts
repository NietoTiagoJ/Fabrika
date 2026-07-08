import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';

export interface PaginatedResponse<T> {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results: T[];
}

export type ApiListResponse<T> = T[] | PaginatedResponse<T>;

export type OrderExtraType = 'shipping' | 'tax' | 'fee' | 'discount' | 'other' | string;
export type OrderExtraCalculationType = 'fixed' | 'percentage' | string;

export interface OrderItem {
  id: number;
  order: number;

  item_type: string;
  status: string;
  priority: string;

  name: string;
  description?: string;

  product?: number | null;
  product_name?: string;
  product_sku?: string;

  product_variant?: number | null;
  product_variant_name?: string;

  bom?: number | null;
  bom_name?: string;

  service_name?: string;
  service_category?: string;

  file?: number | null;
  file_url?: string;
  inventory?: number | null;
  inventory_name?: string;
  inventory_sku?: string;

  image?: string;
  image_url?: string;
  main_image?: string;
  main_image_url?: string;
  thumbnail?: string;
  thumbnail_url?: string;
  preview_url?: string;

  quantity: string;
  unit_price: string;
  total_price: string;

  estimated_cost?: string;
  real_cost?: string;
  estimated_profit?: string;
  real_profit?: string;

  estimated_weight_g?: string;
  estimated_time_h?: string;

  requires_production: boolean;
  requires_design?: boolean;
  requires_postprocess?: boolean;

  due_date?: string | null;
  notes?: string;
  internal_notes?: string;
  active?: boolean;
  idempotency_key?: string | null;
  is_overdue?: boolean;

  production_count?: number;
  production_status?: string;
  production_progress?: number;

  created_at?: string;
  updated_at?: string;
}

export interface OrderExtra {
  id: number;
  order: number;
  type: OrderExtraType;
  name: string;
  calculation_type: OrderExtraCalculationType;
  percentage: string;
  amount: string;
  computed_amount?: string;
  base_amount?: string;
  active: boolean;
  notes?: string;
  created_by?: number | null;
  created_by_username?: string;
  idempotency_key?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface OrderPayment {
  id: number;
  order: number;
  idempotency_key?: string | null;
  amount: string;
  payment_date: string;
  payment_method: string;
  notes?: string;
  created_by?: number | null;
  created_by_username?: string;
  created_at: string;
  financial_movement_id?: number | null;
}

export interface OrderStatusHistory {
  id: number;
  order: number;
  previous_status: string;
  new_status: string;
  notes?: string;
  created_by?: number | null;
  created_by_username?: string;
  created_at: string;
}

export interface OrderAttachment {
  id: number;
  order: number;
  file: string;
  file_url?: string;
  description?: string;
  uploaded_by?: number | null;
  uploaded_by_username?: string;
  uploaded_at: string;
}

export interface CreateOrderAttachmentPayload {
  order: number;
  file: File;
  description?: string;
}

export interface OrderProductionSummary {
  id: number;
  code: string;
  status: string;
  origin_type: string;
  progress_percent: string | number;
  is_overdue: boolean;
  quantity_planned: string;
  quantity_completed: string;
  quantity_failed: string;
  order_item: number | null;
  product: number | null;
  product_name: string;
  bom: number | null;
  bom_name: string;
  has_failures: boolean;
  active_job_name: string;
  active_job_status: string;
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
  extras?: OrderExtra[];
  payments: OrderPayment[];
  status_history: OrderStatusHistory[];
  attachments: OrderAttachment[];

  estimated_cost?: string;
  real_cost?: string;
  subtotal_amount?: string;
  extras_total?: string;
  shipping_total?: string;
  tax_total?: string;
  fee_total?: string;
  discount_total?: string;
  shipping_amount?: string;
  tax_amount?: string;
  final_price: string;
  paid_amount: string;
  pending_amount: string;
  estimated_profit: string;
  real_profit: string;

  due_date: string | null;
  approved_at?: string | null;
  ready_at?: string | null;
  delivered_at?: string | null;
  cancelled_at?: string | null;

  is_overdue: boolean;
  progress_percent: number;

  production_queues?: OrderProductionSummary[];
  production_count?: number;
  production_status?: string;
  production_progress?: string | number;
  production_code?: string;
  production_has_failures?: boolean;
  production_ready?: boolean;

  can_approve?: boolean;
  can_send_to_production?: boolean;
  can_mark_ready?: boolean;
  can_deliver?: boolean;
  can_cancel?: boolean;

  notes: string;
  internal_notes: string;
  active?: boolean;
  created_by?: number | null;
  idempotency_key?: string | null;

  created_at: string;
  updated_at: string;
}

export interface CreateOrderPayload {
  client: number;
  quote?: number | null;
  status?: string;
  priority?: string;
  sale_type?: string;
  due_date?: string | null;
  notes?: string;
  internal_notes?: string;
  idempotency_key?: string | null;
}

export interface CreateOrderItemPayload {
  order: number;
  item_type?: string;
  status?: string;
  priority?: string;
  name: string;
  description?: string;
  product?: number | null;
  product_variant?: number | null;
  bom?: number | null;
  service_name?: string;
  service_category?: string;
  file?: number | null;
  inventory?: number | null;
  quantity?: string | number;
  unit_price?: string | number;
  estimated_cost?: string | number;
  real_cost?: string | number;
  estimated_weight_g?: string | number;
  estimated_time_h?: string | number;
  requires_production?: boolean;
  requires_design?: boolean;
  requires_postprocess?: boolean;
  due_date?: string | null;
  notes?: string;
  internal_notes?: string;
  active?: boolean;
  idempotency_key?: string | null;
}

export interface CreateOrderExtraPayload {
  order: number;
  type: OrderExtraType;
  name: string;
  calculation_type: OrderExtraCalculationType;
  percentage?: string | number;
  amount?: string | number;
  active?: boolean;
  notes?: string;
  idempotency_key?: string | null;
}

export type UpdateOrderExtraPayload = Partial<Omit<CreateOrderExtraPayload, 'order'>> & {
  order?: number;
};

export interface OrderExtraMutationResponse {
  success: boolean;
  idempotent?: boolean;
  detail?: string;
  extra?: OrderExtra;
  order: Order;
}

export interface RegisterPaymentPayload {
  amount: string | number;
  payment_date?: string;
  payment_method?: string;
  notes?: string;
  idempotency_key?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class OrdersService {
  private apiUrl = `${environment.apiUrl}/orders/`;

  constructor(
    private http: HttpClient,
  ) {}

  getOrders(): Observable<Order[]> {
    return this.http
      .get<ApiListResponse<Order>>(this.apiUrl)
      .pipe(map((response: ApiListResponse<Order>) => this.normalizeList<Order>(response)));
  }

  getOrder(id: number): Observable<Order> {
    return this.http.get<Order>(`${this.apiUrl}${id}/`);
  }

  createOrder(payload: CreateOrderPayload): Observable<Order> {
    return this.http.post<Order>(this.apiUrl, payload);
  }

  updateOrder(id: number, payload: Partial<CreateOrderPayload> | Record<string, unknown>): Observable<Order> {
    return this.http.patch<Order>(`${this.apiUrl}${id}/`, payload);
  }

  updateOrderStatus(id: number, status: string): Observable<Order> {
    return this.updateOrder(id, { status });
  }

  approveOrder(id: number): Observable<{ success: boolean; order: Order }> {
    return this.http.post<{ success: boolean; order: Order }>(`${this.apiUrl}${id}/approve/`, {});
  }

  sendToProduction(id: number): Observable<{ success: boolean; order: Order; created_queues?: number }> {
    return this.http.post<{ success: boolean; order: Order; created_queues?: number }>(`${this.apiUrl}${id}/send-to-production/`, {});
  }

  markReady(id: number): Observable<{ success: boolean; order: Order }> {
    return this.http.post<{ success: boolean; order: Order }>(`${this.apiUrl}${id}/mark-ready/`, {});
  }

  markDelivered(id: number): Observable<{ success: boolean; order: Order }> {
    return this.http.post<{ success: boolean; order: Order }>(`${this.apiUrl}${id}/mark-delivered/`, {});
  }

  cancelOrder(id: number): Observable<{ success: boolean; order: Order }> {
    return this.http.post<{ success: boolean; order: Order }>(`${this.apiUrl}${id}/cancel/`, {});
  }

  registerPayment(id: number, payload: RegisterPaymentPayload): Observable<unknown> {
    return this.http.post(`${this.apiUrl}${id}/register-payment/`, payload);
  }

  getItems(): Observable<OrderItem[]> {
    return this.http
      .get<ApiListResponse<OrderItem>>(`${this.apiUrl}items/`)
      .pipe(map((response: ApiListResponse<OrderItem>) => this.normalizeList<OrderItem>(response)));
  }

  createItem(payload: CreateOrderItemPayload): Observable<OrderItem> {
    return this.http.post<OrderItem>(`${this.apiUrl}items/`, payload);
  }

  updateItem(id: number, payload: Partial<CreateOrderItemPayload>): Observable<OrderItem> {
    return this.http.patch<OrderItem>(`${this.apiUrl}items/${id}/`, payload);
  }

  deleteItem(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}items/${id}/`);
  }

  uploadAttachment(payload: CreateOrderAttachmentPayload): Observable<OrderAttachment> {
    const formData = new FormData();

    formData.append('order', String(payload.order));
    formData.append('file', payload.file);

    if (payload.description) {
      formData.append('description', payload.description);
    }

    return this.http.post<OrderAttachment>(`${this.apiUrl}attachments/`, formData);
  }

  deleteAttachment(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}attachments/${id}/`);
  }

  createExtra(payload: CreateOrderExtraPayload): Observable<OrderExtraMutationResponse> {
    return this.http.post<OrderExtraMutationResponse>(`${this.apiUrl}extras/`, payload);
  }

  updateExtra(id: number, payload: UpdateOrderExtraPayload): Observable<OrderExtraMutationResponse> {
    return this.http.patch<OrderExtraMutationResponse>(`${this.apiUrl}extras/${id}/`, payload);
  }

  deleteExtra(id: number): Observable<OrderExtraMutationResponse> {
    return this.http.delete<OrderExtraMutationResponse>(`${this.apiUrl}extras/${id}/`);
  }

  private normalizeList<T>(value: ApiListResponse<T> | T[] | { results?: T[] } | null | undefined): T[] {
    if (Array.isArray(value)) {
      return value;
    }

    if (value?.results && Array.isArray(value.results)) {
      return value.results;
    }

    return [];
  }
}
