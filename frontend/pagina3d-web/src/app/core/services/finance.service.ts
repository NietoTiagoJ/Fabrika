import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

/* =========================
   SHARED
========================= */

type ListResponse<T> =
  | T[]
  | {
      results?: T[];
      items?: T[];
      data?: T[];
      count?: number;
      next?: string | null;
      previous?: string | null;
    };

export interface FinancePeriod {
  id?: number;
  company?: number;
  company_name?: string;
  name?: string;
  period_type?: string;
  start_date: string;
  end_date: string;
  status?: string;
  notes?: string;
  closed_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface FinancialPeriodPayload {
  name: string;
  period_type: string;
  start_date: string;
  end_date: string;
  status?: string;
  notes?: string;
}

export interface FinanceSummary {
  billed: number | string;
  collected: number | string;
  pending_collection: number | string;
  costs_paid: number | string;
  costs_pending: number | string;
  real_result: number | string;
  current_cash: number | string;
  projected_cash: number | string;
}

export interface FinanceCategoryAmount {
  category: string;
  amount: number | string;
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

export type FinancialAccountType =
  | 'cash'
  | 'bank'
  | 'wallet'
  | 'mercadopago'
  | 'savings'
  | 'credit'
  | 'other';

export interface FinancialAccount {
  id: number;
  company?: number;
  company_name?: string;
  name: string;
  account_type: FinancialAccountType | string;
  currency: string;
  initial_balance: string;
  current_balance: string;
  include_in_cashflow: boolean;
  is_default: boolean;
  description: string;
  active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface FinancialAccountPayload {
  name: string;
  account_type: FinancialAccountType | string;
  currency: string;
  initial_balance: number | string;
  include_in_cashflow: boolean;
  is_default: boolean;
  description?: string;
  active: boolean;
}

/* =========================
   PAYMENT METHODS
========================= */

export type PaymentMethodType =
  | 'cash'
  | 'bank_transfer'
  | 'mercadopago'
  | 'debit_card'
  | 'credit_card'
  | 'qr'
  | 'check'
  | 'account_credit'
  | 'other';

export interface PaymentMethod {
  id: number;
  company?: number;
  company_name?: string;
  name: string;
  method_type: PaymentMethodType | string;
  fee_percent: string;
  fixed_fee: string;
  estimated_fee?: string | null;
  active: boolean;
  notes: string;
  created_at?: string;
  updated_at?: string;
}

export interface PaymentMethodPayload {
  name: string;
  method_type: PaymentMethodType | string;
  fee_percent: number | string;
  fixed_fee: number | string;
  notes?: string;
  active: boolean;
}

/* =========================
   CATEGORIES
========================= */

export type FinancialCategoryType =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'adjustment'
  | 'mixed';

export interface FinancialCategory {
  id: number;
  company?: number;
  company_name?: string;
  parent: number | null;
  parent_name?: string | null;
  name: string;
  category_type: FinancialCategoryType | string;
  description: string;
  active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface FinancialCategoryPayload {
  parent?: number | null;
  name: string;
  category_type: FinancialCategoryType | string;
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

export type FinanceAdjustmentDirection = 'increase' | 'decrease' | '';

export interface FinanceMovement {
  id: number;

  company?: number;
  company_name?: string;

  period?: number | null;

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

  adjustment_direction?: FinanceAdjustmentDirection | null;
  affects_balance?: boolean;
  is_reconciled?: boolean;
  reconciled_at?: string | null;

  description: string;
  notes?: string;
  reference_number: string;
  receipt_number: string;

  client: number | null;
  client_display: string | null;

  order: number | null;
  order_display: string | null;

  cost?: number | null;
  cost_display?: string | null;
  employee_cost?: number | null;
  employee_cost_display?: string | null;
  inventory_item?: number | null;
  inventory_movement?: number | null;
  reserve_fund?: number | null;
  reserve_fund_name?: string | null;
  profit_distribution?: number | null;

  is_pending: boolean;
  is_completed: boolean;
  is_overdue: boolean;

  created_at: string;
  updated_at?: string;
  cancelled_at?: string | null;
  cancellation_reason?: string;
}

export interface FinanceMovementPayload {
  account: number | null;
  destination_account?: number | null;

  movement_type: FinanceMovementType;
  status?: FinanceMovementStatus;
  origin?: string;

  category?: number | null;
  payment_method?: number | null;

  amount: number | string;
  fee_amount?: number | string;
  currency?: string;

  transaction_date: string;
  due_date?: string | null;
  paid_date?: string | null;

  adjustment_direction?: FinanceAdjustmentDirection | null;
  affects_balance?: boolean;

  description: string;
  notes?: string;
  reference_number?: string;
  receipt_number?: string;

  client?: number | null;
  order?: number | null;
  inventory_item?: number | null;
  inventory_movement?: number | null;
  reserve_fund?: number | null;
  profit_distribution?: number | null;
  is_reconciled?: boolean;
  reconciled_at?: string | null;
}

export interface FinanceMovementFilters {
  start_date?: string;
  end_date?: string;
  movement_type?: FinanceMovementType | '';
  status?: FinanceMovementStatus | '';
  origin?: string;
  account?: number | '';
  category?: number | '';
  client?: number | '';
  order?: number | '';
  overdue?: boolean | '';
  search?: string;
}

/* =========================
   COLLECTIONS / COSTS
========================= */

export interface FinanceCollectionsSummary {
  clients_with_debt: number;
  orders_with_debt: number;
  total_pending: number | string;
  overdue_pending: number | string;
}

export interface FinanceCollectionsResponse {
  summary: FinanceCollectionsSummary;
  items: FinanceCollectionItem[];
}

export interface FinanceCollectionItem {
  client_id: number;
  client_name: string;
  order_id: number;
  order_display: string;
  order_number?: string;
  total_amount: number | string;
  final_price?: number | string;
  paid_amount: number | string;
  pending_amount: number | string;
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
  active?: boolean;
  created_at?: string;
  updated_at?: string;
}

/* =========================
   PROFITABILITY / BREAK EVEN
========================= */

export interface ProfitabilityOrderItem {
  order_id: number;
  order_display: string;
  client_id: number | null;
  client_name: string;
  sale_amount: string;
  estimated_cost: string;
  real_cost: string;
  profit: string;
  margin_percent: string;
}

export interface ProfitabilityOrdersResponse {
  summary: {
    orders_count: number;
    total_sales: string;
    total_costs: string;
    total_profit: string;
    average_margin_percent: string;
  };
  items: ProfitabilityOrderItem[];
}

export interface ProfitabilityClientItem {
  client_id: number;
  client_name: string;
  orders_count: number;
  total_billed: string;
  total_collected: string;
  pending_amount: string;
  total_cost: string;
  total_profit: string;
  average_margin_percent: string;
}

export interface ProfitabilityClientsResponse {
  items: ProfitabilityClientItem[];
}

export interface BreakEvenResponse {
  period: FinancePeriod;
  fixed_costs: string;
  variable_costs: string;
  average_margin_percent: string;
  required_revenue: string;
  current_revenue: string;
  remaining_revenue: string;
  progress_percent: string;
}



/* =========================
   RESERVE FUNDS
========================= */

export type ReserveFundTransactionType = 'contribution' | 'withdrawal' | 'adjustment';

export interface ReserveFund {
  id: number;
  company?: number;
  company_name?: string;
  account: number | null;
  account_name?: string | null;
  name: string;
  target_amount: string;
  current_amount: string;
  monthly_contribution: string;
  purpose: string;
  active: boolean;
  progress_percent: number;
  remaining_amount: string;
  created_at?: string;
  updated_at?: string;
}

export interface ReserveFundPayload {
  account?: number | null;
  name: string;
  target_amount: number | string;
  current_amount?: number | string;
  monthly_contribution?: number | string;
  purpose?: string;
  active: boolean;
}

export interface ReserveFundTransaction {
  id: number;
  company?: number;
  company_name?: string;
  reserve_fund: number;
  reserve_fund_name?: string;
  movement: number | null;
  movement_description?: string | null;
  transaction_type: ReserveFundTransactionType | string;
  amount: string;
  date: string;
  notes: string;
  created_at?: string;
}

export interface ReserveFundTransactionPayload {
  reserve_fund: number;
  movement?: number | null;
  transaction_type: ReserveFundTransactionType | string;
  amount: number | string;
  date: string;
  notes?: string;
}

/* =========================
   GOALS
========================= */

export type FinancialGoalType =
  | 'sales'
  | 'profit'
  | 'orders'
  | 'savings'
  | 'cashflow'
  | 'collections'
  | 'break_even'
  | 'other';

export type FinancialGoalStatus = 'active' | 'completed' | 'failed' | 'cancelled';

export interface FinancialGoal {
  id: number;
  company?: number;
  company_name?: string;
  goal_type: FinancialGoalType | string;
  name: string;
  target_amount: string;
  current_amount: string;
  target_quantity: number;
  current_quantity: number;
  period_start: string;
  period_end: string;
  status: FinancialGoalStatus | string;
  active: boolean;
  notes: string;
  progress_percent: number;
  days_left: number;
  created_at?: string;
  updated_at?: string;
}

export interface FinancialGoalPayload {
  goal_type: FinancialGoalType | string;
  name: string;
  target_amount?: number | string;
  current_amount?: number | string;
  target_quantity?: number;
  current_quantity?: number;
  period_start: string;
  period_end: string;
  status: FinancialGoalStatus | string;
  active: boolean;
  notes?: string;
}

/* =========================
   PROFIT DISTRIBUTIONS
========================= */

export type ProfitDistributionRecipientType = 'employee' | 'company' | 'partner' | 'reserve' | 'other';
export type ProfitDistributionStatus = 'pending' | 'paid' | 'cancelled';

export interface ProfitDistribution {
  id: number;
  company?: number;
  company_name?: string;
  order: number | null;
  order_display?: string | null;
  reserve_fund: number | null;
  reserve_fund_name?: string | null;
  recipient_type: ProfitDistributionRecipientType | string;
  recipient_name: string;
  amount: string;
  percentage: string;
  period_start: string | null;
  period_end: string | null;
  due_date: string | null;
  paid_date: string | null;
  payment_status: ProfitDistributionStatus | string;
  notes: string;
  is_paid?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ProfitDistributionPayload {
  order?: number | null;
  reserve_fund?: number | null;
  recipient_type: ProfitDistributionRecipientType | string;
  recipient_name: string;
  amount: number | string;
  percentage?: number | string;
  period_start?: string | null;
  period_end?: string | null;
  due_date?: string | null;
  paid_date?: string | null;
  payment_status: ProfitDistributionStatus | string;
  notes?: string;
}

/* =========================
   ATTACHMENTS
========================= */

export interface FinancialAttachment {
  id: number;
  company?: number;
  company_name?: string;
  movement: number | null;
  movement_display?: string | null;
  cost: number | null;
  cost_display?: string | null;
  employee_cost: number | null;
  employee_cost_display?: string | null;
  order: number | null;
  order_display?: string | null;
  reserve_fund: number | null;
  reserve_fund_name?: string | null;
  financial_goal: number | null;
  financial_goal_name?: string | null;
  profit_distribution: number | null;
  profit_distribution_display?: string | null;
  file: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  description: string;
  uploaded_at: string;
}


/* =========================
   INVENTORY LIGHT REFERENCE
========================= */

export interface InventoryFinanceItem {
  id: number;
  sku?: string;
  name: string;
  item_kind?: string;
  category?: string;
  brand?: string;
  color?: string;
  current_quantity?: string;
  available_quantity?: string;
  unit?: string;
  cost_per_unit?: string;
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
  private readonly inventoryUrl = 'http://127.0.0.1:8000/api/inventory';

  constructor(private http: HttpClient) {}

  /* Dashboard */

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


  /* Periods */

  getPeriods(filters?: { status?: string; period_type?: string }): Observable<FinancePeriod[]> {
    let params = new HttpParams();

    if (filters?.status) {
      params = params.set('status', filters.status);
    }

    if (filters?.period_type) {
      params = params.set('period_type', filters.period_type);
    }

    return this.http
      .get<ListResponse<FinancePeriod>>(`${this.financeUrl}/periods/`, { params })
      .pipe(map((response) => this.normalizeList<FinancePeriod>(response)));
  }

  createPeriod(payload: FinancialPeriodPayload): Observable<FinancePeriod> {
    return this.http.post<FinancePeriod>(`${this.financeUrl}/periods/`, payload);
  }

  updatePeriod(id: number, payload: Partial<FinancialPeriodPayload>): Observable<FinancePeriod> {
    return this.http.patch<FinancePeriod>(`${this.financeUrl}/periods/${id}/`, payload);
  }

  closePeriod(id: number): Observable<FinancePeriod> {
    return this.http.post<FinancePeriod>(`${this.financeUrl}/periods/${id}/close/`, {});
  }

  /* Accounts */

  getAccounts(active?: boolean): Observable<FinancialAccount[]> {
    let params = new HttpParams();

    if (active !== undefined) {
      params = params.set('active', String(active));
    }

    return this.http
      .get<ListResponse<FinancialAccount>>(`${this.financeUrl}/accounts/`, { params })
      .pipe(map((response) => this.normalizeList<FinancialAccount>(response)));
  }

  getAccount(id: number): Observable<FinancialAccount> {
    return this.http.get<FinancialAccount>(`${this.financeUrl}/accounts/${id}/`);
  }

  createAccount(payload: FinancialAccountPayload): Observable<FinancialAccount> {
    return this.http.post<FinancialAccount>(`${this.financeUrl}/accounts/`, payload);
  }

  updateAccount(id: number, payload: Partial<FinancialAccountPayload>): Observable<FinancialAccount> {
    return this.http.patch<FinancialAccount>(`${this.financeUrl}/accounts/${id}/`, payload);
  }

  recalculateAccount(id: number): Observable<FinancialAccount> {
    return this.http.post<FinancialAccount>(
      `${this.financeUrl}/accounts/${id}/recalculate_balance/`,
      {},
    );
  }

  /* Payment methods */

  getPaymentMethods(active?: boolean): Observable<PaymentMethod[]> {
    let params = new HttpParams();

    if (active !== undefined) {
      params = params.set('active', String(active));
    }

    return this.http
      .get<ListResponse<PaymentMethod>>(`${this.financeUrl}/payment-methods/`, { params })
      .pipe(map((response) => this.normalizeList<PaymentMethod>(response)));
  }

  createPaymentMethod(payload: PaymentMethodPayload): Observable<PaymentMethod> {
    return this.http.post<PaymentMethod>(`${this.financeUrl}/payment-methods/`, payload);
  }

  updatePaymentMethod(id: number, payload: Partial<PaymentMethodPayload>): Observable<PaymentMethod> {
    return this.http.patch<PaymentMethod>(`${this.financeUrl}/payment-methods/${id}/`, payload);
  }

  /* Categories */

  getFinancialCategories(categoryType?: string): Observable<FinancialCategory[]> {
    let params = new HttpParams();

    if (categoryType) {
      params = params.set('category_type', categoryType);
    }

    return this.http
      .get<ListResponse<FinancialCategory>>(`${this.financeUrl}/categories/`, { params })
      .pipe(map((response) => this.normalizeList<FinancialCategory>(response)));
  }

  createFinancialCategory(payload: FinancialCategoryPayload): Observable<FinancialCategory> {
    return this.http.post<FinancialCategory>(`${this.financeUrl}/categories/`, payload);
  }

  updateFinancialCategory(id: number, payload: Partial<FinancialCategoryPayload>): Observable<FinancialCategory> {
    return this.http.patch<FinancialCategory>(`${this.financeUrl}/categories/${id}/`, payload);
  }

  /* Movements */

  getMovements(filters?: FinanceMovementFilters): Observable<FinanceMovement[]> {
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

    if (filters?.origin) {
      params = params.set('origin', filters.origin);
    }

    if (filters?.account) {
      params = params.set('account', String(filters.account));
    }

    if (filters?.category) {
      params = params.set('category', String(filters.category));
    }

    if (filters?.client) {
      params = params.set('client', String(filters.client));
    }

    if (filters?.order) {
      params = params.set('order', String(filters.order));
    }

    if (filters?.overdue === true) {
      params = params.set('overdue', 'true');
    }

    if (filters?.search) {
      params = params.set('search', filters.search);
    }

    return this.http
      .get<ListResponse<FinanceMovement>>(`${this.financeUrl}/movements/`, { params })
      .pipe(map((response) => this.normalizeList<FinanceMovement>(response)));
  }

  getMovement(id: number): Observable<FinanceMovement> {
    return this.http.get<FinanceMovement>(`${this.financeUrl}/movements/${id}/`);
  }

  createMovement(payload: FinanceMovementPayload): Observable<FinanceMovement> {
    return this.http.post<FinanceMovement>(`${this.financeUrl}/movements/`, payload);
  }

  updateMovement(id: number, payload: Partial<FinanceMovementPayload>): Observable<FinanceMovement> {
    return this.http.patch<FinanceMovement>(`${this.financeUrl}/movements/${id}/`, payload);
  }

  completeMovement(
    id: number,
    payload: { paid_date?: string; reference_number?: string; receipt_number?: string; notes?: string } = {},
  ): Observable<FinanceMovement> {
    return this.http.post<FinanceMovement>(
      `${this.financeUrl}/movements/${id}/complete/`,
      payload,
    );
  }

  cancelMovement(id: number, reason = ''): Observable<FinanceMovement> {
    return this.http.post<FinanceMovement>(
      `${this.financeUrl}/movements/${id}/cancel/`,
      { reason },
    );
  }

  /* Collections / Costs */

  getCollections(): Observable<FinanceCollectionItem[]> {
    return this.http
      .get<FinanceCollectionsResponse>(`${this.financeUrl}/collections/`)
      .pipe(map((response) => response.items ?? []));
  }

  getPendingCosts(): Observable<FinanceCostItem[]> {
    const params = new HttpParams().set('payment_status', 'pending');

    return this.http
      .get<ListResponse<FinanceCostItem>>(`${this.costsUrl}/costs/`, { params })
      .pipe(map((response) => this.normalizeList<FinanceCostItem>(response)));
  }

  getOverdueCosts(): Observable<FinanceCostItem[]> {
    const params = new HttpParams().set('overdue', 'true');

    return this.http
      .get<ListResponse<FinanceCostItem>>(`${this.costsUrl}/costs/`, { params })
      .pipe(map((response) => this.normalizeList<FinanceCostItem>(response)));
  }

  /* Reports */

  getProfitabilityOrders(startDate?: string, endDate?: string): Observable<ProfitabilityOrdersResponse> {
    let params = new HttpParams();

    if (startDate) {
      params = params.set('start_date', startDate);
    }

    if (endDate) {
      params = params.set('end_date', endDate);
    }

    return this.http.get<ProfitabilityOrdersResponse>(
      `${this.financeUrl}/profitability/orders/`,
      { params },
    );
  }

  getProfitabilityClients(startDate?: string, endDate?: string): Observable<ProfitabilityClientsResponse> {
    let params = new HttpParams();

    if (startDate) {
      params = params.set('start_date', startDate);
    }

    if (endDate) {
      params = params.set('end_date', endDate);
    }

    return this.http.get<ProfitabilityClientsResponse>(
      `${this.financeUrl}/profitability/clients/`,
      { params },
    );
  }

  getBreakEven(startDate?: string, endDate?: string): Observable<BreakEvenResponse> {
    let params = new HttpParams();

    if (startDate) {
      params = params.set('start_date', startDate);
    }

    if (endDate) {
      params = params.set('end_date', endDate);
    }

    return this.http.get<BreakEvenResponse>(
      `${this.financeUrl}/break-even/`,
      { params },
    );
  }



  /* Reserve funds */

  getReserveFunds(active?: boolean): Observable<ReserveFund[]> {
    let params = new HttpParams();

    if (active !== undefined) {
      params = params.set('active', String(active));
    }

    return this.http
      .get<ListResponse<ReserveFund>>(`${this.financeUrl}/reserve-funds/`, { params })
      .pipe(map((response) => this.normalizeList<ReserveFund>(response)));
  }

  createReserveFund(payload: ReserveFundPayload): Observable<ReserveFund> {
    return this.http.post<ReserveFund>(`${this.financeUrl}/reserve-funds/`, payload);
  }

  updateReserveFund(id: number, payload: Partial<ReserveFundPayload>): Observable<ReserveFund> {
    return this.http.patch<ReserveFund>(`${this.financeUrl}/reserve-funds/${id}/`, payload);
  }

  getReserveFundTransactions(reserveFundId?: number): Observable<ReserveFundTransaction[]> {
    let params = new HttpParams();

    if (reserveFundId) {
      params = params.set('reserve_fund', String(reserveFundId));
    }

    return this.http
      .get<ListResponse<ReserveFundTransaction>>(`${this.financeUrl}/reserve-fund-transactions/`, { params })
      .pipe(map((response) => this.normalizeList<ReserveFundTransaction>(response)));
  }

  createReserveFundTransaction(payload: ReserveFundTransactionPayload): Observable<ReserveFundTransaction> {
    return this.http.post<ReserveFundTransaction>(`${this.financeUrl}/reserve-fund-transactions/`, payload);
  }

  updateReserveFundTransaction(id: number, payload: Partial<ReserveFundTransactionPayload>): Observable<ReserveFundTransaction> {
    return this.http.patch<ReserveFundTransaction>(`${this.financeUrl}/reserve-fund-transactions/${id}/`, payload);
  }

  /* Goals */

  getFinancialGoals(active?: boolean): Observable<FinancialGoal[]> {
    let params = new HttpParams();

    if (active !== undefined) {
      params = params.set('active', String(active));
    }

    return this.http
      .get<ListResponse<FinancialGoal>>(`${this.financeUrl}/goals/`, { params })
      .pipe(map((response) => this.normalizeList<FinancialGoal>(response)));
  }

  createFinancialGoal(payload: FinancialGoalPayload): Observable<FinancialGoal> {
    return this.http.post<FinancialGoal>(`${this.financeUrl}/goals/`, payload);
  }

  updateFinancialGoal(id: number, payload: Partial<FinancialGoalPayload>): Observable<FinancialGoal> {
    return this.http.patch<FinancialGoal>(`${this.financeUrl}/goals/${id}/`, payload);
  }

  /* Profit distributions */

  getProfitDistributions(): Observable<ProfitDistribution[]> {
    return this.http
      .get<ListResponse<ProfitDistribution>>(`${this.financeUrl}/profit-distributions/`)
      .pipe(map((response) => this.normalizeList<ProfitDistribution>(response)));
  }

  createProfitDistribution(payload: ProfitDistributionPayload): Observable<ProfitDistribution> {
    return this.http.post<ProfitDistribution>(`${this.financeUrl}/profit-distributions/`, payload);
  }

  updateProfitDistribution(id: number, payload: Partial<ProfitDistributionPayload>): Observable<ProfitDistribution> {
    return this.http.patch<ProfitDistribution>(`${this.financeUrl}/profit-distributions/${id}/`, payload);
  }

  markProfitDistributionPaid(id: number, paidDate?: string): Observable<ProfitDistribution> {
    return this.http.post<ProfitDistribution>(
      `${this.financeUrl}/profit-distributions/${id}/mark_paid/`,
      paidDate ? { paid_date: paidDate } : {},
    );
  }

  /* Attachments */

  getFinancialAttachments(filters?: {
    movement?: number;
    reserve_fund?: number;
    financial_goal?: number;
    profit_distribution?: number;
  }): Observable<FinancialAttachment[]> {
    let params = new HttpParams();

    if (filters?.movement) {
      params = params.set('movement', String(filters.movement));
    }

    if (filters?.reserve_fund) {
      params = params.set('reserve_fund', String(filters.reserve_fund));
    }

    if (filters?.financial_goal) {
      params = params.set('financial_goal', String(filters.financial_goal));
    }

    if (filters?.profit_distribution) {
      params = params.set('profit_distribution', String(filters.profit_distribution));
    }

    return this.http
      .get<ListResponse<FinancialAttachment>>(`${this.financeUrl}/attachments/`, { params })
      .pipe(map((response) => this.normalizeList<FinancialAttachment>(response)));
  }

  createFinancialAttachment(payload: FormData): Observable<FinancialAttachment> {
    return this.http.post<FinancialAttachment>(`${this.financeUrl}/attachments/`, payload);
  }

  deleteFinancialAttachment(id: number): Observable<unknown> {
    return this.http.delete(`${this.financeUrl}/attachments/${id}/`);
  }


  /* Inventory references */

  getInventoryItems(): Observable<InventoryFinanceItem[]> {
    return this.http
      .get<ListResponse<InventoryFinanceItem>>(`${this.inventoryUrl}/items/`)
      .pipe(map((response) => this.normalizeList<InventoryFinanceItem>(response)));
  }

  /* Setup / Sync */

  setupDefaults(): Observable<unknown> {
    return this.http.post(`${this.financeUrl}/setup-defaults/`, {});
  }

  syncExistingData(): Observable<unknown> {
    return this.http.post(`${this.financeUrl}/sync-existing-data/`, {});
  }

  /* Helpers */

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
