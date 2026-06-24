import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

/* =========================
   DASHBOARD
========================= */

export interface FinancePeriod {
  start_date: string;
  end_date: string;
}

export interface FinanceSummary {
  billed: number;
  collected: number;
  pending_collection: number;
  costs_paid: number;
  costs_pending: number;
  real_result: number;
  current_cash: number;
  projected_cash: number;
}

export interface FinanceCategoryAmount {
  category: string;
  amount: number;
}

export interface FinanceDashboardResponse {
  period: FinancePeriod;
  summary: FinanceSummary;
  income_by_category: FinanceCategoryAmount[];
  expense_by_category: FinanceCategoryAmount[];
  recent_movements: FinanceMovement[];
}

/* =========================
   ACCOUNTS
========================= */

export interface FinancialAccount {
  id: number;
  name: string;
  account_type: string;
  currency: string;
  initial_balance: string;
  current_balance: string;
  active: boolean;
  notes?: string;
}

/* =========================
   PAYMENT METHODS
========================= */

export interface PaymentMethod {
  id: number;
  name: string;
  method_type: string;
  fee_percent: string;
  fixed_fee: string;
  settlement_days: number;
  active: boolean;
}

/* =========================
   CATEGORIES
========================= */

export interface FinancialCategory {
  id: number;
  name: string;
  category_type: 'income' | 'expense' | 'transfer' | 'adjustment' | string;
  description?: string;
  active: boolean;
}

/* =========================
   MOVEMENTS
========================= */

export type FinanceMovementType =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'adjustment';

export type FinanceMovementStatus =
  | 'pending'
  | 'completed'
  | 'cancelled'
  | 'failed';

export interface FinanceMovement {
  id: number;

  company?: number;
  company_name?: string;

  account: number | null;
  account_name: string | null;

  destination_account: number | null;
  destination_account_name?: string | null;

  movement_type: FinanceMovementType;
  status: FinanceMovementStatus;
  origin: string;

  category: number | null;
  category_name: string | null;

  payment_method: number | null;
  payment_method_name: string | null;

  amount: string;
  fee_amount: string;
  net_amount: string;
  signed_amount: string;

  currency: string;

  transaction_date: string;
  due_date: string | null;
  paid_date: string | null;

  description: string;
  reference_number: string;
  receipt_number: string;

  client: number | null;
  client_display: string | null;

  order: number | null;
  order_display: string | null;

  is_overdue: boolean;

  created_at: string;
  updated_at?: string;
}

export interface FinanceMovementCreatePayload {
  account: number | null;
  destination_account?: number | null;

  movement_type: FinanceMovementType;
  status?: FinanceMovementStatus;

  category?: number | null;
  payment_method?: number | null;

  amount: number | string;
  fee_amount?: number | string;
  net_amount?: number | string;

  currency?: string;

  transaction_date: string;
  due_date?: string | null;
  paid_date?: string | null;

  description: string;
  reference_number?: string;
  receipt_number?: string;

  client?: number | null;
  order?: number | null;
}

export interface FinanceMovementFilters {
  start_date?: string;
  end_date?: string;
  movement_type?: FinanceMovementType | '';
  status?: FinanceMovementStatus | '';
  account?: number | '';
  category?: number | '';
  search?: string;
}

/* =========================
   COLLECTIONS / COSTS
========================= */

export interface FinanceCollectionItem {
  order_id: number;
  order_number: string;
  client_id: number;
  client_name: string;
  final_price: number;
  paid_amount: number;
  pending_amount: number;
  due_date: string | null;
  days_overdue: number;
  status: string;
}

export interface FinanceCostItem {
  id: number;
  name: string;
  description?: string;
  amount: string;
  paid_amount?: string;
  remaining_amount?: string;
  due_date: string | null;
  payment_status: string;
  payment_method?: string;
  supplier?: string;
  category?: number | null;
  category_name?: string;
  created_at?: string;
  updated_at?: string;
}

/* =========================
   SERVICE
========================= */

@Injectable({
  providedIn: 'root',
})
export class FinanceService {
  private readonly financeUrl = 'http://127.0.0.1:8000/api/finance';
  private readonly costsUrl = 'http://127.0.0.1:8000/api/costs';

  constructor(private http: HttpClient) {}

  /* =========================
     DASHBOARD
  ========================= */

  getDashboard(
    startDate?: string,
    endDate?: string,
  ): Observable<FinanceDashboardResponse> {
    let params = new HttpParams();

    if (startDate) {
      params = params.set('start_date', startDate);
    }

    if (endDate) {
      params = params.set('end_date', endDate);
    }

    return this.http.get<FinanceDashboardResponse>(
      `${this.financeUrl}/dashboard/`,
      { params },
    );
  }

  /* =========================
     ACCOUNTS
  ========================= */

