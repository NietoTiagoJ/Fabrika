import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';

export type EntityType = 'person' | 'company';
export type DocumentType = 'dni' | 'cuit';
export type ClientType = 'final_consumer' | 'reseller' | 'business';
export type PriceListType = 'general' | 'reseller' | 'wholesale';
export type SaleType = 'cash' | 'deposit' | 'account' | 'consignment' | string;
export type ContactRole =
  | 'owner'
  | 'purchasing'
  | 'administration'
  | 'billing'
  | 'technical'
  | 'production'
  | 'other';

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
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

export interface Client extends ClientCreate {
  id: number;
  company: number;

  full_name_display?: string;
  entity_type_label?: string;
  document_type_label?: string;
  client_type_label?: string;
  default_sale_type_label?: string;
  price_list_type_label?: string;

  total_orders?: number;
  total_quotes?: number;
  total_billed?: string | number;
  total_paid?: string | number;
  total_pending?: string | number;
  last_order_date?: string | null;
  last_quote_date?: string | null;
  has_pending_debt?: boolean;
  has_overdue_debt?: boolean;
  is_risk?: boolean;
  primary_contact?: ClientContact | null;

  created_at: string;
  updated_at: string;
}

export interface ClientFilters {
  search?: string;
  active?: boolean | null;
  entity_type?: EntityType | '';
  document_type?: DocumentType | '';
  client_type?: ClientType | '';
  default_sale_type?: string;
  price_list_type?: PriceListType | '';
  city?: string;
  province?: string;
  has_pending_debt?: boolean | null;
  risk?: boolean | null;
  ordering?: string;
}

export interface ClientStats {
  total_clients: number;
  active_clients: number;
  inactive_clients: number;
  new_this_month: number;
  persons: number;
  companies: number;
  final_consumers: number;
  resellers: number;
  business_clients: number;
  clients_with_pending_debt: number;
  clients_with_overdue_debt: number;
  total_pending: string | number;
  overdue_pending: string | number;
  quotes_total: number;
  orders_total: number;
}

export interface ClientSummary {
  total_orders: number;
  total_quotes: number;
  approved_quotes: number;
  rejected_quotes: number;
  conversion_rate: string | number;
  active_orders: number;
  delivered_orders: number;
  overdue_orders?: number;
  total_billed: string | number;
  total_paid: string | number;
  total_pending: string | number;
  total_real_profit: string | number;
  last_order_date?: string | null;
  last_quote_date?: string | null;
}

export interface ClientProfileQuote {
  id: number;
  quote_number: string;
  status: string;
  final_price: string | number;
  expected_profit: string | number;
  created_at: string;
  valid_until: string | null;
}

export interface ClientProfileOrder {
  id: number;
  order_number: string;
  status: string;
  payment_status: string;
  priority: string;
  final_price: string | number;
  paid_amount: string | number;
  pending_amount: string | number;
  estimated_profit: string | number;
  real_profit: string | number;
  progress_percent: number;
  is_overdue: boolean;
  due_date: string | null;
  created_at: string;
  delivered_at: string | null;
}

export interface ClientTimelineItem {
  type: 'quote' | 'order' | 'finance' | string;
  label: string;
  title: string;
  status: string;
  amount: string | number | null;
  date: string;
  object_id: number;
}

export interface ClientContactCreate {
  name: string;
  role: ContactRole;
  email: string;
  phone: string;
  whatsapp: string;
  is_primary: boolean;
  notes: string;
  active: boolean;
}

export interface ClientContact extends ClientContactCreate {
  id: number;
  company: number;
  client: number;
  role_label?: string;
  created_at: string;
  updated_at: string;
}

export interface ClientProfile extends Client {
  summary: ClientSummary;
  contacts: ClientContact[];
  quotes: ClientProfileQuote[];
  orders: ClientProfileOrder[];
  timeline: ClientTimelineItem[];
}

@Injectable({
  providedIn: 'root'
})
export class ClientsService {
  private apiUrl = `${environment.apiUrl}/clients`;

  constructor(private http: HttpClient) {}

  getClients(filters: ClientFilters = {}): Observable<Client[]> {
    return this.http
      .get<Client[] | PaginatedResponse<Client>>(`${this.apiUrl}/`, {
        params: this.buildParams(filters),
      })
      .pipe(map((response) => this.asArray(response)));
  }

  getClient(id: number): Observable<Client> {
    return this.http.get<Client>(`${this.apiUrl}/${id}/`);
  }

  getClientProfile(id: number): Observable<ClientProfile> {
    return this.http.get<ClientProfile>(`${this.apiUrl}/${id}/profile/`);
  }

  createClient(data: ClientCreate): Observable<Client> {
    return this.http.post<Client>(`${this.apiUrl}/`, data);
  }

  updateClient(id: number, data: Partial<ClientCreate>): Observable<Client> {
    return this.http.patch<Client>(`${this.apiUrl}/${id}/`, data);
  }

  activateClient(id: number): Observable<Client> {
    return this.http.post<Client>(`${this.apiUrl}/${id}/activate/`, {});
  }

  deactivateClient(id: number): Observable<Client> {
    return this.http.post<Client>(`${this.apiUrl}/${id}/deactivate/`, {});
  }

  getStats(): Observable<ClientStats> {
    return this.http.get<ClientStats>(`${this.apiUrl}/stats/`);
  }

  getRiskClients(): Observable<Client[]> {
    return this.http
      .get<Client[] | PaginatedResponse<Client>>(`${this.apiUrl}/risk/`)
      .pipe(map((response) => this.asArray(response)));
  }

  getTimeline(clientId: number): Observable<ClientTimelineItem[]> {
    return this.http.get<ClientTimelineItem[]>(`${this.apiUrl}/${clientId}/timeline/`);
  }

  getContacts(clientId: number): Observable<ClientContact[]> {
    return this.http
      .get<ClientContact[] | PaginatedResponse<ClientContact>>(`${this.apiUrl}/${clientId}/contacts/`)
      .pipe(map((response) => this.asArray(response)));
  }

  createContact(clientId: number, data: ClientContactCreate): Observable<ClientContact> {
    return this.http.post<ClientContact>(`${this.apiUrl}/${clientId}/contacts/`, data);
  }

  updateContact(
    clientId: number,
    contactId: number,
    data: Partial<ClientContactCreate>
  ): Observable<ClientContact> {
    return this.http.patch<ClientContact>(`${this.apiUrl}/${clientId}/contacts/${contactId}/`, data);
  }

  deleteContact(clientId: number, contactId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${clientId}/contacts/${contactId}/`);
  }

  private buildParams(filters: ClientFilters): HttpParams {
    let params = new HttpParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') {
        return;
      }

      params = params.set(key, String(value));
    });

    return params;
  }

  private asArray<T>(response: T[] | PaginatedResponse<T>): T[] {
    if (Array.isArray(response)) {
      return response;
    }

    return response.results || [];
  }
}
