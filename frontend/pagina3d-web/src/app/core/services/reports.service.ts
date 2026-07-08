import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/* =========================
   COMMON
========================= */

export interface ReportsPeriod {
  start_date: string;
  end_date: string;
}

export interface ReportsAlert {
  type: 'success' | 'info' | 'warning' | 'danger' | string;
  title: string;
  message: string;
  target: string;
}

export interface CountByField {
  [key: string]: string | number | null;
  count: number;
}

/* =========================
   DASHBOARD SUMMARY
========================= */

export interface ReportsSummary {
  sales: number;
  collected: number;
  pending_collection: number;
  gross_profit: number;
  gross_margin_percent: number;
  net_financial_result: number;
  orders: number;
  quotes: number;
  active_employees: number;
  monthly_payroll: number;
  low_stock: number;
  overdue_orders: number;
}

/* =========================
   SALES / QUOTES
========================= */

export interface ReportTopOrder {
  id: number;
  number: string;
  client: string;
  item_name: string;
  status: string;
  priority: string;
  priority_label: string;
  is_overdue: boolean;
  final_price: number;
  paid_amount: number;
  pending_amount: number;
  real_profit: number;
  due_date: string | null;
}

export interface ReportsSales {
  total_orders: number;
  active_orders: number;
  delivered_orders: number;
  cancelled_orders: number;
  overdue_orders: number;
  total_sales: number;
  paid_amount: number;
  pending_amount: number;
  real_cost: number;
  real_profit: number;
  gross_margin_percent: number;
  average_ticket: number;
  by_status: CountByField[];
  top_orders: ReportTopOrder[];
}

export interface ReportsQuotes {
  total_quotes: number;
  approved_quotes: number;
  rejected_quotes: number;
  converted_quotes: number;
  sent_quotes: number;
  conversion_rate_percent: number;
  potential_revenue: number;
  by_status: CountByField[];
}

/* =========================
   FINANCE / COSTS
========================= */

export interface ReportsCategoryAmount {
  category: string;
  amount: number;
}

export interface ReportsAccount {
  id: number;
  name: string;
  account_type: string;
  current_balance: number;
}

export interface ReportsFinance {
  income: number;
  expenses: number;
  net_result: number;
  movement_count: number;
  income_by_category: ReportsCategoryAmount[];
  expense_by_category: ReportsCategoryAmount[];
  accounts: ReportsAccount[];
}

export interface ReportsCosts {
  total_costs: number;
  paid_costs: number;
  pending_costs: number;
  overdue_costs: number;
  total_amount: number;
  paid_amount: number;
  pending_amount: number;
  by_status: CountByField[];
}

/* =========================
   CLIENTS
========================= */

export interface ReportTopClient {
  id: number;
  name: string;
  orders: number;
  sales: number;
  paid: number;
  pending: number;
  profit: number;
}

export interface ReportsClients {
  total_clients: number;
  clients_with_sales: number;
  clients_with_debt: number;
  top_clients: ReportTopClient[];
}

/* =========================
   INVENTORY
========================= */

export interface ReportTopColor {
  color: string;
  items: number;
  stock?: number;
}

export interface ReportsInventory {
  total_items: number;
  low_stock: number;
  out_of_stock: number;
  consumables: number;
  assets: number;
  top_colors: ReportTopColor[];
}

/* =========================
   PRODUCTION
========================= */

export interface ReportsProduction {
  active_orders: number;
  queued: number;
  printing: number;
  postprocessing: number;
  ready: number;
  delivered: number;
  overdue: number;
  by_status: CountByField[];
}

/* =========================
   EMPLOYEES
========================= */

export interface ReportsEmployees {
  total: number;
  active: number;
  inactive: number;
  on_leave: number;
  monthly_payroll: number;
  hourly_cost_total: number;
  by_area: CountByField[];
  by_status: CountByField[];
}

/* =========================
   FULL DASHBOARD
========================= */

export interface ReportsDashboard {
  period: ReportsPeriod;
  summary: ReportsSummary;

  sales: ReportsSales;
  quotes: ReportsQuotes;
  finance: ReportsFinance;
  clients: ReportsClients;
  inventory: ReportsInventory;
  production: ReportsProduction;
  employees: ReportsEmployees;
  costs: ReportsCosts;

  alerts: ReportsAlert[];
  generated_at: string;
}

/* =========================
   PARTIAL RESPONSES
========================= */

export interface ReportsSalesResponse {
  period: ReportsPeriod;
  sales: ReportsSales;
  quotes: ReportsQuotes;
}

export interface ReportsFinanceResponse {
  period: ReportsPeriod;
  finance: ReportsFinance;
  costs: ReportsCosts;
}

export interface ReportsClientsResponse {
  period: ReportsPeriod;
  clients: ReportsClients;
}

export interface ReportsInventoryResponse {
  inventory: ReportsInventory;
}

export interface ReportsProductionResponse {
  period: ReportsPeriod;
  production: ReportsProduction;
}

export interface ReportsEmployeesResponse {
  employees: ReportsEmployees;
}

export interface ReportsFilters {
  start_date?: string;
  end_date?: string;
}

/* =========================
   SERVICE
========================= */

@Injectable({
  providedIn: 'root',
})
export class ReportsService {
  private readonly apiUrl = `${environment.apiUrl}/reports`;

  constructor(private http: HttpClient) {}

  getDashboard(filters?: ReportsFilters): Observable<ReportsDashboard> {
    const params = this.buildParams(filters);

    return this.http.get<ReportsDashboard>(
      `${this.apiUrl}/dashboard/`,
      { params },
    );
  }

  getSales(filters?: ReportsFilters): Observable<ReportsSalesResponse> {
    const params = this.buildParams(filters);

    return this.http.get<ReportsSalesResponse>(
      `${this.apiUrl}/sales/`,
      { params },
    );
  }

  getFinance(filters?: ReportsFilters): Observable<ReportsFinanceResponse> {
    const params = this.buildParams(filters);

    return this.http.get<ReportsFinanceResponse>(
      `${this.apiUrl}/finance/`,
      { params },
    );
  }

  getClients(filters?: ReportsFilters): Observable<ReportsClientsResponse> {
    const params = this.buildParams(filters);

    return this.http.get<ReportsClientsResponse>(
      `${this.apiUrl}/clients/`,
      { params },
    );
  }

  getInventory(): Observable<ReportsInventoryResponse> {
    return this.http.get<ReportsInventoryResponse>(
      `${this.apiUrl}/inventory/`,
    );
  }

  getProduction(filters?: ReportsFilters): Observable<ReportsProductionResponse> {
    const params = this.buildParams(filters);

    return this.http.get<ReportsProductionResponse>(
      `${this.apiUrl}/production/`,
      { params },
    );
  }

  getEmployees(): Observable<ReportsEmployeesResponse> {
    return this.http.get<ReportsEmployeesResponse>(
      `${this.apiUrl}/employees/`,
    );
  }

  exportCsv(filters?: ReportsFilters): Observable<Blob> {
    const params = this.buildParams(filters);

    return this.http.get(
      `${this.apiUrl}/export-csv/`,
      {
        params,
        responseType: 'blob',
      },
    );
  }

  private buildParams(filters?: ReportsFilters): HttpParams {
    let params = new HttpParams();

    if (filters?.start_date) {
      params = params.set('start_date', filters.start_date);
    }

    if (filters?.end_date) {
      params = params.set('end_date', filters.end_date);
    }

    return params;
  }
}
