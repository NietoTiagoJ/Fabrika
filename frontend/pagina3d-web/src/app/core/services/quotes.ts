import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, switchMap } from 'rxjs';

import { environment } from '../../../environments/environment';

export interface PaginatedResponse<T> {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results: T[];
}

export type ApiListResponse<T> = T[] | PaginatedResponse<T>;

export type QuoteExtraType = 'shipping' | 'tax' | 'fee' | 'discount' | 'other' | string;
export type QuoteExtraCalculationType = 'fixed' | 'percentage' | string;

export interface ClientOption {
  id: number;
  name?: string;
  business_name?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  default_sale_type?: string;
  price_list_type?: string;
  price_list?: string;
  active?: boolean;
}

export interface FileOption {
  id: number;
  name: string;
  file?: string;
  file_url?: string;
  active?: boolean;
}

export interface MaterialOption {
  id: number;
  name: string;
  sku?: string;
  color?: string;
  unit?: string;
  item_kind?: string;
  current_quantity?: string | number;
  cost_per_unit?: string | number;
  active?: boolean;
}

export interface PrinterOption {
  id: number;
  name: string;
  model?: string;
  status?: string;
  machine_cost_per_hour?: string | number;
  maintenance_cost_per_hour?: string | number;
  labor_cost_per_hour?: string | number;
  active?: boolean;
}

