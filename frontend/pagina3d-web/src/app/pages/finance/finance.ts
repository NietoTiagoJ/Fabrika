import {
  ChangeDetectorRef,
  Component,
  NgZone,
  OnInit,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

import {
  FinancialAccount,
  FinancialCategory,
  FinanceCategoryAmount,
  FinanceCollectionItem,
  FinanceCostItem,
  FinanceDashboardResponse,
  FinanceMovement,
  FinanceMovementCreatePayload,
  FinanceMovementFilters,
  FinanceMovementStatus,
  FinanceMovementType,
  FinanceService,
  PaymentMethod,
} from '../../core/services/finance.service';

type FinanceTab =
  | 'summary'
  | 'movements'
  | 'collections'
  | 'costs'
  | 'goals'
  | 'profitability';

@Component({
  selector: 'app-finance',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
  ],
  templateUrl: './finance.html',
  styleUrl: './finance.scss',
})
export class Finance implements OnInit {
  dashboard: FinanceDashboardResponse | null = null;

  pendingCosts: FinanceCostItem[] = [];
  overdueCosts: FinanceCostItem[] = [];
  collections: FinanceCollectionItem[] = [];

  accounts: FinancialAccount[] = [];
  financialCategories: FinancialCategory[] = [];
  paymentMethods: PaymentMethod[] = [];
  fullMovements: FinanceMovement[] = [];

  loading = false;
  loadingMovements = false;
  savingMovement = false;

  error = '';
  movementError = '';

  selectedMonth = '';
  activeTab: FinanceTab = 'summary';

  showMovementForm = false;

  movementFilters: FinanceMovementFilters = {
    movement_type: '',
    status: '',
    account: '',
    category: '',
    search: '',
  };

  movementForm: FinanceMovementCreatePayload = this.getEmptyMovementForm();

  constructor(
    private financeService: FinanceService,
    private zone: NgZone,
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    this.selectedMonth = this.getCurrentMonthValue();
    this.movementForm = this.getEmptyMovementForm();
    this.loadAll();
    this.listenQuickActions();
  }

  listenQuickActions(): void {
    this.route.queryParamMap.subscribe((params) => {
      const action = params.get('action');

      if (action === 'income') {
        this.zone.run(() => {
          this.setActiveTab('movements');
          this.openMovementForm('income');
          this.cdr.detectChanges();
        });
      }

      if (action === 'expense') {
        this.zone.run(() => {
          this.setActiveTab('movements');
          this.openMovementForm('expense');
          this.cdr.detectChanges();
        });
      }
    });
  }

  /* =========================
     LOAD
  ========================= */

