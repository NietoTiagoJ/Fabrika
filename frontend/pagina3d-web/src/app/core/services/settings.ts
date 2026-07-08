import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export interface CompanySettings {
  id: number;
  company: number;
  display_name: string;
  legal_name: string;
  tax_id: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  city: string;
  province: string;
  country: string;
  logo: string | null;
  logo_url: string;
  language: string;
  timezone: string;
  default_currency: string;
  currency_symbol: string;
  electricity_cost_per_kwh: string;
  default_sale_type: string;
  default_price_list_type: string;
  default_quote_valid_days: number;
  default_quote_close_probability: number;
  auto_create_production_on_order: boolean;
  require_material_reservation_before_printing: boolean;
  require_quality_check_before_delivery: boolean;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DocumentSettings {
  id: number;
  company: number;
  quote_prefix: string;
  order_prefix: string;
  invoice_prefix: string;
  receipt_prefix: string;
  quote_title: string;
  order_title: string;
  quote_terms: string;
  footer_text: string;
  show_company_logo: boolean;
  show_client_tax_id: boolean;
  show_filament_brand_to_client: boolean;
  show_internal_costs: boolean;
  created_at: string;
  updated_at: string;
}

export interface CurrencySetting {
  id: number;
  company: number;
  name: string;
  code: string;
  symbol: string;
  exchange_rate: string;
  is_primary: boolean;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TaxSetting {
  id: number;
  company: number;
  name: string;
  rate: string;
  is_default: boolean;
  active: boolean;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface WarehouseSetting {
  id: number;
  company: number;
  name: string;
  location: string;
  is_default: boolean;
  active: boolean;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface IntegrationSetting {
  id: number;
  company: number;
  code: string;
  name: string;
  enabled: boolean;
  status: string;
  status_label: string;
  public_config: Record<string, unknown>;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreference {
  id: number;
  company: number;
  channel: string;
  channel_label: string;
  event: string;
  event_label: string;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface AutomationSetting {
  id: number;
  company: number;
  code: string;
  name: string;
  description: string;
  enabled: boolean;
  trigger: string;
  action: string;
  created_at: string;
  updated_at: string;
}

export interface SettingsUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  is_staff: boolean;
  role: string;
  full_name: string;
}

export interface SettingsOverview {
  company_settings: CompanySettings;
  document_settings: DocumentSettings;
  currencies: CurrencySetting[];
  taxes: TaxSetting[];
  warehouses: WarehouseSetting[];
  integrations: IntegrationSetting[];
  notification_preferences: NotificationPreference[];
  automations: AutomationSetting[];
  users: SettingsUser[];
}

export type SettingsDrawer =
  | 'none'
  | 'company'
  | 'documents'
  | 'currency'
  | 'tax'
  | 'warehouse'
  | 'integration'
  | 'notification'
  | 'automation';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private apiUrl = `${environment.apiUrl}/settings`;

  constructor(private http: HttpClient) {}

  getOverview(): Observable<SettingsOverview> {
    return this.http.get<SettingsOverview>(`${this.apiUrl}/`);
  }

  setupDefaults(): Observable<{ detail: string }> {
    return this.http.post<{ detail: string }>(`${this.apiUrl}/setup-defaults/`, {});
  }

  updateCompanySettings(data: Partial<CompanySettings>): Observable<CompanySettings> {
    return this.http.patch<CompanySettings>(`${this.apiUrl}/company/`, data);
  }

  updateDocumentSettings(data: Partial<DocumentSettings>): Observable<DocumentSettings> {
    return this.http.patch<DocumentSettings>(`${this.apiUrl}/documents/`, data);
  }

  createCurrency(data: Partial<CurrencySetting>): Observable<CurrencySetting> {
    return this.http.post<CurrencySetting>(`${this.apiUrl}/currencies/`, data);
  }

  updateCurrency(id: number, data: Partial<CurrencySetting>): Observable<CurrencySetting> {
    return this.http.patch<CurrencySetting>(`${this.apiUrl}/currencies/${id}/`, data);
  }

  deleteCurrency(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/currencies/${id}/`);
  }

  setPrimaryCurrency(id: number): Observable<CurrencySetting> {
    return this.http.post<CurrencySetting>(`${this.apiUrl}/currencies/${id}/set-primary/`, {});
  }

  createTax(data: Partial<TaxSetting>): Observable<TaxSetting> {
    return this.http.post<TaxSetting>(`${this.apiUrl}/taxes/`, data);
  }

  updateTax(id: number, data: Partial<TaxSetting>): Observable<TaxSetting> {
    return this.http.patch<TaxSetting>(`${this.apiUrl}/taxes/${id}/`, data);
  }

  deleteTax(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/taxes/${id}/`);
  }

  setDefaultTax(id: number): Observable<TaxSetting> {
    return this.http.post<TaxSetting>(`${this.apiUrl}/taxes/${id}/set-default/`, {});
  }

  createWarehouse(data: Partial<WarehouseSetting>): Observable<WarehouseSetting> {
    return this.http.post<WarehouseSetting>(`${this.apiUrl}/warehouses/`, data);
  }

  updateWarehouse(id: number, data: Partial<WarehouseSetting>): Observable<WarehouseSetting> {
    return this.http.patch<WarehouseSetting>(`${this.apiUrl}/warehouses/${id}/`, data);
  }

  deleteWarehouse(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/warehouses/${id}/`);
  }

  setDefaultWarehouse(id: number): Observable<WarehouseSetting> {
    return this.http.post<WarehouseSetting>(`${this.apiUrl}/warehouses/${id}/set-default/`, {});
  }

  updateIntegration(id: number, data: Partial<IntegrationSetting>): Observable<IntegrationSetting> {
    return this.http.patch<IntegrationSetting>(`${this.apiUrl}/integrations/${id}/`, data);
  }

  enableIntegration(id: number): Observable<IntegrationSetting> {
    return this.http.post<IntegrationSetting>(`${this.apiUrl}/integrations/${id}/enable/`, {});
  }

  disableIntegration(id: number): Observable<IntegrationSetting> {
    return this.http.post<IntegrationSetting>(`${this.apiUrl}/integrations/${id}/disable/`, {});
  }

  updateNotification(id: number, data: Partial<NotificationPreference>): Observable<NotificationPreference> {
    return this.http.patch<NotificationPreference>(`${this.apiUrl}/notifications/${id}/`, data);
  }

  toggleNotification(id: number): Observable<NotificationPreference> {
    return this.http.post<NotificationPreference>(`${this.apiUrl}/notifications/${id}/toggle/`, {});
  }

  updateAutomation(id: number, data: Partial<AutomationSetting>): Observable<AutomationSetting> {
    return this.http.patch<AutomationSetting>(`${this.apiUrl}/automations/${id}/`, data);
  }

  enableAutomation(id: number): Observable<AutomationSetting> {
    return this.http.post<AutomationSetting>(`${this.apiUrl}/automations/${id}/enable/`, {});
  }

  disableAutomation(id: number): Observable<AutomationSetting> {
    return this.http.post<AutomationSetting>(`${this.apiUrl}/automations/${id}/disable/`, {});
  }
}