export interface QuoteExtra {
  id: number;
  quote: number;
  type: QuoteExtraType;
  name: string;
  calculation_type: QuoteExtraCalculationType;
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

export interface QuoteAttachment {
  id: number;
  quote: number;
  file: string;
  file_url?: string;
  description?: string;
  uploaded_by?: number | null;
  uploaded_by_username?: string;
  uploaded_at: string;
}

export interface CreateQuoteAttachmentPayload {
  quote: number;
  file: File;
  description?: string;
}

export interface Quote {
  id: number;
  quote_number: string;
  company: number;
  client: number;
  client_name?: string;
  client_email?: string;
  client_phone?: string;
  file?: number | null;
  file_name?: string;
  material?: number | null;
  material_name?: string;
  material_sku?: string;
  printer?: number | null;
  printer_name?: string;
  status: string;
  quantity: string | number;
  weight_g: string | number;
  print_time_h: string | number;
  labor_time_h: string | number;
  labor_mode?: string;
  material_cost: string;
  electricity_cost: string;
  machine_cost: string;
  maintenance_cost: string;
  labor_cost: string;
  packaging_quantity?: string | number;
  packaging_cost: string;
  extra_cost: string;
  total_cost: string;
  pricing_method: string;
  margin_percent: string | number;
  cost_multiplier: string | number;
  multiplier_preset: string;
  manual_price: string | number;
  subtotal_amount?: string;
  extras_total?: string;
  shipping_total?: string;
  tax_total?: string;
  fee_total?: string;
  discount_total?: string;
  final_price: string;
  expected_profit: string;
  deposit_required: string;
  valid_until?: string | null;
  sent_at?: string | null;
  approved_at?: string | null;
  rejected_at?: string | null;
  converted_at?: string | null;
  is_expired?: boolean;
  notes?: string;
  internal_notes?: string;
  active?: boolean;
  extras?: QuoteExtra[];
  attachments?: QuoteAttachment[];
  created_at: string;
  updated_at: string;
}

export interface CreateQuotePayload {
  client: number;
  file?: number | null;
  material?: number | null;
  printer?: number | null;
  packaging?: number | null;
  quantity: number;
  weight_g: number;
  print_time_h: number;
  labor_time_h: number;
  pricing_method: string;
  margin_percent: number;
  cost_multiplier: number;
  multiplier_preset: string;
  manual_price: number;
  packaging_cost: number;
  extra_cost: number;
  deposit_required: number;
  notes?: string;
  internal_notes?: string;
}

export interface CreateQuoteExtraPayload {
  quote: number;
  type: QuoteExtraType;
  name: string;
  calculation_type: QuoteExtraCalculationType;
  percentage?: string | number;
  amount?: string | number;
  active?: boolean;
  notes?: string;
  idempotency_key?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class QuotesService {
  private apiUrl = `${environment.apiUrl}/quotes/`;

  constructor(private http: HttpClient) {}

  getQuotes(): Observable<Quote[]> {
    return this.http
      .get<ApiListResponse<Quote>>(this.apiUrl)
      .pipe(map((response) => this.normalizeList<Quote>(response)));
  }

  getQuote(id: number): Observable<Quote> {
    return this.http.get<Quote>(`${this.apiUrl}${id}/`);
  }

  createQuote(payload: CreateQuotePayload): Observable<Quote> {
    return this.http.post<Quote>(this.apiUrl, payload);
  }

  updateQuote(id: number, payload: Partial<CreateQuotePayload>): Observable<Quote> {
    return this.http.patch<Quote>(`${this.apiUrl}${id}/`, payload);
  }

  createConfirmedOrder(payload: CreateQuotePayload): Observable<unknown> {
    return this.createQuote(payload).pipe(
      switchMap((quote: Quote) => this.convertQuote(quote.id)),
    );
  }

  sendQuote(id: number): Observable<{ success: boolean; quote?: Quote }> {
    return this.http.post<{ success: boolean; quote?: Quote }>(`${this.apiUrl}${id}/send/`, {});
  }

  approveQuote(id: number): Observable<{ success: boolean; quote?: Quote }> {
    return this.http.post<{ success: boolean; quote?: Quote }>(`${this.apiUrl}${id}/approve/`, {});
  }

  rejectQuote(id: number): Observable<{ success: boolean; quote?: Quote }> {
    return this.http.post<{ success: boolean; quote?: Quote }>(`${this.apiUrl}${id}/reject/`, {});
  }

  convertQuote(id: number): Observable<unknown> {
    return this.http.post(`${this.apiUrl}${id}/convert/`, {});
  }

  createExtra(payload: CreateQuoteExtraPayload): Observable<QuoteExtra> {
    return this.http.post<QuoteExtra>(`${this.apiUrl}extras/`, payload);
  }

  updateExtra(id: number, payload: Partial<CreateQuoteExtraPayload>): Observable<QuoteExtra> {
    return this.http.patch<QuoteExtra>(`${this.apiUrl}extras/${id}/`, payload);
  }

  deleteExtra(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}extras/${id}/`);
  }

  createAttachment(payload: CreateQuoteAttachmentPayload): Observable<QuoteAttachment> {
    const formData = new FormData();
    formData.append('quote', String(payload.quote));
    formData.append('file', payload.file);

    if (payload.description) {
      formData.append('description', payload.description);
    }

    return this.http.post<QuoteAttachment>(`${this.apiUrl}attachments/`, formData);
  }

  deleteAttachment(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}attachments/${id}/`);
  }

  getClients(): Observable<ClientOption[]> {
    return this.http
      .get<ApiListResponse<ClientOption>>(`${environment.apiUrl}/clients/`)
      .pipe(map((response) => this.normalizeList<ClientOption>(response)));
  }

  getFiles(): Observable<FileOption[]> {
    return this.http
      .get<ApiListResponse<FileOption>>(`${environment.apiUrl}/files/`)
      .pipe(map((response) => this.normalizeList<FileOption>(response)));
  }

  getMaterials(): Observable<MaterialOption[]> {
    return this.http
      .get<ApiListResponse<MaterialOption>>(`${environment.apiUrl}/inventory/`)
      .pipe(map((response) => this.normalizeList<MaterialOption>(response)));
  }

  getPrinters(): Observable<PrinterOption[]> {
    return this.http
      .get<ApiListResponse<PrinterOption>>(`${environment.apiUrl}/printers/`)
      .pipe(map((response) => this.normalizeList<PrinterOption>(response)));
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
