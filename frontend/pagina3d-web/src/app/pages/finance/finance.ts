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
  BreakEvenResponse,
  FinancePeriod,
  FinancialPeriodPayload,
  FinancialAccount,
  FinancialAccountPayload,
  FinancialCategory,
  FinancialCategoryPayload,
  FinancialAttachment,
  FinancialGoal,
  FinancialGoalPayload,
  FinanceAdjustmentDirection,
  FinanceCategoryAmount,
  FinanceCollectionItem,
  FinanceCostItem,
  FinanceDashboardResponse,
  FinanceMovement,
  FinanceMovementFilters,
  FinanceMovementPayload,
  FinanceMovementStatus,
  FinanceMovementType,
  FinanceService,
  InventoryFinanceItem,
  PaymentMethod,
  PaymentMethodPayload,
  ProfitDistribution,
  ProfitDistributionPayload,
  ReserveFund,
  ReserveFundPayload,
  ReserveFundTransaction,
  ReserveFundTransactionPayload,
  ProfitabilityClientItem,
  ProfitabilityOrderItem,
} from '../../core/services/finance.service';

type FinanceTab =
  | 'summary'
  | 'cashflow'
  | 'movements'
  | 'collections'
  | 'accounts'
  | 'categories'
  | 'paymentMethods'
  | 'costs'
  | 'profitability'
  | 'reserves'
  | 'goals'
  | 'distributions'
  | 'attachments'
  | 'periods';

type FinanceDrawer =
  | 'none'
  | 'movement'
  | 'account'
  | 'category'
  | 'paymentMethod'
  | 'period'
  | 'reserveFund'
  | 'reserveTransaction'
  | 'goal'
  | 'profitDistribution'
  | 'attachment';

type DrawerMode = 'create' | 'edit' | 'view';

interface MovementFormModel {
  id?: number;
  account: number | null;
  destination_account: number | null;
  movement_type: FinanceMovementType;
  status: FinanceMovementStatus;
  origin: string;
  category: number | null;
  payment_method: number | null;
  amount: number | string;
  fee_amount: number | string;
  currency: string;
  transaction_date: string;
  due_date: string | null;
  paid_date: string | null;
  adjustment_direction: FinanceAdjustmentDirection | null;
  affects_balance: boolean;
  description: string;
  notes: string;
  reference_number: string;
  receipt_number: string;
  client: number | null;
  order: number | null;
  inventory_item: number | null;
  reserve_fund: number | null;
  profit_distribution: number | null;
  is_reconciled: boolean;
}

interface AccountFormModel {
  id?: number;
  name: string;
  account_type: string;
  currency: string;
  initial_balance: number | string;
  include_in_cashflow: boolean;
  is_default: boolean;
  description: string;
  active: boolean;
}

interface CategoryFormModel {
  id?: number;
  parent: number | null;
  name: string;
  category_type: string;
  description: string;
  active: boolean;
}

interface PaymentMethodFormModel {
  id?: number;
  name: string;
  method_type: string;
  fee_percent: number | string;
  fixed_fee: number | string;
  notes: string;
  active: boolean;
}

interface PeriodFormModel {
  id?: number;
  name: string;
  period_type: string;
  start_date: string;
  end_date: string;
  status: string;
  notes: string;
}

interface ReserveFundFormModel {
  id?: number;
  account: number | null;
  name: string;
  target_amount: number | string;
  current_amount: number | string;
  monthly_contribution: number | string;
  purpose: string;
  active: boolean;
}

interface ReserveTransactionFormModel {
  id?: number;
  reserve_fund: number | null;
  transaction_type: string;
  amount: number | string;
  date: string;
  account: number | null;
  create_financial_movement: boolean;
  notes: string;
}

interface GoalFormModel {
  id?: number;
  goal_type: string;
  name: string;
  target_amount: number | string;
  current_amount: number | string;
  target_quantity: number;
  current_quantity: number;
  period_start: string;
  period_end: string;
  status: string;
  active: boolean;
  notes: string;
}

interface ProfitDistributionFormModel {
  id?: number;
  account: number | null;
  create_financial_movement: boolean;
  reserve_fund: number | null;
  recipient_type: string;
  recipient_name: string;
  amount: number | string;
  percentage: number | string;
  period_start: string | null;
  period_end: string | null;
  due_date: string | null;
  paid_date: string | null;
  payment_status: string;
  notes: string;
}

type AttachmentLinkType = 'movement' | 'reserve_fund' | 'financial_goal' | 'profit_distribution';

interface AttachmentFormModel {
  link_type: AttachmentLinkType;
  movement: number | null;
  reserve_fund: number | null;
  financial_goal: number | null;
  profit_distribution: number | null;
  file: File | null;
  description: string;
}