  loadAll(): void {
    this.loading = true;
    this.error = '';

    const range = this.getMonthRange(this.selectedMonth);

    this.financeService.getDashboard(
      range.startDate,
      range.endDate,
    ).subscribe({
      next: (dashboard: FinanceDashboardResponse) => {
        this.zone.run(() => {
          this.dashboard = dashboard;
          this.loadExtraData();
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudo cargar el resumen financiero.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  loadDashboard(): void {
    this.loadAll();
  }

  loadExtraData(): void {
    this.loadCatalogs();
    this.loadMovements();

    this.financeService.getPendingCosts().subscribe({
      next: (items: FinanceCostItem[]) => {
        this.zone.run(() => {
          this.pendingCosts = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
      },
    });

    this.financeService.getOverdueCosts().subscribe({
      next: (items: FinanceCostItem[]) => {
        this.zone.run(() => {
          this.overdueCosts = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
      },
    });

    this.financeService.getCollections().subscribe({
      next: (items: FinanceCollectionItem[]) => {
        this.zone.run(() => {
          this.collections = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
      },
    });
  }

  loadCatalogs(): void {
    this.financeService.getAccounts().subscribe({
      next: (accounts: FinancialAccount[]) => {
        this.zone.run(() => {
          this.accounts = accounts;

          if (!this.movementForm.account && this.activeAccounts.length > 0) {
            this.movementForm.account = this.activeAccounts[0].id;
          }

          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
      },
    });

    this.financeService.getFinancialCategories().subscribe({
      next: (categories: FinancialCategory[]) => {
        this.zone.run(() => {
          this.financialCategories = categories;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
      },
    });

    this.financeService.getPaymentMethods().subscribe({
      next: (methods: PaymentMethod[]) => {
        this.zone.run(() => {
          this.paymentMethods = methods;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
      },
    });
  }

  loadMovements(): void {
    this.loadingMovements = true;
    this.movementError = '';

    const range = this.getMonthRange(this.selectedMonth);

    const filters: FinanceMovementFilters = {
      ...this.movementFilters,
      start_date: range.startDate,
      end_date: range.endDate,
    };

    this.financeService.getMovements(filters).subscribe({
      next: (movements: FinanceMovement[]) => {
        this.zone.run(() => {
          this.fullMovements = movements;
          this.loadingMovements = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.movementError = 'No se pudieron cargar los movimientos.';
          this.loadingMovements = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  /* =========================
     TABS
  ========================= */

  setActiveTab(tab: FinanceTab): void {
    this.activeTab = tab;

    if (tab === 'movements') {
      this.loadMovements();
    }
  }

  isTabActive(tab: FinanceTab): boolean {
    return this.activeTab === tab;
  }

  /* =========================
     MOVEMENT FORM
  ========================= */

  openMovementForm(type: FinanceMovementType = 'expense'): void {
    this.movementForm = this.getEmptyMovementForm(type);

    if (this.activeAccounts.length > 0) {
      this.movementForm.account = this.activeAccounts[0].id;
    }

    this.showMovementForm = true;
    this.movementError = '';
  }

  closeMovementForm(): void {
    this.showMovementForm = false;
    this.savingMovement = false;
    this.movementError = '';
    this.movementForm = this.getEmptyMovementForm();
  }

  onMovementTypeChange(): void {
    this.movementForm.category = null;
    this.movementForm.destination_account = null;

    if (this.movementForm.movement_type === 'transfer') {
      this.movementForm.payment_method = null;
    }
  }

  saveMovement(): void {
    this.movementError = '';

    const validationError = this.validateMovementForm();

    if (validationError) {
      this.movementError = validationError;
      return;
    }

    this.savingMovement = true;

    const payload = this.buildMovementPayload();

    this.financeService.createMovement(payload).subscribe({
      next: () => {
        this.zone.run(() => {
          this.savingMovement = false;
          this.showMovementForm = false;
          this.movementForm = this.getEmptyMovementForm();

          this.loadAll();
          this.loadMovements();

          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.movementError = this.getApiErrorMessage(
            error,
            'No se pudo crear el movimiento.',
          );
          this.savingMovement = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  completeMovement(movement: FinanceMovement): void {
    if (movement.status === 'completed') {
      return;
    }

    this.financeService.completeMovement(movement.id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadAll();
          this.loadMovements();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.movementError = 'No se pudo completar el movimiento.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  cancelMovement(movement: FinanceMovement): void {
    if (movement.status === 'cancelled') {
      return;
    }

    const confirmed = window.confirm(
      `¿Cancelar el movimiento "${movement.description}"?`,
    );

    if (!confirmed) {
      return;
    }

    this.financeService.cancelMovement(movement.id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadAll();
          this.loadMovements();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.movementError = 'No se pudo cancelar el movimiento.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  applyMovementFilters(): void {
    this.loadMovements();
  }

  clearMovementFilters(): void {
    this.movementFilters = {
      movement_type: '',
      status: '',
      account: '',
      category: '',
      search: '',
    };

    this.loadMovements();
  }

  private getEmptyMovementForm(
    type: FinanceMovementType = 'expense',
  ): FinanceMovementCreatePayload {
    return {
      account: null,
      destination_account: null,
      movement_type: type,
      status: 'completed',
      category: null,
      payment_method: null,
      amount: '',
      currency: 'ARS',
      transaction_date: this.getTodayValue(),
      due_date: null,
      paid_date: this.getTodayValue(),
      description: '',
      reference_number: '',
      receipt_number: '',
      client: null,
      order: null,
    };
  }

  private validateMovementForm(): string {
    const amount = Number(this.movementForm.amount ?? 0);
    const description = String(this.movementForm.description ?? '').trim();

    if (!this.movementForm.account) {
      return 'Seleccioná una cuenta.';
    }

    if (!this.movementForm.movement_type) {
      return 'Seleccioná el tipo de movimiento.';
    }

    if (amount <= 0) {
      return 'El monto tiene que ser mayor a cero.';
    }

    if (!this.movementForm.transaction_date) {
      return 'Seleccioná la fecha del movimiento.';
    }

    if (!description) {
      return 'Agregá una descripción.';
    }

    if (
      this.movementForm.movement_type === 'transfer' &&
      !this.movementForm.destination_account
    ) {
      return 'Seleccioná la cuenta destino de la transferencia.';
    }

    if (
      this.movementForm.movement_type === 'transfer' &&
      this.movementForm.account === this.movementForm.destination_account
    ) {
      return 'La cuenta origen y destino no pueden ser la misma.';
    }

    return '';
  }

  private buildMovementPayload(): FinanceMovementCreatePayload {
    const status = this.movementForm.status ?? 'completed';
    const transactionDate = this.movementForm.transaction_date;

    const payload: FinanceMovementCreatePayload = {
      account: Number(this.movementForm.account),
      destination_account: this.movementForm.destination_account
        ? Number(this.movementForm.destination_account)
        : null,

      movement_type: this.movementForm.movement_type,
      status,

      category: this.movementForm.category
        ? Number(this.movementForm.category)
        : null,

      payment_method: this.movementForm.payment_method
        ? Number(this.movementForm.payment_method)
        : null,

      amount: Number(this.movementForm.amount),
      currency: this.movementForm.currency || 'ARS',

      transaction_date: transactionDate,
      due_date: this.movementForm.due_date || null,

      paid_date: status === 'completed'
        ? transactionDate
        : null,

      description: String(this.movementForm.description ?? '').trim(),
      reference_number: this.movementForm.reference_number || '',
      receipt_number: this.movementForm.receipt_number || '',

      client: null,
      order: null,
    };

    if (payload.movement_type === 'transfer') {
      payload.category = null;
      payload.payment_method = null;
    }

    return payload;
  }

  /* =========================
     SETUP / SYNC / EXPORT
  ========================= */

  setupDefaults(): void {
    this.loading = true;

    this.financeService.setupDefaults().subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadAll();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudieron crear los datos base.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  syncExistingData(): void {
    this.loading = true;

    this.financeService.syncExistingData().subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadAll();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudo sincronizar la información histórica.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  exportCsv(): void {
    if (!this.dashboard) {
      return;
    }

    const rows: Array<Array<string | number>> = [
      ['Concepto', 'Valor'],
      ['Facturado', this.summary?.billed ?? 0],
      ['Cobrado', this.summary?.collected ?? 0],
      ['Pendiente de cobro', this.summary?.pending_collection ?? 0],
      ['Costos pagados', this.summary?.costs_paid ?? 0],
      ['Costos pendientes', this.summary?.costs_pending ?? 0],
      ['Resultado real', this.summary?.real_result ?? 0],
      ['Caja disponible', this.summary?.current_cash ?? 0],
      ['Caja proyectada', this.summary?.projected_cash ?? 0],
      [],
      ['Movimientos'],
      [
        'Fecha',
        'Tipo',
        'Estado',
        'Descripción',
        'Cuenta',
        'Categoría',
        'Método',
        'Cliente',
        'Pedido',
        'Importe',
      ],
      ...this.fullMovements.map((movement: FinanceMovement) => [
        movement.transaction_date,
        this.getMovementLabel(movement),
        this.getMovementStatusLabel(movement.status),
        movement.description,
        movement.account_name ?? '',
        movement.category_name ?? '',
        movement.payment_method_name ?? '',
        movement.client_display ?? '',
        movement.order_display ?? '',
        movement.signed_amount,
      ]),
    ];

    const csv = rows
      .map((row: Array<string | number>) =>
        row
          .map((cell: string | number) =>
            `"${String(cell ?? '').replace(/"/g, '""')}"`
          )
          .join(',')
      )
      .join('\n');

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `finanzas-${this.selectedMonth || 'periodo'}.csv`;
    link.click();

    URL.revokeObjectURL(url);
  }

  /* =========================
     GETTERS DASHBOARD
  ========================= */

  get summary() {
    return this.dashboard?.summary;
  }

  get period() {
    return this.dashboard?.period;
  }

  get incomeCategories(): FinanceCategoryAmount[] {
    return this.dashboard?.income_by_category ?? [];
  }

  get expenseCategories(): FinanceCategoryAmount[] {
    return this.dashboard?.expense_by_category ?? [];
  }

  get movements(): FinanceMovement[] {
    return this.dashboard?.recent_movements ?? [];
  }

  get recentMovements(): FinanceMovement[] {
    return this.movements.slice(0, 6);
  }

  get topPendingCosts(): FinanceCostItem[] {
    return this.pendingCosts.slice(0, 3);
  }

  get topOverdueCosts(): FinanceCostItem[] {
    return this.overdueCosts.slice(0, 2);
  }

  get topCollections(): FinanceCollectionItem[] {
    return this.collections.slice(0, 4);
  }

  get activeAccounts(): FinancialAccount[] {
    return this.accounts.filter((account: FinancialAccount) => account.active);
  }

  get activePaymentMethods(): PaymentMethod[] {
    return this.paymentMethods.filter((method: PaymentMethod) => method.active);
  }

  get activeFinancialCategories(): FinancialCategory[] {
    return this.financialCategories.filter(
      (category: FinancialCategory) => category.active,
    );
  }

  get availableCategoriesForForm(): FinancialCategory[] {
    const type = this.movementForm.movement_type;

    if (!type) {
      return this.activeFinancialCategories;
    }

    return this.activeFinancialCategories.filter(
      (category: FinancialCategory) =>
        category.category_type === type ||
        category.category_type === 'adjustment',
    );
  }

  get movementIncomeTotal(): number {
    return this.fullMovements
      .filter((movement: FinanceMovement) =>
        movement.movement_type === 'income' &&
        movement.status !== 'cancelled',
      )
      .reduce(
        (acc: number, movement: FinanceMovement) =>
          acc + Number(movement.amount ?? 0),
        0,
      );
  }

  get movementExpenseTotal(): number {
    return this.fullMovements
      .filter((movement: FinanceMovement) =>
        movement.movement_type === 'expense' &&
        movement.status !== 'cancelled',
      )
      .reduce(
        (acc: number, movement: FinanceMovement) =>
          acc + Number(movement.amount ?? 0),
        0,
      );
  }

  get movementBalanceTotal(): number {
    return this.movementIncomeTotal - this.movementExpenseTotal;
  }

  get resultIsPositive(): boolean {
    return Number(this.summary?.real_result ?? 0) >= 0;
  }

  get cashIsPositive(): boolean {
    return Number(this.summary?.current_cash ?? 0) >= 0;
  }

  get projectedCashIsPositive(): boolean {
    return Number(this.summary?.projected_cash ?? 0) >= 0;
  }

  get collectionProgress(): number {
    const billed = Number(this.summary?.billed ?? 0);
    const collected = Number(this.summary?.collected ?? 0);

    if (billed <= 0) {
      return 0;
    }

    return Math.min(100, Math.round((collected / billed) * 100));
  }

  get fixedCostsCoveredProgress(): number {
    const collected = Number(this.summary?.collected ?? 0);
    const costsPaid = Number(this.summary?.costs_paid ?? 0);
    const costsPending = Number(this.summary?.costs_pending ?? 0);
    const totalCosts = costsPaid + costsPending;

    if (totalCosts <= 0) {
      return 100;
    }

    return Math.min(100, Math.round((collected / totalCosts) * 100));
  }

  get totalIncomeByCategory(): number {
    return this.incomeCategories.reduce(
      (acc: number, item: FinanceCategoryAmount) =>
        acc + Number(item.amount ?? 0),
      0,
    );
  }

  get totalExpenseByCategory(): number {
    return this.expenseCategories.reduce(
      (acc: number, item: FinanceCategoryAmount) =>
        acc + Number(item.amount ?? 0),
      0,
    );
  }

  get profitabilityPercent(): number {
    const billed = Number(this.summary?.billed ?? 0);
    const result = Number(this.summary?.real_result ?? 0);

    if (billed <= 0) {
      return 0;
    }

    return Math.round((result / billed) * 100);
  }

  get monthlyGoalValue(): number {
    const billed = Number(this.summary?.billed ?? 0);
    const collected = Number(this.summary?.collected ?? 0);

    return Math.max(billed, collected, 1);
  }

  /* =========================
     FORMATTERS
  ========================= */

  formatMoney(value: number | string | null | undefined): string {
    const numberValue = Number(value ?? 0);

    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(numberValue);
  }

  formatDate(value: string | null | undefined): string {
    if (!value) {
      return '-';
    }

    const date = new Date(`${value}T00:00:00`);

    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }

  getMovementLabel(movement: FinanceMovement): string {
    return this.getMovementTypeLabel(movement.movement_type);
  }

  getMovementTypeLabel(type: FinanceMovementType): string {
    if (type === 'income') {
      return 'Ingreso';
    }

    if (type === 'expense') {
      return 'Egreso';
    }

    if (type === 'transfer') {
      return 'Transferencia';
    }

    return 'Ajuste';
  }

  getMovementStatusLabel(status: FinanceMovementStatus): string {
    if (status === 'completed') {
      return 'Completado';
    }

    if (status === 'pending') {
      return 'Pendiente';
    }

    if (status === 'cancelled') {
      return 'Cancelado';
    }

    return 'Fallido';
  }

  getMovementClass(movement: FinanceMovement): string {
    return `movement-${movement.movement_type}`;
  }

  getMovementStatusClass(status: FinanceMovementStatus): string {
    return `status-${status}`;
  }

  getCostAmount(cost: FinanceCostItem): number {
    return Number(cost.remaining_amount ?? cost.amount ?? 0);
  }

  getCostDueLabel(cost: FinanceCostItem): string {
    if (!cost.due_date) {
      return 'Sin fecha';
    }

    const today = new Date();
    const todayStart = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    ).getTime();

    const due = new Date(`${cost.due_date}T00:00:00`);
    const dueStart = new Date(
      due.getFullYear(),
      due.getMonth(),
      due.getDate(),
    ).getTime();

    const diffMs = dueStart - todayStart;
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return `Vencido ${Math.abs(diffDays)} días`;
    }

    if (diffDays === 0) {
      return 'Vence hoy';
    }

    return `${diffDays} días`;
  }

  getCollectionStatusText(collection: FinanceCollectionItem): string {
    if (collection.days_overdue > 0) {
      return `Vencido ${collection.days_overdue} días`;
    }

    if (!collection.due_date) {
      return 'Sin vencimiento';
    }

    return 'Pendiente';
  }

  getCategoryPercent(item: FinanceCategoryAmount, total: number): number {
    if (!total || total <= 0) {
      return 0;
    }

    return Math.round((Number(item.amount) / total) * 100);
  }

  getInitials(text: string | null | undefined): string {
    const value = (text || 'PX').trim();

    const words = value
      .split(' ')
      .filter(Boolean)
      .slice(0, 2);

    if (words.length === 0) {
      return 'PX';
    }

    return words
      .map((word: string) => word[0])
      .join('')
      .toUpperCase();
  }

  /* =========================
     TRACK BY
  ========================= */

  trackMovement(index: number, movement: FinanceMovement): number {
    return movement.id;
  }

  trackCost(index: number, cost: FinanceCostItem): number {
    return cost.id;
  }

  trackCollection(index: number, collection: FinanceCollectionItem): number {
    return collection.order_id;
  }

  trackCategory(index: number, item: FinanceCategoryAmount): string {
    return item.category;
  }

  trackFinancialCategory(index: number, item: FinancialCategory): number {
    return item.id;
  }

  trackAccount(index: number, item: FinancialAccount): number {
    return item.id;
  }

  trackPaymentMethod(index: number, item: PaymentMethod): number {
    return item.id;
  }

  /* =========================
     PRIVATE HELPERS
  ========================= */

  private getCurrentMonthValue(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');

    return `${year}-${month}`;
  }

  private getTodayValue(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private getMonthRange(monthValue: string): {
    startDate: string;
    endDate: string;
  } {
    if (!monthValue) {
      const current = this.getCurrentMonthValue();
      return this.getMonthRange(current);
    }

    const [yearText, monthText] = monthValue.split('-');

    const year = Number(yearText);
    const month = Number(monthText);

    const startDate = `${yearText}-${monthText}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${yearText}-${monthText}-${String(lastDay).padStart(2, '0')}`;

    return {
      startDate,
      endDate,
    };
  }

  private getApiErrorMessage(
    error: HttpErrorResponse,
    fallback: string,
  ): string {
    if (typeof error.error === 'string') {
      return error.error;
    }

    if (error.error?.detail) {
      return String(error.error.detail);
    }

    if (error.error?.non_field_errors) {
      return String(error.error.non_field_errors);
    }

    if (error.error && typeof error.error === 'object') {
      const firstKey = Object.keys(error.error)[0];

      if (firstKey) {
        return `${firstKey}: ${String(error.error[firstKey])}`;
      }
    }

    return fallback;
  }
}