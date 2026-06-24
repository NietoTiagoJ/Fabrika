import {
  ChangeDetectorRef,
  Component,
  NgZone,
  OnInit,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';

import {
  ReportTopColor,
  ReportTopOrder,
  ReportsAccount,
  ReportsAlert,
  ReportsDashboard,
  ReportsFilters,
  ReportsService,
} from '../../core/services/reports.service';

type DashboardLevel =
  | 'success'
  | 'blue'
  | 'purple'
  | 'warning'
  | 'danger'
  | 'neutral';

interface DashboardMaterialCard {
  name: string;
  color: string;
  items: number;
  stock: number | null;
  percent: number;
  level: DashboardLevel;
  photoClass: string;
}

interface DashboardPaymentItem {
  name: string;
  amount: number;
  dueLabel: string;
  level: DashboardLevel;
  target: string;
}

interface DashboardEventItem {
  name: string;
  description: string;
  dateLabel: string;
  level: DashboardLevel;
  target: string;
}

interface DashboardNotificationItem {
  title: string;
  description: string;
  level: DashboardLevel;
  target: string;
}

interface DashboardTodayItem {
  label: string;
  value: number;
  level: DashboardLevel;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit {
  data: ReportsDashboard | null = null;

  loading = true;
  error = '';

  filters: ReportsFilters = {
    start_date: '',
    end_date: '',
  };

  constructor(
    private reportsService: ReportsService,
    private router: Router,
    private zone: NgZone,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.setCurrentMonth();
    this.loadDashboard();
  }

  /* =========================
     LOAD
  ========================= */

  loadDashboard(): void {
    this.loading = true;
    this.error = '';

    this.reportsService.getDashboard(this.filters).subscribe({
      next: (data: ReportsDashboard) => {
        this.zone.run(() => {
          this.data = data;
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error('Dashboard error:', error);
          this.error = 'No se pudo cargar el inicio.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  reload(): void {
    this.loadDashboard();
  }

  private setCurrentMonth(): void {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

    this.filters = {
      start_date: this.formatDateKey(firstDay),
      end_date: this.formatDateKey(today),
    };
  }

  /* =========================
     NAVIGATION
  ========================= */

  openReports(): void {
    this.router.navigate(['/reports']);
  }

  openOrders(): void {
    this.router.navigate(['/orders']);
  }

  openQuotes(): void {
    this.router.navigate(['/quotes']);
  }

  openFinance(): void {
    this.router.navigate(['/finance']);
  }

  openProduction(): void {
    this.router.navigate(['/production']);
  }

  openMaterials(): void {
    this.router.navigate(['/materials']);
  }

  openCalendar(): void {
    this.router.navigate(['/calendar']);
  }

  openClients(): void {
    this.router.navigate(['/clients']);
  }

  openEmployees(): void {
    this.router.navigate(['/employees']);
  }

  openTarget(target: string): void {
    if (!target) {
      return;
    }

    this.router.navigateByUrl(target);
  }

  /* =========================
     MAIN GETTERS
  ========================= */

  get periodLabel(): string {
    if (!this.data) {
      return '-';
    }

    return `${this.formatDate(this.data.period.start_date)} - ${this.formatDate(this.data.period.end_date)}`;
  }

  get generatedAtLabel(): string {
    if (!this.data?.generated_at) {
      return '-';
    }

    return this.formatDateTime(this.data.generated_at);
  }

  get salesAmount(): number {
    return Number(this.data?.summary.sales || 0);
  }

  get collectedAmount(): number {
    return Number(this.data?.summary.collected || 0);
  }

  get pendingCollectionAmount(): number {
    return Number(this.data?.summary.pending_collection || 0);
  }

  get grossProfitAmount(): number {
    return Number(this.data?.summary.gross_profit || 0);
  }

  get netResultAmount(): number {
    return Number(this.data?.summary.net_financial_result || 0);
  }

  get monthlyPayrollAmount(): number {
    return Number(this.data?.summary.monthly_payroll || 0);
  }

  get ordersCount(): number {
    return Number(this.data?.summary.orders || 0);
  }

  get quotesCount(): number {
    return Number(this.data?.summary.quotes || 0);
  }

  get activeEmployeesCount(): number {
    return Number(this.data?.summary.active_employees || 0);
  }

  get lowStockCount(): number {
    return Number(this.data?.summary.low_stock || 0);
  }

  get overdueOrdersCount(): number {
    return Number(this.data?.summary.overdue_orders || 0);
  }

  get incomeAmount(): number {
    return Number(this.data?.finance.income || 0);
  }

  get expensesAmount(): number {
    return Number(this.data?.finance.expenses || 0);
  }

  get realCostAmount(): number {
    return Number(this.data?.sales.real_cost || 0);
  }

  get averageTicketAmount(): number {
    return Number(this.data?.sales.average_ticket || 0);
  }

  get grossMarginPercent(): number {
    return Number(this.data?.summary.gross_margin_percent || 0);
  }

  get collectionRate(): number {
    return this.getPercent(this.collectedAmount, this.salesAmount);
  }

  get pendingCollectionRate(): number {
    return this.getPercent(this.pendingCollectionAmount, this.salesAmount);
  }

  get payrollWeight(): number {
    return this.getPercent(this.monthlyPayrollAmount, this.salesAmount);
  }

  get expenseWeight(): number {
    return this.getPercent(this.expensesAmount, this.incomeAmount);
  }

  get productionLoadPercent(): number {
    const active = Number(this.data?.production.active_orders || 0);
    const delivered = Number(this.data?.production.delivered || 0);
    const total = active + delivered;

    if (!total) {
      return 0;
    }

    return this.getPercent(active, total);
  }

  get projectedMonthlySales(): number {
    const elapsedDays = this.elapsedMonthDays;
    const totalDays = this.totalMonthDays;

    if (!elapsedDays || !this.salesAmount) {
      return 0;
    }

    return Math.round((this.salesAmount / elapsedDays) * totalDays);
  }

  get projectedMonthlyDifference(): number {
    return this.projectedMonthlySales - this.salesAmount;
  }

  get projectionProgressPercent(): number {
    return this.getPercent(this.salesAmount, this.projectedMonthlySales);
  }

  get elapsedMonthDays(): number {
    const today = new Date();

    return today.getDate();
  }

  get totalMonthDays(): number {
    const today = new Date();

    return new Date(
      today.getFullYear(),
      today.getMonth() + 1,
      0,
    ).getDate();
  }

  get remainingMonthDays(): number {
    return Math.max(this.totalMonthDays - this.elapsedMonthDays, 0);
  }

  get hasNegativeResult(): boolean {
    return this.netResultAmount < 0;
  }

  get hasPendingCollections(): boolean {
    return this.pendingCollectionAmount > 0;
  }

  get hasProductionRisk(): boolean {
    return this.overdueOrdersCount > 0 ||
      Number(this.data?.production.overdue || 0) > 0;
  }

  get hasStockRisk(): boolean {
    return Number(this.data?.inventory.low_stock || 0) > 0 ||
      Number(this.data?.inventory.out_of_stock || 0) > 0;
  }

  get dangerAlertsCount(): number {
    return this.data?.alerts.filter(
      (alert: ReportsAlert) => alert.type === 'danger',
    ).length || 0;
  }

  get warningAlertsCount(): number {
    return this.data?.alerts.filter(
      (alert: ReportsAlert) => alert.type === 'warning',
    ).length || 0;
  }

  get topOrders(): ReportTopOrder[] {
    return this.data?.sales.top_orders.slice(0, 6) || [];
  }

  get nextOrders(): ReportTopOrder[] {
    const orders = this.data?.sales.top_orders || [];

    return [...orders]
      .filter((order: ReportTopOrder) => !!order.due_date)
      .sort((a: ReportTopOrder, b: ReportTopOrder) => {
        const dateA = new Date(a.due_date || '').getTime();
        const dateB = new Date(b.due_date || '').getTime();

        return dateA - dateB;
      })
      .slice(0, 5);
  }

  get accounts(): ReportsAccount[] {
    return this.data?.finance.accounts.slice(0, 4) || [];
  }

  get importantAlerts(): ReportsAlert[] {
    return this.data?.alerts.slice(0, 4) || [];
  }

  /* =========================
     MATERIALS
  ========================= */

  get materialCards(): DashboardMaterialCard[] {
    const colors = this.data?.inventory.top_colors || [];

    return colors.slice(0, 5).map(
      (color: ReportTopColor, index: number): DashboardMaterialCard => {
        const stock = color.stock !== undefined
          ? Number(color.stock || 0)
          : null;

        const percent = stock === null
          ? Math.min(color.items * 15, 100)
          : Math.min(Math.max(stock, 0), 100);

        let level: DashboardLevel = 'success';

        if (stock !== null && stock <= 0) {
          level = 'danger';
        } else if (stock !== null && stock <= 20) {
          level = 'warning';
        }

        return {
          name: color.color || 'Sin color',
          color: color.color || 'Material',
          items: color.items,
          stock,
          percent,
          level,
          photoClass: `material-photo-${(index % 5) + 1}`,
        };
      },
    );
  }

  /* =========================
     PAYMENTS / EVENTS / NOTIFICATIONS
  ========================= */

  get upcomingPayments(): DashboardPaymentItem[] {
    const items: DashboardPaymentItem[] = [];

    if (this.pendingCollectionAmount > 0) {
      items.push({
        name: 'Cobros pendientes',
        amount: this.pendingCollectionAmount,
        dueLabel: `${this.pendingCollectionRate}% de las ventas`,
        level: 'warning',
        target: '/finance',
      });
    }

    if (Number(this.data?.costs.pending_amount || 0) > 0) {
      items.push({
        name: 'Costos pendientes',
        amount: Number(this.data?.costs.pending_amount || 0),
        dueLabel: `${this.data?.costs.pending_costs || 0} registros`,
        level: Number(this.data?.costs.overdue_costs || 0) > 0
          ? 'danger'
          : 'warning',
        target: '/finance',
      });
    }

    if (this.monthlyPayrollAmount > 0) {
      items.push({
        name: 'Nómina mensual',
        amount: this.monthlyPayrollAmount,
        dueLabel: `${this.activeEmployeesCount} empleados activos`,
        level: 'purple',
        target: '/employees',
      });
    }

    if (items.length === 0) {
      items.push({
        name: 'Sin pagos críticos',
        amount: 0,
        dueLabel: 'No hay pendientes relevantes',
        level: 'success',
        target: '/finance',
      });
    }

    return items.slice(0, 4);
  }

  get upcomingEvents(): DashboardEventItem[] {
    const events: DashboardEventItem[] = [];

    if (this.nextOrders.length > 0) {
      const nextOrder = this.nextOrders[0];

      events.push({
        name: `Entrega ${nextOrder.number}`,
        description: this.getOrderMainLabel(nextOrder),
        dateLabel: this.formatDate(nextOrder.due_date),
        level: this.isOrderRisk(nextOrder) ? 'danger' : 'blue',
        target: '/orders',
      });
    }

    events.push({
      name: 'Producción activa',
      description: `${this.data?.production.active_orders || 0} pedidos activos en taller`,
      dateLabel: `${this.productionLoadPercent}% carga`,
      level: this.hasProductionRisk ? 'warning' : 'blue',
      target: '/production',
    });

    events.push({
      name: 'Revisión de inventario',
      description: `${this.data?.inventory.low_stock || 0} bajos / ${this.data?.inventory.out_of_stock || 0} sin stock`,
      dateLabel: this.hasStockRisk ? 'Revisar' : 'OK',
      level: this.hasStockRisk ? 'danger' : 'success',
      target: '/materials',
    });

    events.push({
      name: 'Seguimiento comercial',
      description: `${this.data?.quotes.sent_quotes || 0} presupuestos enviados`,
      dateLabel: `${this.percent(this.data?.quotes.conversion_rate_percent || 0)} conversión`,
      level: 'purple',
      target: '/quotes',
    });

    return events.slice(0, 4);
  }

  get notificationCenter(): DashboardNotificationItem[] {
    const alerts = this.data?.alerts || [];

    if (alerts.length === 0) {
      return [
        {
          title: 'Sin notificaciones críticas',
          description: 'No hay tareas urgentes para revisar.',
          level: 'success',
          target: '',
        },
      ];
    }

    return alerts.slice(0, 5).map(
      (alert: ReportsAlert): DashboardNotificationItem => ({
        title: alert.title,
        description: alert.message,
        level: this.normalizeLevel(alert.type),
        target: alert.target,
      }),
    );
  }

  get todaySummaryItems(): DashboardTodayItem[] {
    return [
      {
        label: 'Entregas próximas',
        value: this.nextOrders.length,
        level: 'blue',
      },
      {
        label: 'Presupuestos enviados',
        value: Number(this.data?.quotes.sent_quotes || 0),
        level: 'purple',
      },
      {
        label: 'Pagos a revisar',
        value: this.upcomingPayments.length,
        level: 'warning',
      },
      {
        label: 'Alertas',
        value: this.dangerAlertsCount + this.warningAlertsCount,
        level: this.dangerAlertsCount > 0 ? 'danger' : 'warning',
      },
    ];
  }

  get totalTodayActivities(): number {
    return this.todaySummaryItems.reduce(
      (total: number, item: DashboardTodayItem) => total + Number(item.value || 0),
      0,
    );
  }

  get todayChartBackground(): string {
    const total = Math.max(this.totalTodayActivities, 1);

    const deliveries = this.todaySummaryItems[0]?.value || 0;
    const quotes = this.todaySummaryItems[1]?.value || 0;
    const payments = this.todaySummaryItems[2]?.value || 0;
    const alerts = this.todaySummaryItems[3]?.value || 0;

    const deliveriesEnd = this.getPercent(deliveries, total);
    const quotesEnd = deliveriesEnd + this.getPercent(quotes, total);
    const paymentsEnd = quotesEnd + this.getPercent(payments, total);
    const alertsEnd = paymentsEnd + this.getPercent(alerts, total);

    return `
      conic-gradient(
        #2563eb 0 ${deliveriesEnd}%,
        #6d28d9 ${deliveriesEnd}% ${quotesEnd}%,
        #f97316 ${quotesEnd}% ${paymentsEnd}%,
        #dc2626 ${paymentsEnd}% ${alertsEnd}%,
        #e2e8f0 ${alertsEnd}% 100%
      )
    `;
  }

  /* =========================
     LABELS
  ========================= */

  getOrderStatusLabel(status: string | null | undefined): string {
    const labels: Record<string, string> = {
      pending: 'Pendiente',
      queued: 'En cola',
      printing: 'Imprimiendo',
      postprocessing: 'Postproceso',
      ready: 'Listo',
      delivered: 'Entregado',
      cancelled: 'Cancelado',
      approved: 'Aprobado',
    };

    return labels[status || ''] || status || '-';
  }

  getPriorityLabel(priority: string | null | undefined): string {
    const labels: Record<string, string> = {
      low: 'Baja',
      normal: 'Normal',
      high: 'Alta',
      urgent: 'Urgente',
    };

    return labels[priority || 'normal'] || priority || 'Normal';
  }

  getPriorityClass(priority: string | null | undefined): string {
    return `priority-${priority || 'normal'}`;
  }

  getOrderMainLabel(order: ReportTopOrder): string {
    if (order.item_name && order.item_name !== 'Pedido sin descripción') {
      return order.item_name;
    }

    if (order.client) {
      return `Trabajo para ${order.client}`;
    }

    return order.number;
  }

  getOrderSubtitle(order: ReportTopOrder): string {
    const client = order.client || 'Cliente sin asignar';
    const status = this.getOrderStatusLabel(order.status);
    const priority = order.priority_label || this.getPriorityLabel(order.priority);

    return `${client} · ${status} · ${priority}`;
  }

  isOrderRisk(order: ReportTopOrder): boolean {
    return !!order.is_overdue ||
      order.priority === 'urgent' ||
      order.priority === 'high';
  }

  getOrderRowClass(order: ReportTopOrder): string {
    if (order.is_overdue) {
      return 'danger-row';
    }

    if (order.priority === 'urgent') {
      return 'danger-row';
    }

    if (order.priority === 'high') {
      return 'warning-row';
    }

    return '';
  }

  getAccountTypeLabel(type: string | null | undefined): string {
    const labels: Record<string, string> = {
      cash: 'Efectivo',
      bank: 'Banco',
      wallet: 'Billetera',
      account: 'Cuenta corriente',
      reserve: 'Reserva',
      investment: 'Inversión',
      other: 'Otra',
    };

    return labels[type || ''] || type || '-';
  }

  getAlertClass(type: string | null | undefined): string {
    return `alert-${type || 'info'}`;
  }

  getAlertIcon(type: string | null | undefined): string {
    const icons: Record<string, string> = {
      success: '✓',
      info: 'i',
      warning: '!',
      danger: '!',
    };

    return icons[type || 'info'] || 'i';
  }

  getResultLabel(): string {
    if (this.netResultAmount > 0) {
      return 'Resultado positivo';
    }

    if (this.netResultAmount < 0) {
      return 'Resultado negativo';
    }

    return 'Resultado neutro';
  }

  getBusinessStateLabel(): string {
    if (this.dangerAlertsCount > 0) {
      return 'Requiere atención';
    }

    if (this.warningAlertsCount > 0) {
      return 'Con advertencias';
    }

    return 'Operación estable';
  }

  getBusinessStateClass(): string {
    if (this.dangerAlertsCount > 0) {
      return 'danger-state';
    }

    if (this.warningAlertsCount > 0) {
      return 'warning-state';
    }

    return 'success-state';
  }

  getLevelClass(level: DashboardLevel | string): string {
    return `level-${level || 'neutral'}`;
  }

  private normalizeLevel(level: string | null | undefined): DashboardLevel {
    if (
      level === 'success' ||
      level === 'blue' ||
      level === 'purple' ||
      level === 'warning' ||
      level === 'danger' ||
      level === 'neutral'
    ) {
      return level;
    }

    if (level === 'info') {
      return 'blue';
    }

    return 'neutral';
  }

  /* =========================
     FORMATTERS
  ========================= */

  money(value: string | number | null | undefined): string {
    const numberValue = Number(value || 0);

    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(numberValue);
  }

  number(value: string | number | null | undefined): string {
    const numberValue = Number(value || 0);

    return new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: 0,
    }).format(numberValue);
  }

  percent(value: string | number | null | undefined): string {
    const numberValue = Number(value || 0);

    return `${new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: 2,
    }).format(numberValue)}%`;
  }

  formatDate(value: string | Date | null | undefined): string {
    if (!value) {
      return '-';
    }

    const date =
      value instanceof Date
        ? value
        : new Date(`${value}T00:00:00`);

    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }

  formatDateTime(value: string | Date | null | undefined): string {
    if (!value) {
      return '-';
    }

    const date =
      value instanceof Date
        ? value
        : new Date(value);

    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  getPercent(value: number | string, total: number | string): number {
    const numberValue = Number(value || 0);
    const numberTotal = Number(total || 0);

    if (!numberTotal) {
      return 0;
    }

    return Math.round((numberValue / numberTotal) * 100);
  }

  getProgressWidth(value: number | string, total: number | string): string {
    const percent = this.getPercent(value, total);

    return `${Math.min(Math.max(percent, 0), 100)}%`;
  }

  getSafePercent(value: number | string): string {
    const percent = Number(value || 0);

    return `${Math.min(Math.max(percent, 0), 100)}%`;
  }

  private formatDateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  /* =========================
     TRACK BY
  ========================= */

  trackAlert(index: number, alert: ReportsAlert): string {
    return `${alert.type}-${alert.title}-${index}`;
  }

  trackNotification(index: number, item: DashboardNotificationItem): string {
    return `${item.title}-${index}`;
  }

  trackOrder(index: number, order: ReportTopOrder): number {
    return order.id;
  }

  trackAccount(index: number, account: ReportsAccount): number {
    return account.id;
  }

  trackMaterial(index: number, material: DashboardMaterialCard): string {
    return `${material.name}-${index}`;
  }

  trackPayment(index: number, payment: DashboardPaymentItem): string {
    return `${payment.name}-${index}`;
  }

  trackEvent(index: number, event: DashboardEventItem): string {
    return `${event.name}-${index}`;
  }

  trackTodayItem(index: number, item: DashboardTodayItem): string {
    return `${item.label}-${index}`;
  }
}