interface CashflowProjectionRow {
  date: string;
  income: number;
  expense: number;
  balance: number;
  warning: 'ok' | 'attention' | 'critical';
}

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

  profitabilityOrders: ProfitabilityOrderItem[] = [];
  profitabilityClients: ProfitabilityClientItem[] = [];
  breakEven: BreakEvenResponse | null = null;

  reserveFunds: ReserveFund[] = [];
  reserveTransactions: ReserveFundTransaction[] = [];
  financialGoals: FinancialGoal[] = [];
  profitDistributions: ProfitDistribution[] = [];
  attachments: FinancialAttachment[] = [];
  periods: FinancePeriod[] = [];
  inventoryItems: InventoryFinanceItem[] = [];
  cashflowPendingMovements: FinanceMovement[] = [];

  loading = false;
  loadingMovements = false;
  savingDrawer = false;

  error = '';
  drawerError = '';
  movementError = '';

  selectedMonth = '';
  activeTab: FinanceTab = 'summary';

  activeDrawer: FinanceDrawer = 'none';
  drawerMode: DrawerMode = 'create';

  selectedMovement: FinanceMovement | null = null;
  selectedAccount: FinancialAccount | null = null;
  selectedCategory: FinancialCategory | null = null;
  selectedPaymentMethod: PaymentMethod | null = null;
  selectedPeriod: FinancePeriod | null = null;
  selectedReserveFund: ReserveFund | null = null;
  selectedReserveTransaction: ReserveFundTransaction | null = null;
  selectedGoal: FinancialGoal | null = null;
  selectedProfitDistribution: ProfitDistribution | null = null;
  selectedAttachment: FinancialAttachment | null = null;

  movementFilters: FinanceMovementFilters = {
    movement_type: '',
    status: '',
    account: '',
    category: '',
    search: '',
    origin: '',
  };

  movementForm: MovementFormModel = this.getEmptyMovementForm();
  accountForm: AccountFormModel = this.getEmptyAccountForm();
  categoryForm: CategoryFormModel = this.getEmptyCategoryForm();
  paymentMethodForm: PaymentMethodFormModel = this.getEmptyPaymentMethodForm();
  periodForm: PeriodFormModel = this.getEmptyPeriodForm();
  reserveFundForm: ReserveFundFormModel = this.getEmptyReserveFundForm();
  reserveTransactionForm: ReserveTransactionFormModel = this.getEmptyReserveTransactionForm();
  goalForm: GoalFormModel = this.getEmptyGoalForm();
  profitDistributionForm: ProfitDistributionFormModel = this.getEmptyProfitDistributionForm();
  attachmentForm: AttachmentFormModel = this.getEmptyAttachmentForm();

  constructor(
    private financeService: FinanceService,
    private zone: NgZone,
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    this.selectedMonth = this.getCurrentMonthValue();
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

    this.financeService.getDashboard(range.startDate, range.endDate).subscribe({
      next: (dashboard: FinanceDashboardResponse) => {
        this.zone.run(() => {
          this.dashboard = dashboard;
          this.loading = false;
          this.loadExtraData();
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
    this.loadCollections();
    this.loadCosts();
    this.loadReserves();
    this.loadGoals();
    this.loadDistributions();
    this.loadAttachments();
    this.loadPeriods();
    this.loadInventoryItems();
    this.loadCashflowPendingMovements();

    if (this.activeTab === 'profitability') {
      this.loadProfitability();
    }
  }

  loadCatalogs(): void {
    this.financeService.getAccounts().subscribe({
      next: (accounts: FinancialAccount[]) => {
        this.zone.run(() => {
          this.accounts = accounts;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });

    this.financeService.getFinancialCategories().subscribe({
      next: (categories: FinancialCategory[]) => {
        this.zone.run(() => {
          this.financialCategories = categories;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });

    this.financeService.getPaymentMethods().subscribe({
      next: (methods: PaymentMethod[]) => {
        this.zone.run(() => {
          this.paymentMethods = methods;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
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

  loadCollections(): void {
    this.financeService.getCollections().subscribe({
      next: (items: FinanceCollectionItem[]) => {
        this.zone.run(() => {
          this.collections = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  loadCosts(): void {
    this.financeService.getPendingCosts().subscribe({
      next: (items: FinanceCostItem[]) => {
        this.zone.run(() => {
          this.pendingCosts = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });

    this.financeService.getOverdueCosts().subscribe({
      next: (items: FinanceCostItem[]) => {
        this.zone.run(() => {
          this.overdueCosts = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  loadProfitability(): void {
    const range = this.getMonthRange(this.selectedMonth);

    this.financeService.getProfitabilityOrders(range.startDate, range.endDate).subscribe({
      next: (response) => {
        this.zone.run(() => {
          this.profitabilityOrders = response.items ?? [];
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });

    this.financeService.getProfitabilityClients(range.startDate, range.endDate).subscribe({
      next: (response) => {
        this.zone.run(() => {
          this.profitabilityClients = response.items ?? [];
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });

    this.financeService.getBreakEven(range.startDate, range.endDate).subscribe({
      next: (response) => {
        this.zone.run(() => {
          this.breakEven = response;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }


  loadReserves(): void {
    this.financeService.getReserveFunds().subscribe({
      next: (items: ReserveFund[]) => {
        this.zone.run(() => {
          this.reserveFunds = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });

    this.financeService.getReserveFundTransactions().subscribe({
      next: (items: ReserveFundTransaction[]) => {
        this.zone.run(() => {
          this.reserveTransactions = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  loadGoals(): void {
    this.financeService.getFinancialGoals().subscribe({
      next: (items: FinancialGoal[]) => {
        this.zone.run(() => {
          this.financialGoals = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  loadDistributions(): void {
    this.financeService.getProfitDistributions().subscribe({
      next: (items: ProfitDistribution[]) => {
        this.zone.run(() => {
          this.profitDistributions = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  loadAttachments(): void {
    this.financeService.getFinancialAttachments().subscribe({
      next: (items: FinancialAttachment[]) => {
        this.zone.run(() => {
          this.attachments = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }



  loadPeriods(): void {
    this.financeService.getPeriods().subscribe({
      next: (items: FinancePeriod[]) => {
        this.zone.run(() => {
          this.periods = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  loadInventoryItems(): void {
    this.financeService.getInventoryItems().subscribe({
      next: (items: InventoryFinanceItem[]) => {
        this.zone.run(() => {
          this.inventoryItems = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  loadCashflowPendingMovements(): void {
    const today = this.getTodayValue();
    const endDate = this.addDaysToDate(today, 60);

    this.financeService.getMovements({
      status: 'pending',
      start_date: today,
      end_date: endDate,
    }).subscribe({
      next: (items: FinanceMovement[]) => {
        this.zone.run(() => {
          this.cashflowPendingMovements = items;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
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

    if (tab === 'profitability') {
      this.loadProfitability();
    }

    if (tab === 'reserves') {
      this.loadReserves();
    }

    if (tab === 'goals') {
      this.loadGoals();
    }

    if (tab === 'distributions') {
      this.loadDistributions();
    }

    if (tab === 'attachments') {
      this.loadAttachments();
    }

    if (tab === 'periods') {
      this.loadPeriods();
    }

    if (tab === 'cashflow') {
      this.loadCashflowPendingMovements();
    }
  }

  isTabActive(tab: FinanceTab): boolean {
    return this.activeTab === tab;
  }

  /* =========================
     DRAWERS
  ========================= */

  closeDrawer(): void {
    this.activeDrawer = 'none';
    this.drawerMode = 'create';
    this.drawerError = '';
    this.savingDrawer = false;
    this.selectedMovement = null;
    this.selectedAccount = null;
    this.selectedCategory = null;
    this.selectedPaymentMethod = null;
    this.selectedPeriod = null;
    this.selectedReserveFund = null;
    this.selectedReserveTransaction = null;
    this.selectedGoal = null;
    this.selectedProfitDistribution = null;
    this.selectedAttachment = null;
    this.movementForm = this.getEmptyMovementForm();
    this.accountForm = this.getEmptyAccountForm();
    this.categoryForm = this.getEmptyCategoryForm();
    this.paymentMethodForm = this.getEmptyPaymentMethodForm();
    this.periodForm = this.getEmptyPeriodForm();
    this.reserveFundForm = this.getEmptyReserveFundForm();
    this.reserveTransactionForm = this.getEmptyReserveTransactionForm();
    this.goalForm = this.getEmptyGoalForm();
    this.profitDistributionForm = this.getEmptyProfitDistributionForm();
    this.attachmentForm = this.getEmptyAttachmentForm();
  }

  get drawerTitle(): string {
    if (this.activeDrawer === 'movement') {
      if (this.drawerMode === 'view') {
        return 'Detalle del movimiento';
      }
      return this.drawerMode === 'edit' ? 'Editar movimiento' : 'Nuevo movimiento';
    }

    if (this.activeDrawer === 'account') {
      return this.drawerMode === 'edit' ? 'Editar cuenta' : 'Nueva cuenta';
    }

    if (this.activeDrawer === 'category') {
      return this.drawerMode === 'edit' ? 'Editar categoría' : 'Nueva categoría';
    }

    if (this.activeDrawer === 'paymentMethod') {
      return this.drawerMode === 'edit' ? 'Editar método de pago' : 'Nuevo método de pago';
    }

    if (this.activeDrawer === 'period') {
      return this.drawerMode === 'edit' ? 'Editar período financiero' : 'Nuevo período financiero';
    }

    if (this.activeDrawer === 'reserveFund') {
      return this.drawerMode === 'edit' ? 'Editar fondo de reserva' : 'Nuevo fondo de reserva';
    }

    if (this.activeDrawer === 'reserveTransaction') {
      return this.drawerMode === 'edit' ? 'Editar movimiento de reserva' : 'Nuevo movimiento de reserva';
    }

    if (this.activeDrawer === 'goal') {
      return this.drawerMode === 'edit' ? 'Editar objetivo financiero' : 'Nuevo objetivo financiero';
    }

    if (this.activeDrawer === 'profitDistribution') {
      return this.drawerMode === 'edit' ? 'Editar distribución de ganancia' : 'Nueva distribución de ganancia';
    }

    if (this.activeDrawer === 'attachment') {
      return 'Nuevo comprobante';
    }

    return '';
  }

  get drawerSubtitle(): string {
    if (this.activeDrawer === 'movement') {
      return 'Ingresos, egresos, transferencias y ajustes de caja.';
    }

    if (this.activeDrawer === 'account') {
      return 'Cajas, bancos, billeteras y cuentas de reserva.';
    }

    if (this.activeDrawer === 'category') {
      return 'Clasificación de ingresos, egresos, transferencias y ajustes.';
    }

    if (this.activeDrawer === 'paymentMethod') {
      return 'Formas de cobro/pago y comisiones asociadas.';
    }

    if (this.activeDrawer === 'period') {
      return 'Meses, trimestres o cierres para controlar resultados sin recalcular todo a mano.';
    }

    if (this.activeDrawer === 'reserveFund') {
      return 'Separá plata para emergencia, inversión, impuestos o compras grandes.';
    }

    if (this.activeDrawer === 'reserveTransaction') {
      return 'Aportes, retiros y ajustes sobre fondos de reserva.';
    }

    if (this.activeDrawer === 'goal') {
      return 'Ventas, cobranza, ahorro, ganancia o punto de equilibrio.';
    }

    if (this.activeDrawer === 'profitDistribution') {
      return 'Retiros, socios, empleados, empresa o reinversión.';
    }

    if (this.activeDrawer === 'attachment') {
      return 'Facturas, tickets, recibos y comprobantes vinculados a finanzas.';
    }

    return '';
  }

  /* =========================
     MOVEMENTS
  ========================= */

  openMovementForm(type: FinanceMovementType = 'expense'): void {
    this.activeDrawer = 'movement';
    this.drawerMode = 'create';
    this.selectedMovement = null;
    this.movementForm = this.getEmptyMovementForm(type);

    if (this.activeAccounts.length > 0) {
      this.movementForm.account = this.activeAccounts[0].id;
    }

    this.drawerError = '';
  }

  openMovementDetail(movement: FinanceMovement): void {
    this.activeDrawer = 'movement';
    this.drawerMode = 'view';
    this.selectedMovement = movement;
    this.drawerError = '';

    this.financeService.getMovement(movement.id).subscribe({
      next: (fullMovement: FinanceMovement) => {
        this.zone.run(() => {
          this.selectedMovement = fullMovement;
          this.cdr.detectChanges();
        });
      },
      error: () => {
        this.selectedMovement = movement;
      },
    });
  }

  editSelectedMovement(): void {
    if (!this.selectedMovement) {
      return;
    }

    this.drawerMode = 'edit';
    this.movementForm = this.mapMovementToForm(this.selectedMovement);
  }

  onMovementTypeChange(): void {
    this.movementForm.category = null;
    this.movementForm.destination_account = null;

    if (this.movementForm.movement_type !== 'transfer') {
      this.movementForm.destination_account = null;
    }

    if (this.movementForm.movement_type !== 'adjustment') {
      this.movementForm.adjustment_direction = null;
    }

    if (this.movementForm.movement_type === 'transfer') {
      this.movementForm.payment_method = null;
      this.movementForm.category = null;
    }

    if (this.movementForm.movement_type === 'adjustment') {
      this.movementForm.category = null;
      this.movementForm.payment_method = null;
      this.movementForm.adjustment_direction = 'increase';
    }
  }

  saveMovement(): void {
    this.drawerError = '';

    const validationError = this.validateMovementForm();

    if (validationError) {
      this.drawerError = validationError;
      return;
    }

    this.savingDrawer = true;
    const payload = this.buildMovementPayload();

    const request$ = this.drawerMode === 'edit' && this.movementForm.id
      ? this.financeService.updateMovement(this.movementForm.id, payload)
      : this.financeService.createMovement(payload);

    request$.subscribe({
      next: () => {
        this.zone.run(() => {
          this.savingDrawer = false;
          this.closeDrawer();
          this.loadAll();
          this.loadMovements();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.drawerError = this.getApiErrorMessage(
            error,
            'No se pudo guardar el movimiento.',
          );
          this.savingDrawer = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  completeMovement(movement: FinanceMovement): void {
    if (movement.status === 'completed' || movement.status === 'cancelled') {
      return;
    }

    this.financeService.completeMovement(movement.id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadAll();
          this.loadMovements();
          this.closeDrawer();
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

    const confirmed = window.confirm(`¿Cancelar el movimiento "${movement.description}"?`);

    if (!confirmed) {
      return;
    }

    this.financeService.cancelMovement(movement.id, 'Cancelado desde Finanzas.').subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadAll();
          this.loadMovements();
          this.closeDrawer();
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



  toggleMovementReconciliation(movement: FinanceMovement, event?: Event): void {
    event?.stopPropagation();

    const nextValue = !movement.is_reconciled;

    this.financeService.updateMovement(movement.id, {
      is_reconciled: nextValue,
      reconciled_at: nextValue ? new Date().toISOString() : null,
    }).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadMovements();
          this.loadAll();
          if (this.selectedMovement?.id === movement.id) {
            this.financeService.getMovement(movement.id).subscribe((fullMovement) => {
              this.selectedMovement = fullMovement;
              this.cdr.detectChanges();
            });
          }
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.movementError = 'No se pudo actualizar la conciliación.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  openInventoryPurchaseForm(): void {
    this.openMovementForm('expense');
    this.movementForm.origin = 'inventory_purchase';
    this.movementForm.description = 'Compra de inventario';

    const inventoryCategory = this.activeFinancialCategories.find((category) =>
      category.category_type === 'expense' &&
      category.name.toLowerCase().includes('material'),
    );

    if (inventoryCategory) {
      this.movementForm.category = inventoryCategory.id;
    }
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
      origin: '',
    };

    this.loadMovements();
  }

  private getEmptyMovementForm(type: FinanceMovementType = 'expense'): MovementFormModel {
    return {
      account: null,
      destination_account: null,
      movement_type: type,
      status: 'completed',
      origin: 'manual',
      category: null,
      payment_method: null,
      amount: '',
      fee_amount: 0,
      currency: 'ARS',
      transaction_date: this.getTodayValue(),
      due_date: null,
      paid_date: this.getTodayValue(),
      adjustment_direction: type === 'adjustment' ? 'increase' : null,
      affects_balance: true,
      description: '',
      notes: '',
      reference_number: '',
      receipt_number: '',
      client: null,
      order: null,
      inventory_item: null,
      reserve_fund: null,
      profit_distribution: null,
      is_reconciled: false,
    };
  }

  private mapMovementToForm(movement: FinanceMovement): MovementFormModel {
    return {
      id: movement.id,
      account: movement.account,
      destination_account: movement.destination_account ?? null,
      movement_type: movement.movement_type,
      status: movement.status,
      origin: movement.origin || 'manual',
      category: movement.category ?? null,
      payment_method: movement.payment_method ?? null,
      amount: movement.amount,
      fee_amount: movement.fee_amount ?? 0,
      currency: movement.currency || 'ARS',
      transaction_date: movement.transaction_date,
      due_date: movement.due_date,
      paid_date: movement.paid_date,
      adjustment_direction: movement.adjustment_direction ?? null,
      affects_balance: movement.affects_balance ?? true,
      description: movement.description,
      notes: movement.notes ?? '',
      reference_number: movement.reference_number ?? '',
      receipt_number: movement.receipt_number ?? '',
      client: movement.client ?? null,
      order: movement.order ?? null,
      inventory_item: movement.inventory_item ?? null,
      reserve_fund: movement.reserve_fund ?? null,
      profit_distribution: movement.profit_distribution ?? null,
      is_reconciled: movement.is_reconciled ?? false,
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

    if (
      this.movementForm.movement_type === 'adjustment' &&
      !this.movementForm.adjustment_direction
    ) {
      return 'Indicá si el ajuste aumenta o disminuye caja.';
    }

    return '';
  }

  private buildMovementPayload(): FinanceMovementPayload {
    const status = this.movementForm.status ?? 'completed';
    const transactionDate = this.movementForm.transaction_date;

    const payload: FinanceMovementPayload = {
      account: Number(this.movementForm.account),
      destination_account: this.movementForm.destination_account
        ? Number(this.movementForm.destination_account)
        : null,
      movement_type: this.movementForm.movement_type,
      status,
      origin: this.movementForm.origin || 'manual',
      category: this.movementForm.category ? Number(this.movementForm.category) : null,
      payment_method: this.movementForm.payment_method ? Number(this.movementForm.payment_method) : null,
      amount: Number(this.movementForm.amount),
      fee_amount: Number(this.movementForm.fee_amount ?? 0),
      currency: this.movementForm.currency || 'ARS',
      transaction_date: transactionDate,
      due_date: this.movementForm.due_date || null,
      paid_date: status === 'completed' ? transactionDate : null,
      adjustment_direction: this.movementForm.movement_type === 'adjustment'
        ? this.movementForm.adjustment_direction
        : null,
      affects_balance: this.movementForm.affects_balance,
      description: String(this.movementForm.description ?? '').trim(),
      notes: this.movementForm.notes || '',
      reference_number: this.movementForm.reference_number || '',
      receipt_number: this.movementForm.receipt_number || '',
      client: null,
      order: null,
      inventory_item: this.movementForm.inventory_item || null,
      reserve_fund: this.movementForm.reserve_fund || null,
      profit_distribution: this.movementForm.profit_distribution || null,
      is_reconciled: this.movementForm.is_reconciled,
      reconciled_at: this.movementForm.is_reconciled ? new Date().toISOString() : null,
    };

    if (payload.movement_type === 'transfer') {
      payload.category = null;
      payload.payment_method = null;
      payload.adjustment_direction = null;
    }

    if (payload.movement_type === 'adjustment') {
      payload.category = null;
      payload.payment_method = null;
      payload.destination_account = null;
    }

    if (payload.movement_type === 'income' || payload.movement_type === 'expense') {
      payload.destination_account = null;
      payload.adjustment_direction = null;
    }

    return payload;
  }

  /* =========================
     ACCOUNTS
  ========================= */

  openAccountDrawer(account?: FinancialAccount): void {
    this.activeDrawer = 'account';
    this.drawerMode = account ? 'edit' : 'create';
    this.selectedAccount = account ?? null;
    this.drawerError = '';
    this.accountForm = account
      ? this.mapAccountToForm(account)
      : this.getEmptyAccountForm();
  }

  saveAccount(): void {
    this.drawerError = '';

    if (!this.accountForm.name.trim()) {
      this.drawerError = 'Agregá un nombre para la cuenta.';
      return;
    }

    this.savingDrawer = true;

    const payload: FinancialAccountPayload = {
      name: this.accountForm.name.trim(),
      account_type: this.accountForm.account_type,
      currency: this.accountForm.currency || 'ARS',
      initial_balance: Number(this.accountForm.initial_balance ?? 0),
      include_in_cashflow: this.accountForm.include_in_cashflow,
      is_default: this.accountForm.is_default,
      description: this.accountForm.description || '',
      active: this.accountForm.active,
    };

    const request$ = this.drawerMode === 'edit' && this.accountForm.id
      ? this.financeService.updateAccount(this.accountForm.id, payload)
      : this.financeService.createAccount(payload);

    request$.subscribe({
      next: () => {
        this.zone.run(() => {
          this.savingDrawer = false;
          this.closeDrawer();
          this.loadCatalogs();
          this.loadAll();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.drawerError = this.getApiErrorMessage(error, 'No se pudo guardar la cuenta.');
          this.savingDrawer = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  recalculateAccount(account: FinancialAccount): void {
    this.financeService.recalculateAccount(account.id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadCatalogs();
          this.loadAll();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  private getEmptyAccountForm(): AccountFormModel {
    return {
      name: '',
      account_type: 'cash',
      currency: 'ARS',
      initial_balance: 0,
      include_in_cashflow: true,
      is_default: false,
      description: '',
      active: true,
    };
  }

  private mapAccountToForm(account: FinancialAccount): AccountFormModel {
    return {
      id: account.id,
      name: account.name,
      account_type: account.account_type,
      currency: account.currency,
      initial_balance: account.initial_balance,
      include_in_cashflow: account.include_in_cashflow,
      is_default: account.is_default,
      description: account.description ?? '',
      active: account.active,
    };
  }

  /* =========================
     CATEGORIES
  ========================= */

  openCategoryDrawer(category?: FinancialCategory): void {
    this.activeDrawer = 'category';
    this.drawerMode = category ? 'edit' : 'create';
    this.selectedCategory = category ?? null;
    this.drawerError = '';
    this.categoryForm = category
      ? this.mapCategoryToForm(category)
      : this.getEmptyCategoryForm();
  }

  saveCategory(): void {
    this.drawerError = '';

    if (!this.categoryForm.name.trim()) {
      this.drawerError = 'Agregá un nombre para la categoría.';
      return;
    }

    this.savingDrawer = true;

    const payload: FinancialCategoryPayload = {
      parent: this.categoryForm.parent || null,
      name: this.categoryForm.name.trim(),
      category_type: this.categoryForm.category_type,
      description: this.categoryForm.description || '',
      active: this.categoryForm.active,
    };

    const request$ = this.drawerMode === 'edit' && this.categoryForm.id
      ? this.financeService.updateFinancialCategory(this.categoryForm.id, payload)
      : this.financeService.createFinancialCategory(payload);

    request$.subscribe({
      next: () => {
        this.zone.run(() => {
          this.savingDrawer = false;
          this.closeDrawer();
          this.loadCatalogs();
          this.loadAll();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.drawerError = this.getApiErrorMessage(error, 'No se pudo guardar la categoría.');
          this.savingDrawer = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  private getEmptyCategoryForm(): CategoryFormModel {
    return {
      parent: null,
      name: '',
      category_type: 'expense',
      description: '',
      active: true,
    };
  }

  private mapCategoryToForm(category: FinancialCategory): CategoryFormModel {
    return {
      id: category.id,
      parent: category.parent ?? null,
      name: category.name,
      category_type: category.category_type,
      description: category.description ?? '',
      active: category.active,
    };
  }

  /* =========================
     PAYMENT METHODS
  ========================= */

  openPaymentMethodDrawer(method?: PaymentMethod): void {
    this.activeDrawer = 'paymentMethod';
    this.drawerMode = method ? 'edit' : 'create';
    this.selectedPaymentMethod = method ?? null;
    this.drawerError = '';
    this.paymentMethodForm = method
      ? this.mapPaymentMethodToForm(method)
      : this.getEmptyPaymentMethodForm();
  }

  savePaymentMethod(): void {
    this.drawerError = '';

    if (!this.paymentMethodForm.name.trim()) {
      this.drawerError = 'Agregá un nombre para el método de pago.';
      return;
    }

    this.savingDrawer = true;

    const payload: PaymentMethodPayload = {
      name: this.paymentMethodForm.name.trim(),
      method_type: this.paymentMethodForm.method_type,
      fee_percent: Number(this.paymentMethodForm.fee_percent ?? 0),
      fixed_fee: Number(this.paymentMethodForm.fixed_fee ?? 0),
      notes: this.paymentMethodForm.notes || '',
      active: this.paymentMethodForm.active,
    };

    const request$ = this.drawerMode === 'edit' && this.paymentMethodForm.id
      ? this.financeService.updatePaymentMethod(this.paymentMethodForm.id, payload)
      : this.financeService.createPaymentMethod(payload);

    request$.subscribe({
      next: () => {
        this.zone.run(() => {
          this.savingDrawer = false;
          this.closeDrawer();
          this.loadCatalogs();
          this.loadAll();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.drawerError = this.getApiErrorMessage(error, 'No se pudo guardar el método de pago.');
          this.savingDrawer = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  private getEmptyPaymentMethodForm(): PaymentMethodFormModel {
    return {
      name: '',
      method_type: 'cash',
      fee_percent: 0,
      fixed_fee: 0,
      notes: '',
      active: true,
    };
  }

  private mapPaymentMethodToForm(method: PaymentMethod): PaymentMethodFormModel {
    return {
      id: method.id,
      name: method.name,
      method_type: method.method_type,
      fee_percent: method.fee_percent,
      fixed_fee: method.fixed_fee,
      notes: method.notes ?? '',
      active: method.active,
    };
  }



  /* =========================
     PERIODS
  ========================= */

  openPeriodDrawer(period?: FinancePeriod): void {
    this.activeDrawer = 'period';
    this.drawerMode = period ? 'edit' : 'create';
    this.selectedPeriod = period ?? null;
    this.drawerError = '';
    this.periodForm = period ? this.mapPeriodToForm(period) : this.getEmptyPeriodForm();
  }

  savePeriod(): void {
    this.drawerError = '';

    if (!this.periodForm.name.trim()) {
      this.drawerError = 'Agregá un nombre para el período.';
      return;
    }

    if (!this.periodForm.start_date || !this.periodForm.end_date) {
      this.drawerError = 'Completá fecha de inicio y fin.';
      return;
    }

    this.savingDrawer = true;

    const payload: FinancialPeriodPayload = {
      name: this.periodForm.name.trim(),
      period_type: this.periodForm.period_type,
      start_date: this.periodForm.start_date,
      end_date: this.periodForm.end_date,
      status: this.periodForm.status,
      notes: this.periodForm.notes || '',
    };

    const request$ = this.drawerMode === 'edit' && this.periodForm.id
      ? this.financeService.updatePeriod(this.periodForm.id, payload)
      : this.financeService.createPeriod(payload);

    request$.subscribe({
      next: () => {
        this.zone.run(() => {
          this.savingDrawer = false;
          this.closeDrawer();
          this.loadPeriods();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => this.handleDrawerError(error, 'No se pudo guardar el período.'),
    });
  }

  closeFinancialPeriod(period: FinancePeriod, event?: Event): void {
    event?.stopPropagation();

    if (!period.id || period.status === 'closed') {
      return;
    }

    const confirmed = window.confirm(`¿Cerrar el período "${period.name || period.start_date}"?`);

    if (!confirmed) {
      return;
    }

    this.financeService.closePeriod(period.id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadPeriods();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  private getEmptyPeriodForm(): PeriodFormModel {
    const range = this.getMonthRange(this.selectedMonth || this.getCurrentMonthValue());

    return {
      name: this.selectedMonth || this.getCurrentMonthValue(),
      period_type: 'monthly',
      start_date: range.startDate,
      end_date: range.endDate,
      status: 'open',
      notes: '',
    };
  }

  private mapPeriodToForm(period: FinancePeriod): PeriodFormModel {
    return {
      id: period.id,
      name: period.name || '',
      period_type: period.period_type || 'monthly',
      start_date: period.start_date,
      end_date: period.end_date,
      status: period.status || 'open',
      notes: period.notes || '',
    };
  }

  /* =========================
     RESERVES
  ========================= */

  openReserveFundDrawer(fund?: ReserveFund): void {
    this.activeDrawer = 'reserveFund';
    this.drawerMode = fund ? 'edit' : 'create';
    this.selectedReserveFund = fund ?? null;
    this.drawerError = '';
    this.reserveFundForm = fund ? this.mapReserveFundToForm(fund) : this.getEmptyReserveFundForm();
  }

  openReserveTransactionDrawer(fund?: ReserveFund, transaction?: ReserveFundTransaction): void {
    this.activeDrawer = 'reserveTransaction';
    this.drawerMode = transaction ? 'edit' : 'create';
    this.selectedReserveFund = fund ?? this.getReserveFundById(transaction?.reserve_fund);
    this.selectedReserveTransaction = transaction ?? null;
    this.drawerError = '';
    this.reserveTransactionForm = transaction
      ? this.mapReserveTransactionToForm(transaction)
      : this.getEmptyReserveTransactionForm(fund?.id ?? null);
  }

  saveReserveFund(): void {
    this.drawerError = '';

    if (!this.reserveFundForm.name.trim()) {
      this.drawerError = 'Agregá un nombre para el fondo.';
      return;
    }

    this.savingDrawer = true;

    const payload: ReserveFundPayload = {
      account: this.reserveFundForm.account || null,
      name: this.reserveFundForm.name.trim(),
      target_amount: Number(this.reserveFundForm.target_amount ?? 0),
      current_amount: Number(this.reserveFundForm.current_amount ?? 0),
      monthly_contribution: Number(this.reserveFundForm.monthly_contribution ?? 0),
      purpose: this.reserveFundForm.purpose || '',
      active: this.reserveFundForm.active,
    };

    const request$ = this.drawerMode === 'edit' && this.reserveFundForm.id
      ? this.financeService.updateReserveFund(this.reserveFundForm.id, payload)
      : this.financeService.createReserveFund(payload);

    request$.subscribe({
      next: () => {
        this.zone.run(() => {
          this.savingDrawer = false;
          this.closeDrawer();
          this.loadReserves();
          this.loadAll();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.drawerError = this.getApiErrorMessage(error, 'No se pudo guardar el fondo de reserva.');
          this.savingDrawer = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  saveReserveTransaction(): void {
    this.drawerError = '';

    if (!this.reserveTransactionForm.reserve_fund) {
      this.drawerError = 'Seleccioná un fondo de reserva.';
      return;
    }

    if (Number(this.reserveTransactionForm.amount ?? 0) <= 0) {
      this.drawerError = 'El monto tiene que ser mayor a cero.';
      return;
    }

    const fund = this.getReserveFundById(this.reserveTransactionForm.reserve_fund);

    if (this.reserveTransactionForm.create_financial_movement && !fund?.account) {
      this.drawerError = 'Para conectar el fondo con caja, el fondo necesita una cuenta asociada.';
      return;
    }

    if (
      this.reserveTransactionForm.create_financial_movement &&
      this.reserveTransactionForm.transaction_type !== 'adjustment' &&
      !this.reserveTransactionForm.account
    ) {
      this.drawerError = 'Seleccioná la cuenta origen/destino para mover la plata.';
      return;
    }

    if (
      this.reserveTransactionForm.create_financial_movement &&
      this.reserveTransactionForm.transaction_type !== 'adjustment' &&
      fund?.account &&
      this.reserveTransactionForm.account === fund.account
    ) {
      this.drawerError = 'La cuenta externa no puede ser la misma que la cuenta asociada al fondo.';
      return;
    }

    this.savingDrawer = true;

    const transactionPayload: ReserveFundTransactionPayload = {
      reserve_fund: Number(this.reserveTransactionForm.reserve_fund),
      transaction_type: this.reserveTransactionForm.transaction_type,
      amount: Number(this.reserveTransactionForm.amount),
      date: this.reserveTransactionForm.date || this.getTodayValue(),
      notes: this.reserveTransactionForm.notes || '',
    };

    if (this.drawerMode === 'edit' && this.reserveTransactionForm.id) {
      this.financeService.updateReserveFundTransaction(this.reserveTransactionForm.id, transactionPayload).subscribe({
        next: () => this.afterReserveTransactionSaved(),
        error: (error: HttpErrorResponse) => this.handleDrawerError(error, 'No se pudo guardar el movimiento de reserva.'),
      });
      return;
    }

    if (!this.reserveTransactionForm.create_financial_movement || !fund?.account) {
      this.financeService.createReserveFundTransaction(transactionPayload).subscribe({
        next: () => this.afterReserveTransactionSaved(),
        error: (error: HttpErrorResponse) => this.handleDrawerError(error, 'No se pudo guardar el movimiento de reserva.'),
      });
      return;
    }

    const movementPayload = this.buildReserveTransactionMovementPayload(fund);

    this.financeService.createMovement(movementPayload).subscribe({
      next: (movement: FinanceMovement) => {
        this.financeService.createReserveFundTransaction({
          ...transactionPayload,
          movement: movement.id,
        }).subscribe({
          next: () => this.afterReserveTransactionSaved(),
          error: (error: HttpErrorResponse) => this.handleDrawerError(error, 'Se creó el movimiento financiero, pero no se pudo registrar el movimiento de reserva.'),
        });
      },
      error: (error: HttpErrorResponse) => this.handleDrawerError(error, 'No se pudo crear el movimiento financiero de reserva.'),
    });
  }

  private afterReserveTransactionSaved(): void {
    this.zone.run(() => {
      this.savingDrawer = false;
      this.closeDrawer();
      this.loadReserves();
      this.loadMovements();
      this.loadAll();
      this.cdr.detectChanges();
    });
  }

  private buildReserveTransactionMovementPayload(fund: ReserveFund): FinanceMovementPayload {
    const amount = Number(this.reserveTransactionForm.amount);
    const date = this.reserveTransactionForm.date || this.getTodayValue();
    const externalAccount = Number(this.reserveTransactionForm.account || 0);
    const fundAccount = Number(fund.account);
    const description = `${this.getReserveTransactionTypeLabel(this.reserveTransactionForm.transaction_type)} fondo ${fund.name}`;

    if (this.reserveTransactionForm.transaction_type === 'contribution') {
      return {
        account: externalAccount,
        destination_account: fundAccount,
        movement_type: 'transfer',
        status: 'completed',
        origin: 'reserve_fund',
        amount,
        currency: 'ARS',
        transaction_date: date,
        paid_date: date,
        description,
        notes: this.reserveTransactionForm.notes || '',
        reference_number: '',
        receipt_number: '',
        reserve_fund: fund.id,
      };
    }

    if (this.reserveTransactionForm.transaction_type === 'withdrawal') {
      return {
        account: fundAccount,
        destination_account: externalAccount,
        movement_type: 'transfer',
        status: 'completed',
        origin: 'reserve_fund',
        amount,
        currency: 'ARS',
        transaction_date: date,
        paid_date: date,
        description,
        notes: this.reserveTransactionForm.notes || '',
        reference_number: '',
        receipt_number: '',
        reserve_fund: fund.id,
      };
    }

    return {
      account: fundAccount,
      destination_account: null,
      movement_type: 'adjustment',
      adjustment_direction: 'increase',
      status: 'completed',
      origin: 'reserve_fund',
      amount,
      currency: 'ARS',
      transaction_date: date,
      paid_date: date,
      description,
      notes: this.reserveTransactionForm.notes || '',
      reference_number: '',
      receipt_number: '',
      reserve_fund: fund.id,
    };
  }

  private getEmptyReserveFundForm(): ReserveFundFormModel {
    return {
      account: null,
      name: '',
      target_amount: 0,
      current_amount: 0,
      monthly_contribution: 0,
      purpose: '',
      active: true,
    };
  }

  private mapReserveFundToForm(fund: ReserveFund): ReserveFundFormModel {
    return {
      id: fund.id,
      account: fund.account ?? null,
      name: fund.name,
      target_amount: fund.target_amount,
      current_amount: fund.current_amount,
      monthly_contribution: fund.monthly_contribution,
      purpose: fund.purpose ?? '',
      active: fund.active,
    };
  }

  private getEmptyReserveTransactionForm(reserveFundId: number | null = null): ReserveTransactionFormModel {
    return {
      reserve_fund: reserveFundId,
      transaction_type: 'contribution',
      amount: '',
      date: this.getTodayValue(),
      account: this.activeAccounts[0]?.id ?? null,
      create_financial_movement: true,
      notes: '',
    };
  }

  private mapReserveTransactionToForm(transaction: ReserveFundTransaction): ReserveTransactionFormModel {
    return {
      id: transaction.id,
      reserve_fund: transaction.reserve_fund,
      transaction_type: transaction.transaction_type,
      amount: transaction.amount,
      date: transaction.date,
      account: null,
      create_financial_movement: false,
      notes: transaction.notes ?? '',
    };
  }

  /* =========================
     GOALS
  ========================= */

  openGoalDrawer(goal?: FinancialGoal): void {
    this.activeDrawer = 'goal';
    this.drawerMode = goal ? 'edit' : 'create';
    this.selectedGoal = goal ?? null;
    this.drawerError = '';
    this.goalForm = goal ? this.mapGoalToForm(goal) : this.getEmptyGoalForm();
  }

  saveGoal(): void {
    this.drawerError = '';

    if (!this.goalForm.name.trim()) {
      this.drawerError = 'Agregá un nombre para el objetivo.';
      return;
    }

    if (!this.goalForm.period_start || !this.goalForm.period_end) {
      this.drawerError = 'Completá el período del objetivo.';
      return;
    }

    this.savingDrawer = true;

    const payload: FinancialGoalPayload = {
      goal_type: this.goalForm.goal_type,
      name: this.goalForm.name.trim(),
      target_amount: Number(this.goalForm.target_amount ?? 0),
      current_amount: Number(this.goalForm.current_amount ?? 0),
      target_quantity: Number(this.goalForm.target_quantity ?? 0),
      current_quantity: Number(this.goalForm.current_quantity ?? 0),
      period_start: this.goalForm.period_start,
      period_end: this.goalForm.period_end,
      status: this.goalForm.status,
      active: this.goalForm.active,
      notes: this.goalForm.notes || '',
    };

    const request$ = this.drawerMode === 'edit' && this.goalForm.id
      ? this.financeService.updateFinancialGoal(this.goalForm.id, payload)
      : this.financeService.createFinancialGoal(payload);

    request$.subscribe({
      next: () => {
        this.zone.run(() => {
          this.savingDrawer = false;
          this.closeDrawer();
          this.loadGoals();
          this.loadAll();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.drawerError = this.getApiErrorMessage(error, 'No se pudo guardar el objetivo.');
          this.savingDrawer = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  private getEmptyGoalForm(): GoalFormModel {
    const range = this.getMonthRange(this.selectedMonth || this.getCurrentMonthValue());

    return {
      goal_type: 'sales',
      name: '',
      target_amount: 0,
      current_amount: 0,
      target_quantity: 0,
      current_quantity: 0,
      period_start: range.startDate,
      period_end: range.endDate,
      status: 'active',
      active: true,
      notes: '',
    };
  }

  private mapGoalToForm(goal: FinancialGoal): GoalFormModel {
    return {
      id: goal.id,
      goal_type: goal.goal_type,
      name: goal.name,
      target_amount: goal.target_amount,
      current_amount: goal.current_amount,
      target_quantity: goal.target_quantity ?? 0,
      current_quantity: goal.current_quantity ?? 0,
      period_start: goal.period_start,
      period_end: goal.period_end,
      status: goal.status,
      active: goal.active,
      notes: goal.notes ?? '',
    };
  }

  /* =========================
     PROFIT DISTRIBUTIONS
  ========================= */

  openProfitDistributionDrawer(distribution?: ProfitDistribution): void {
    this.activeDrawer = 'profitDistribution';
    this.drawerMode = distribution ? 'edit' : 'create';
    this.selectedProfitDistribution = distribution ?? null;
    this.drawerError = '';
    this.profitDistributionForm = distribution
      ? this.mapProfitDistributionToForm(distribution)
      : this.getEmptyProfitDistributionForm();
  }

  saveProfitDistribution(): void {
    this.drawerError = '';

    if (!this.profitDistributionForm.recipient_name.trim()) {
      this.drawerError = 'Agregá el destinatario de la distribución.';
      return;
    }

    if (Number(this.profitDistributionForm.amount ?? 0) <= 0) {
      this.drawerError = 'El monto tiene que ser mayor a cero.';
      return;
    }

    if (
      this.profitDistributionForm.payment_status === 'paid' &&
      this.profitDistributionForm.create_financial_movement &&
      !this.profitDistributionForm.account
    ) {
      this.drawerError = 'Seleccioná la cuenta desde donde se paga la distribución.';
      return;
    }

    this.savingDrawer = true;

    const payload: ProfitDistributionPayload = {
      reserve_fund: this.profitDistributionForm.reserve_fund || null,
      recipient_type: this.profitDistributionForm.recipient_type,
      recipient_name: this.profitDistributionForm.recipient_name.trim(),
      amount: Number(this.profitDistributionForm.amount),
      percentage: Number(this.profitDistributionForm.percentage ?? 0),
      period_start: this.profitDistributionForm.period_start || null,
      period_end: this.profitDistributionForm.period_end || null,
      due_date: this.profitDistributionForm.due_date || null,
      paid_date: this.profitDistributionForm.paid_date || null,
      payment_status: this.profitDistributionForm.payment_status,
      notes: this.profitDistributionForm.notes || '',
    };

    const request$ = this.drawerMode === 'edit' && this.profitDistributionForm.id
      ? this.financeService.updateProfitDistribution(this.profitDistributionForm.id, payload)
      : this.financeService.createProfitDistribution(payload);

    request$.subscribe({
      next: (distribution: ProfitDistribution) => {
        const shouldCreateMovement =
          this.drawerMode === 'create' &&
          this.profitDistributionForm.payment_status === 'paid' &&
          this.profitDistributionForm.create_financial_movement;

        if (!shouldCreateMovement) {
          this.afterProfitDistributionSaved();
          return;
        }

        this.createMovementForProfitDistribution(distribution, Number(this.profitDistributionForm.account)).subscribe({
          next: () => this.afterProfitDistributionSaved(),
          error: (error: HttpErrorResponse) => this.handleDrawerError(error, 'Se guardó la distribución, pero no se pudo crear el egreso financiero.'),
        });
      },
      error: (error: HttpErrorResponse) => this.handleDrawerError(error, 'No se pudo guardar la distribución.'),
    });
  }

  markDistributionPaid(distribution: ProfitDistribution): void {
    const accountId = this.activeAccounts[0]?.id;

    if (!accountId) {
      this.drawerError = 'No hay una cuenta activa para registrar el pago.';
      return;
    }

    this.createMovementForProfitDistribution(distribution, accountId).subscribe({
      next: () => {
        this.financeService.markProfitDistributionPaid(distribution.id, this.getTodayValue()).subscribe({
          next: () => {
            this.zone.run(() => {
              this.loadDistributions();
              this.loadMovements();
              this.loadAll();
              this.cdr.detectChanges();
            });
          },
          error: (error: HttpErrorResponse) => console.error(error),
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  private createMovementForProfitDistribution(distribution: ProfitDistribution, accountId: number) {
    const paidDate = this.profitDistributionForm.paid_date || this.getTodayValue();
    const category = this.activeFinancialCategories.find((item) =>
      item.category_type === 'expense' && item.name.toLowerCase().includes('distribución'),
    );

    const fund = this.getReserveFundById(distribution.reserve_fund);

    const basePayload: FinanceMovementPayload = {
      account: accountId,
      destination_account: null,
      movement_type: 'expense',
      status: 'completed',
      origin: 'profit_distribution',
      category: category?.id ?? null,
      payment_method: null,
      amount: Number(distribution.amount ?? 0),
      fee_amount: 0,
      currency: 'ARS',
      transaction_date: paidDate,
      paid_date: paidDate,
      due_date: distribution.due_date || null,
      description: `Distribución de ganancia: ${distribution.recipient_name}`,
      notes: distribution.notes || '',
      reference_number: '',
      receipt_number: '',
      profit_distribution: distribution.id,
      reserve_fund: distribution.reserve_fund ?? null,
    };

    if (distribution.recipient_type === 'reserve' && fund?.account && accountId !== fund.account) {
      basePayload.movement_type = 'transfer';
      basePayload.destination_account = fund.account;
      basePayload.category = null;
      basePayload.description = `Distribución a reserva: ${fund.name}`;
    }

    return this.financeService.createMovement(basePayload);
  }

  private afterProfitDistributionSaved(): void {
    this.zone.run(() => {
      this.savingDrawer = false;
      this.closeDrawer();
      this.loadDistributions();
      this.loadMovements();
      this.loadAll();
      this.cdr.detectChanges();
    });
  }

  private getEmptyProfitDistributionForm(): ProfitDistributionFormModel {
    const range = this.getMonthRange(this.selectedMonth || this.getCurrentMonthValue());

    return {
      account: this.activeAccounts[0]?.id ?? null,
      create_financial_movement: true,
      reserve_fund: null,
      recipient_type: 'company',
      recipient_name: '',
      amount: '',
      percentage: 0,
      period_start: range.startDate,
      period_end: range.endDate,
      due_date: null,
      paid_date: null,
      payment_status: 'pending',
      notes: '',
    };
  }

  private mapProfitDistributionToForm(distribution: ProfitDistribution): ProfitDistributionFormModel {
    return {
      id: distribution.id,
      account: this.activeAccounts[0]?.id ?? null,
      create_financial_movement: false,
      reserve_fund: distribution.reserve_fund ?? null,
      recipient_type: distribution.recipient_type,
      recipient_name: distribution.recipient_name,
      amount: distribution.amount,
      percentage: distribution.percentage,
      period_start: distribution.period_start,
      period_end: distribution.period_end,
      due_date: distribution.due_date,
      paid_date: distribution.paid_date,
      payment_status: distribution.payment_status,
      notes: distribution.notes ?? '',
    };
  }

  /* =========================
     ATTACHMENTS
  ========================= */

  openAttachmentDrawer(): void {
    this.activeDrawer = 'attachment';
    this.drawerMode = 'create';
    this.selectedAttachment = null;
    this.drawerError = '';
    this.attachmentForm = this.getEmptyAttachmentForm();
  }

  onAttachmentFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.attachmentForm.file = input.files?.[0] ?? null;
  }

  saveAttachment(): void {
    this.drawerError = '';

    if (!this.attachmentForm.file) {
      this.drawerError = 'Seleccioná un archivo.';
      return;
    }

    const linkValue = this.getAttachmentLinkValue();

    if (!linkValue) {
      this.drawerError = 'Seleccioná a qué registro asociar el comprobante.';
      return;
    }

    this.savingDrawer = true;

    const formData = new FormData();
    formData.append('file', this.attachmentForm.file);
    formData.append('description', this.attachmentForm.description || '');
    formData.append(this.attachmentForm.link_type, String(linkValue));

    this.financeService.createFinancialAttachment(formData).subscribe({
      next: () => {
        this.zone.run(() => {
          this.savingDrawer = false;
          this.closeDrawer();
          this.loadAttachments();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.drawerError = this.getApiErrorMessage(error, 'No se pudo subir el comprobante.');
          this.savingDrawer = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  deleteAttachment(attachment: FinancialAttachment): void {
    const confirmed = window.confirm(`¿Eliminar el comprobante ${attachment.original_filename || '#' + attachment.id}?`);

    if (!confirmed) {
      return;
    }

    this.financeService.deleteFinancialAttachment(attachment.id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadAttachments();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  private getEmptyAttachmentForm(): AttachmentFormModel {
    return {
      link_type: 'movement',
      movement: null,
      reserve_fund: null,
      financial_goal: null,
      profit_distribution: null,
      file: null,
      description: '',
    };
  }

  private getAttachmentLinkValue(): number | null {
    if (this.attachmentForm.link_type === 'movement') {
      return this.attachmentForm.movement;
    }

    if (this.attachmentForm.link_type === 'reserve_fund') {
      return this.attachmentForm.reserve_fund;
    }

    if (this.attachmentForm.link_type === 'financial_goal') {
      return this.attachmentForm.financial_goal;
    }

    return this.attachmentForm.profit_distribution;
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
      ['Facturado', Number(this.summary?.billed ?? 0)],
      ['Cobrado', Number(this.summary?.collected ?? 0)],
      ['Pendiente de cobro', Number(this.summary?.pending_collection ?? 0)],
      ['Costos pagados', Number(this.summary?.costs_paid ?? 0)],
      ['Costos pendientes', Number(this.summary?.costs_pending ?? 0)],
      ['Resultado real', Number(this.summary?.real_result ?? 0)],
      ['Caja disponible', Number(this.summary?.current_cash ?? 0)],
      ['Caja proyectada', Number(this.summary?.projected_cash ?? 0)],
      [],
      ['Movimientos'],
      ['Fecha', 'Tipo', 'Estado', 'Descripción', 'Cuenta', 'Categoría', 'Método', 'Cliente', 'Pedido', 'Importe'],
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
        Number(movement.signed_amount ?? movement.amount ?? 0),
      ]),
    ];

    const csv = rows
      .map((row: Array<string | number>) =>
        row
          .map((cell: string | number) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `finanzas-${this.selectedMonth || 'periodo'}.csv`;
    link.click();

    URL.revokeObjectURL(url);
  }

  /* =========================
     GETTERS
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

  get recentMovements(): FinanceMovement[] {
    return this.dashboard?.recent_movements?.slice(0, 6) ?? [];
  }

  get topPendingCosts(): FinanceCostItem[] {
    return this.pendingCosts.slice(0, 4);
  }

  get topOverdueCosts(): FinanceCostItem[] {
    return this.overdueCosts.slice(0, 3);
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
    return this.financialCategories.filter((category: FinancialCategory) => category.active);
  }

  get availableCategoriesForForm(): FinancialCategory[] {
    const type = this.movementForm.movement_type;

    if (!type || type === 'transfer' || type === 'adjustment') {
      return [];
    }

    return this.activeFinancialCategories.filter(
      (category: FinancialCategory) =>
        category.category_type === type || category.category_type === 'mixed',
    );
  }

  get categoryParentOptions(): FinancialCategory[] {
    return this.activeFinancialCategories.filter(
      (category: FinancialCategory) => category.id !== this.categoryForm.id,
    );
  }

  get movementIncomeTotal(): number {
    return this.fullMovements
      .filter((movement: FinanceMovement) => movement.movement_type === 'income' && movement.status !== 'cancelled')
      .reduce((acc: number, movement: FinanceMovement) => acc + Number(movement.amount ?? 0), 0);
  }

  get movementExpenseTotal(): number {
    return this.fullMovements
      .filter((movement: FinanceMovement) => movement.movement_type === 'expense' && movement.status !== 'cancelled')
      .reduce((acc: number, movement: FinanceMovement) => acc + Number(movement.amount ?? 0), 0);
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

  get totalExpenseByCategory(): number {
    return this.expenseCategories.reduce(
      (acc: number, item: FinanceCategoryAmount) => acc + Number(item.amount ?? 0),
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

  get accountsCashflowTotal(): number {
    return this.accounts
      .filter((account: FinancialAccount) => account.active && account.include_in_cashflow)
      .reduce((acc: number, account: FinancialAccount) => acc + Number(account.current_balance ?? 0), 0);
  }

  get accountsTotalBalance(): number {
    return this.accounts
      .filter((account: FinancialAccount) => account.active)
      .reduce((acc: number, account: FinancialAccount) => acc + Number(account.current_balance ?? 0), 0);
  }

  get activeReserveFunds(): ReserveFund[] {
    return this.reserveFunds.filter((fund: ReserveFund) => fund.active);
  }

  get reserveFundsTotal(): number {
    return this.reserveFunds
      .filter((fund: ReserveFund) => fund.active)
      .reduce((acc: number, fund: ReserveFund) => acc + Number(fund.current_amount ?? 0), 0);
  }

  get reserveFundsTargetTotal(): number {
    return this.reserveFunds
      .filter((fund: ReserveFund) => fund.active)
      .reduce((acc: number, fund: ReserveFund) => acc + Number(fund.target_amount ?? 0), 0);
  }

  get reserveFundsProgress(): number {
    if (this.reserveFundsTargetTotal <= 0) {
      return 0;
    }

    return Math.min(100, Math.round((this.reserveFundsTotal / this.reserveFundsTargetTotal) * 100));
  }

  get activeGoals(): FinancialGoal[] {
    return this.financialGoals.filter((goal: FinancialGoal) => goal.active && goal.status === 'active');
  }

  get goalsAverageProgress(): number {
    if (this.activeGoals.length === 0) {
      return 0;
    }

    const total = this.activeGoals.reduce((acc: number, goal: FinancialGoal) => acc + Number(goal.progress_percent ?? 0), 0);
    return Math.round(total / this.activeGoals.length);
  }

  get pendingDistributions(): ProfitDistribution[] {
    return this.profitDistributions.filter((item: ProfitDistribution) => item.payment_status === 'pending');
  }

  get distributionsPendingTotal(): number {
    return this.pendingDistributions.reduce((acc: number, item: ProfitDistribution) => acc + Number(item.amount ?? 0), 0);
  }



  get openPeriods(): FinancePeriod[] {
    return this.periods.filter((period: FinancePeriod) => period.status !== 'closed');
  }

  get closedPeriods(): FinancePeriod[] {
    return this.periods.filter((period: FinancePeriod) => period.status === 'closed');
  }

  get unreconciledMovements(): FinanceMovement[] {
    return this.fullMovements.filter((movement: FinanceMovement) =>
      movement.status === 'completed' && movement.affects_balance !== false && !movement.is_reconciled,
    );
  }

  get reconciledMovements(): FinanceMovement[] {
    return this.fullMovements.filter((movement: FinanceMovement) => movement.is_reconciled);
  }

  get reconciledPercent(): number {
    const applicable = this.fullMovements.filter((movement: FinanceMovement) =>
      movement.status === 'completed' && movement.affects_balance !== false,
    );

    if (applicable.length === 0) {
      return 0;
    }

    return Math.round((this.reconciledMovements.length / applicable.length) * 100);
  }

  get cashflowProjectionRows(): CashflowProjectionRow[] {
    const rows: CashflowProjectionRow[] = [];
    let balance = Number(this.summary?.current_cash ?? 0);
    const today = this.getTodayValue();

    for (let index = 0; index < 30; index += 1) {
      const date = this.addDaysToDate(today, index);
      const income = this.getExpectedIncomeForDate(date);
      const expense = this.getExpectedExpenseForDate(date);
      balance = balance + income - expense;

      rows.push({
        date,
        income,
        expense,
        balance,
        warning: balance < 0 ? 'critical' : balance < Number(this.summary?.costs_pending ?? 0) * 0.15 ? 'attention' : 'ok',
      });
    }

    return rows;
  }

  get cashflowMinimumBalance(): number {
    const balances = this.cashflowProjectionRows.map((row: CashflowProjectionRow) => row.balance);
    return balances.length ? Math.min(...balances) : Number(this.summary?.current_cash ?? 0);
  }

  get cashflowCriticalDays(): CashflowProjectionRow[] {
    return this.cashflowProjectionRows.filter((row: CashflowProjectionRow) => row.warning !== 'ok');
  }

  get nextCashflowRows(): CashflowProjectionRow[] {
    return this.cashflowProjectionRows.filter((row: CashflowProjectionRow) => row.income > 0 || row.expense > 0 || row.warning !== 'ok').slice(0, 12);
  }

  /* =========================
     LABELS / FORMATTERS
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

  getMovementTypeLabel(type: FinanceMovementType | string): string {
    const labels: Record<string, string> = {
      income: 'Ingreso',
      expense: 'Egreso',
      transfer: 'Transferencia',
      adjustment: 'Ajuste',
    };

    return labels[type] ?? type;
  }

  getMovementStatusLabel(status: FinanceMovementStatus | string): string {
    const labels: Record<string, string> = {
      completed: 'Completado',
      pending: 'Pendiente',
      cancelled: 'Cancelado',
      failed: 'Fallido',
    };

    return labels[status] ?? status;
  }

  getMovementClass(movement: FinanceMovement): string {
    return `movement-${movement.movement_type}`;
  }

  getMovementStatusClass(status: FinanceMovementStatus | string): string {
    return `status-${status}`;
  }

  getMovementSign(movement: FinanceMovement): string {
    if (movement.movement_type === 'income') {
      return '+';
    }

    if (movement.movement_type === 'expense') {
      return '-';
    }

    if (movement.movement_type === 'adjustment') {
      return movement.adjustment_direction === 'decrease' ? '-' : '+';
    }

    return '';
  }

  getSignedAmountDisplay(movement: FinanceMovement): string {
    if (movement.movement_type === 'transfer') {
      return this.formatMoney(movement.amount);
    }

    const signed = Number(movement.signed_amount ?? 0);

    if (signed !== 0) {
      return this.formatMoney(signed);
    }

    return `${this.getMovementSign(movement)}${this.formatMoney(movement.amount)}`;
  }

  getAccountTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      cash: 'Efectivo',
      bank: 'Banco',
      wallet: 'Billetera virtual',
      mercadopago: 'Mercado Pago',
      savings: 'Ahorro / reserva',
      credit: 'Crédito',
      other: 'Otro',
    };

    return labels[type] ?? type;
  }

  getPaymentMethodTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      cash: 'Efectivo',
      bank_transfer: 'Transferencia',
      mercadopago: 'Mercado Pago',
      debit_card: 'Débito',
      credit_card: 'Crédito',
      qr: 'QR',
      check: 'Cheque',
      account_credit: 'Cuenta corriente',
      other: 'Otro',
    };

    return labels[type] ?? type;
  }

  getCategoryTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      income: 'Ingreso',
      expense: 'Egreso',
      transfer: 'Transferencia',
      adjustment: 'Ajuste',
      mixed: 'Mixta',
    };

    return labels[type] ?? type;
  }

  getReserveTransactionTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      contribution: 'Aporte',
      withdrawal: 'Retiro',
      adjustment: 'Ajuste',
    };

    return labels[type] ?? type;
  }

  getGoalTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      sales: 'Ventas',
      profit: 'Ganancia',
      orders: 'Pedidos',
      savings: 'Ahorro',
      cashflow: 'Flujo de caja',
      collections: 'Cobranzas',
      break_even: 'Punto de equilibrio',
      other: 'Otro',
    };

    return labels[type] ?? type;
  }

  getGoalStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      active: 'Activo',
      completed: 'Completado',
      failed: 'No cumplido',
      cancelled: 'Cancelado',
    };

    return labels[status] ?? status;
  }

  getRecipientTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      employee: 'Empleado',
      company: 'Empresa',
      partner: 'Socio',
      reserve: 'Fondo de reserva',
      other: 'Otro',
    };

    return labels[type] ?? type;
  }

  getDistributionStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      pending: 'Pendiente',
      paid: 'Pagado',
      cancelled: 'Cancelado',
    };

    return labels[status] ?? status;
  }

  getAttachmentLinkedLabel(attachment: FinancialAttachment): string {
    return attachment.movement_display
      || attachment.reserve_fund_name
      || attachment.financial_goal_name
      || attachment.profit_distribution_display
      || attachment.order_display
      || attachment.cost_display
      || 'Sin referencia';
  }

  getAttachmentUrl(attachment: FinancialAttachment): string {
    return attachment.file || '#';
  }

  getReserveFundById(id: number | null | undefined): ReserveFund | null {
    if (!id) {
      return null;
    }

    return this.reserveFunds.find((fund: ReserveFund) => fund.id === id) ?? null;
  }

  getCostAmount(cost: FinanceCostItem): number {
    return Number(cost.remaining_amount ?? cost.amount ?? 0);
  }

  getCostDueLabel(cost: FinanceCostItem): string {
    if (!cost.due_date) {
      return 'Sin fecha';
    }

    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const due = new Date(`${cost.due_date}T00:00:00`);
    const dueStart = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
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


  isNonNegative(value: number | string | null | undefined): boolean {
    return Number(value ?? 0) >= 0;
  }

  getInitials(text: string | null | undefined): string {
    const value = (text || 'PX').trim();
    const words = value.split(' ').filter(Boolean).slice(0, 2);

    if (words.length === 0) {
      return 'PX';
    }

    return words.map((word: string) => word[0]).join('').toUpperCase();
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

  trackProfitabilityOrder(index: number, item: ProfitabilityOrderItem): number {
    return item.order_id;
  }

  trackProfitabilityClient(index: number, item: ProfitabilityClientItem): number {
    return item.client_id;
  }

  trackReserveFund(index: number, item: ReserveFund): number {
    return item.id;
  }

  trackReserveTransaction(index: number, item: ReserveFundTransaction): number {
    return item.id;
  }

  trackGoal(index: number, item: FinancialGoal): number {
    return item.id;
  }

  trackDistribution(index: number, item: ProfitDistribution): number {
    return item.id;
  }

  trackAttachment(index: number, item: FinancialAttachment): number {
    return item.id;
  }



  getPeriodTypeLabel(type: string | undefined): string {
    const labels: Record<string, string> = {
      monthly: 'Mensual',
      quarterly: 'Trimestral',
      yearly: 'Anual',
      custom: 'Personalizado',
    };

    return labels[type || ''] ?? (type || '-');
  }

  getPeriodStatusLabel(status: string | undefined): string {
    return status === 'closed' ? 'Cerrado' : 'Abierto';
  }

  getOriginLabel(origin: string | undefined): string {
    const labels: Record<string, string> = {
      manual: 'Manual',
      order_payment: 'Cobro pedido',
      cost: 'Costo',
      employee_cost: 'Empleado',
      inventory_purchase: 'Compra inventario',
      reserve_fund: 'Reserva',
      profit_distribution: 'Distribución',
      opening_balance: 'Saldo inicial',
      adjustment: 'Ajuste',
      other: 'Otro',
    };

    return labels[origin || ''] ?? (origin || '-');
  }

  getInventoryItemLabel(item: InventoryFinanceItem): string {
    const parts = [item.sku, item.name, item.brand, item.color].filter(Boolean);
    return parts.join(' · ');
  }

  private getExpectedIncomeForDate(date: string): number {
    const collectionIncome = this.collections
      .filter((collection: FinanceCollectionItem) => (collection.due_date || date) === date)
      .reduce((acc: number, collection: FinanceCollectionItem) => acc + Number(collection.pending_amount ?? 0), 0);

    const pendingMovementIncome = this.cashflowPendingMovements
      .filter((movement: FinanceMovement) =>
        movement.movement_type === 'income' &&
        (movement.due_date || movement.transaction_date) === date,
      )
      .reduce((acc: number, movement: FinanceMovement) => acc + Number(movement.amount ?? 0), 0);

    return collectionIncome + pendingMovementIncome;
  }

  private getExpectedExpenseForDate(date: string): number {
    const costMap = new Map<number, FinanceCostItem>();
    [...this.pendingCosts, ...this.overdueCosts].forEach((cost: FinanceCostItem) => costMap.set(cost.id, cost));

    const costExpense = Array.from(costMap.values())
      .filter((cost: FinanceCostItem) => (cost.due_date || date) === date)
      .reduce((acc: number, cost: FinanceCostItem) => acc + this.getCostAmount(cost), 0);

    const pendingMovementExpense = this.cashflowPendingMovements
      .filter((movement: FinanceMovement) =>
        movement.movement_type === 'expense' &&
        (movement.due_date || movement.transaction_date) === date,
      )
      .reduce((acc: number, movement: FinanceMovement) => acc + Number(movement.amount ?? 0), 0);

    return costExpense + pendingMovementExpense;
  }

  private addDaysToDate(value: string, days: number): string {
    const date = new Date(`${value}T00:00:00`);
    date.setDate(date.getDate() + days);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private handleDrawerError(error: HttpErrorResponse, fallback: string): void {
    this.zone.run(() => {
      console.error(error);
      this.drawerError = this.getApiErrorMessage(error, fallback);
      this.savingDrawer = false;
      this.cdr.detectChanges();
    });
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

  private getMonthRange(monthValue: string): { startDate: string; endDate: string } {
    if (!monthValue) {
      return this.getMonthRange(this.getCurrentMonthValue());
    }

    const [yearText, monthText] = monthValue.split('-');
    const year = Number(yearText);
    const month = Number(monthText);
    const startDate = `${yearText}-${monthText}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${yearText}-${monthText}-${String(lastDay).padStart(2, '0')}`;

    return { startDate, endDate };
  }

  private getApiErrorMessage(error: HttpErrorResponse, fallback: string): string {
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
