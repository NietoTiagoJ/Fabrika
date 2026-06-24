import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, switchMap } from 'rxjs';

import { environment } from '../../../environments/environment';

export interface Quote {
  id: number;
  quote_number: string;
  status: string;

  client_name?: string;
  file_name?: string;
  material_name?: string;
  printer_name?: string;

  quantity: number;
  weight_g: string;
  print_time_h: string;
  labor_time_h: string;

  material_cost: string;
  electricity_cost: string;
  machine_cost: string;
  maintenance_cost: string;
  labor_cost: string;
  packaging_cost: string;
  extra_cost: string;

  total_cost: string;
  final_price: string;
  expected_profit: string;

  pricing_method: string;
  margin_percent: string;
  cost_multiplier: string;
  multiplier_preset: string;
  manual_price: string;

  deposit_required: string;
  valid_until: string | null;
  notes: string;
  internal_notes?: string;

  company: number;
  client: number;
  file: number | null;
  material: number | null;
  printer: number | null;
  packaging: number | null;

  created_at?: string;
  updated_at?: string;
  is_expired?: boolean;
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

  notes: string;
  internal_notes?: string;
}

export interface ClientOption {
  id: number;
  first_name: string;
  last_name: string;
  business_name: string;
  email: string;
  phone: string;
  default_sale_type: string;
  price_list_type: string;
}

export interface FileOption {
  id: number;
  name: string;
  estimated_weight_g: string;
  estimated_time_h: string;
  active: boolean;
}

export interface MaterialOption {
  id: number;
  name: string;
  color: string;
  category: string;
  item_kind: string;
  current_quantity: string;
  cost_per_unit: string;
  active: boolean;
}

export interface PrinterOption {
  id: number;
  name: string;
  model: string;
  status: string;
  power_consumption_w: string;
  machine_cost_per_hour: string;
  maintenance_cost_per_hour: string;
  active: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class QuotesService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getQuotes(): Observable<Quote[]> {
    return this.http.get<Quote[]>(`${this.apiUrl}/quotes/`);
  }

  getQuote(id: number): Observable<Quote> {
    return this.http.get<Quote>(`${this.apiUrl}/quotes/${id}/`);
  }

  createQuote(payload: CreateQuotePayload): Observable<Quote> {
    return this.http.post<Quote>(`${this.apiUrl}/quotes/`, payload);
  }

  approveQuote(id: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/quotes/${id}/approve/`, {});
  }

  rejectQuote(id: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/quotes/${id}/reject/`, {});
  }

  sendQuote(id: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/quotes/${id}/send/`, {});
  }

  convertQuote(id: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/quotes/${id}/convert/`, {});
  }

  createConfirmedOrder(payload: CreateQuotePayload): Observable<any> {
    return this.createQuote(payload).pipe(
      switchMap((quote: Quote) =>
        this.approveQuote(quote.id).pipe(
          switchMap(() => this.convertQuote(quote.id))
        )
      )
    );
  }

  getClients(): Observable<ClientOption[]> {
    return this.http.get<ClientOption[]>(`${this.apiUrl}/clients/`);
  }

  getFiles(): Observable<FileOption[]> {
    return this.http.get<FileOption[]>(`${this.apiUrl}/files/files/`);
  }

  getMaterials(): Observable<MaterialOption[]> {
    return this.http.get<MaterialOption[]>(
      `${this.apiUrl}/inventory/items/?item_kind=consumable&active=true`
    );
  }

  getPrinters(): Observable<PrinterOption[]> {
    return this.http.get<PrinterOption[]>(`${this.apiUrl}/printers/`);
  }
}