  getAccounts(): Observable<FinancialAccount[]> {
    return this.http
      .get<ListResponse<FinancialAccount>>(`${this.financeUrl}/accounts/`)
      .pipe(
        map((response) => this.normalizeList<FinancialAccount>(response)),
      );
  }

  /* =========================
     PAYMENT METHODS
  ========================= */

  getPaymentMethods(): Observable<PaymentMethod[]> {
    return this.http
      .get<ListResponse<PaymentMethod>>(`${this.financeUrl}/payment-methods/`)
      .pipe(
        map((response) => this.normalizeList<PaymentMethod>(response)),
      );
  }

  /* =========================
     CATEGORIES
  ========================= */

  getFinancialCategories(
    categoryType?: string,
  ): Observable<FinancialCategory[]> {
    let params = new HttpParams();

    if (categoryType) {
      params = params.set('category_type', categoryType);
    }

    return this.http
      .get<ListResponse<FinancialCategory>>(
        `${this.financeUrl}/categories/`,
        { params },
      )
      .pipe(
        map((response) => this.normalizeList<FinancialCategory>(response)),
      );
  }

  /* =========================
     MOVEMENTS
  ========================= */

  getMovements(
    filters?: FinanceMovementFilters,
  ): Observable<FinanceMovement[]> {
    let params = new HttpParams();

    if (filters?.start_date) {
      params = params.set('start_date', filters.start_date);
    }

    if (filters?.end_date) {
      params = params.set('end_date', filters.end_date);
    }

    if (filters?.movement_type) {
      params = params.set('movement_type', filters.movement_type);
    }

    if (filters?.status) {
      params = params.set('status', filters.status);
    }

    if (filters?.account) {
      params = params.set('account', String(filters.account));
    }

    if (filters?.category) {
      params = params.set('category', String(filters.category));
    }

    if (filters?.search) {
      params = params.set('search', filters.search);
    }

    return this.http
      .get<ListResponse<FinanceMovement>>(
        `${this.financeUrl}/movements/`,
        { params },
      )
      .pipe(
        map((response) => this.normalizeList<FinanceMovement>(response)),
      );
  }

  createMovement(
    payload: FinanceMovementCreatePayload,
  ): Observable<FinanceMovement> {
    return this.http.post<FinanceMovement>(
      `${this.financeUrl}/movements/`,
      payload,
    );
  }

  completeMovement(id: number): Observable<FinanceMovement> {
    return this.http.post<FinanceMovement>(
      `${this.financeUrl}/movements/${id}/complete/`,
      {},
    );
  }

  cancelMovement(id: number): Observable<FinanceMovement> {
    return this.http.post<FinanceMovement>(
      `${this.financeUrl}/movements/${id}/cancel/`,
      {},
    );
  }

  /* =========================
     COLLECTIONS
  ========================= */

  getCollections(): Observable<FinanceCollectionItem[]> {
    return this.http
      .get<ListResponse<FinanceCollectionItem>>(
        `${this.financeUrl}/collections/`,
      )
      .pipe(
        map((response) =>
          this.normalizeList<FinanceCollectionItem>(response),
        ),
      );
  }

  /* =========================
     COSTS
  ========================= */

  getPendingCosts(): Observable<FinanceCostItem[]> {
    const params = new HttpParams().set('payment_status', 'pending');

    return this.http
      .get<ListResponse<FinanceCostItem>>(
        `${this.costsUrl}/costs/`,
        { params },
      )
      .pipe(
        map((response) => this.normalizeList<FinanceCostItem>(response)),
      );
  }

  getOverdueCosts(): Observable<FinanceCostItem[]> {
    const params = new HttpParams().set('overdue', 'true');

    return this.http
      .get<ListResponse<FinanceCostItem>>(
        `${this.costsUrl}/costs/`,
        { params },
      )
      .pipe(
        map((response) => this.normalizeList<FinanceCostItem>(response)),
      );
  }

  /* =========================
     SETUP / SYNC
  ========================= */

  setupDefaults(): Observable<unknown> {
    return this.http.post(
      `${this.financeUrl}/setup-defaults/`,
      {},
    );
  }

  syncExistingData(): Observable<unknown> {
    return this.http.post(
      `${this.financeUrl}/sync-existing-data/`,
      {},
    );
  }

  /* =========================
     HELPERS
  ========================= */

  private normalizeList<T>(response: ListResponse<T>): T[] {
    if (Array.isArray(response)) {
      return response;
    }

    if (response.results && Array.isArray(response.results)) {
      return response.results;
    }

    if (response.items && Array.isArray(response.items)) {
      return response.items;
    }

    if (response.data && Array.isArray(response.data)) {
      return response.data;
    }

    return [];
  }
}

type ListResponse<T> =
  | T[]
  | {
      results?: T[];
      items?: T[];
      data?: T[];
    };