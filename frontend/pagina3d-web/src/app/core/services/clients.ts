import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export type EntityType = 'person' | 'company';
export type DocumentType = 'dni' | 'cuit';

export type ClientType =
  | 'final_consumer'
  | 'reseller'
  | 'business';

export type SaleType =
  | 'cash'
  | 'deposit'
  | 'account'
  | 'consignment';

export type PriceListType =
  | 'general'
  | 'reseller'
  | 'wholesale';

export interface Client {
  id: number;
  company: number;

  entity_type: EntityType;
  document_type: DocumentType;

  first_name: string;
  last_name: string;
  business_name: string;
  dni_cuit: string;

  email: string;
  phone: string;
  instagram: string;

  address: string;
  city: string;
  province: string;

  client_type: ClientType;
  default_sale_type: SaleType;
  price_list_type: PriceListType;

  notes: string;
  active: boolean;

  created_at: string;
  updated_at: string;
}

export interface ClientCreate {
  entity_type: EntityType;
  document_type: DocumentType;

  first_name: string;
  last_name: string;
  business_name: string;
  dni_cuit: string;

  email: string;
  phone: string;
  instagram: string;

  address: string;
  city: string;
  province: string;

  client_type: ClientType;
  default_sale_type: SaleType;
  price_list_type: PriceListType;

  notes: string;
  active: boolean;
}

export interface ClientProfileSummary {
  total_orders: number;
  total_quotes: number;
  approved_quotes: number;
  rejected_quotes: number;
  conversion_rate: number;
  active_orders: number;
  delivered_orders: number;
  total_billed: string;
  total_paid: string;
  total_pending: string;
  total_real_profit: string;
}

export interface ClientProfileQuote {
  id: number;
  quote_number: string;
  status: string;
  final_price: string;
  expected_profit: string;
  created_at: string;
  valid_until: string | null;
}

export interface ClientProfileOrder {
  id: number;
  order_number: string;
  status: string;
  payment_status: string;
  priority: string;
  final_price: string;
  paid_amount: string;
  pending_amount: string;
  estimated_profit: string;
  real_profit: string;
  progress_percent: number;
  is_overdue: boolean;
  due_date: string | null;
  created_at: string;
  delivered_at: string | null;
}

export interface ClientProfile extends Client {
  full_name_display: string;
  summary: ClientProfileSummary;
  quotes: ClientProfileQuote[];
  orders: ClientProfileOrder[];
}

@Injectable({
  providedIn: 'root'
})
export class ClientsService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getClients(): Observable<Client[]> {
    return this.http.get<Client[]>(`${this.apiUrl}/clients/`);
  }

  getClient(id: number): Observable<Client> {
    return this.http.get<Client>(`${this.apiUrl}/clients/${id}/`);
  }

  getClientProfile(id: number): Observable<ClientProfile> {
    return this.http.get<ClientProfile>(
      `${this.apiUrl}/clients/${id}/profile/`
    );
  }

  createClient(data: ClientCreate): Observable<Client> {
    return this.http.post<Client>(`${this.apiUrl}/clients/`, data);
  }

  updateClient(id: number, data: Partial<ClientCreate>): Observable<Client> {
    return this.http.patch<Client>(
      `${this.apiUrl}/clients/${id}/`,
      data
    );
  }
}