import {
  ChangeDetectorRef,
  Component,
  NgZone,
  OnInit,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';

import {
  CountByField,
  ReportTopClient,
  ReportTopColor,
  ReportTopOrder,
  ReportsAccount,
  ReportsAlert,
  ReportsCategoryAmount,
  ReportsClients,
  ReportsCosts,
  ReportsDashboard,
  ReportsEmployees,
  ReportsFilters,
  ReportsFinance,
  ReportsInventory,
  ReportsProduction,
  ReportsQuotes,
  ReportsSales,
  ReportsService,
  ReportsSummary,
} from '../../core/services/reports.service';

type ReportsTab =
  | 'overview'
  | 'sales'
  | 'finance'
  | 'clients'
  | 'production'
  | 'inventory'
  | 'employees';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
  ],
  templateUrl: './reports.html',
  styleUrl: './reports.scss',
})
export class Reports implements OnInit {
  activeTab: ReportsTab = 'overview';

  loading = false;
  exporting = false;
  error = '';

  filters: ReportsFilters = {
    start_date: '',
    end_date: '',
  };

  dashboard: ReportsDashboard = this.getEmptyDashboard();

  constructor(
    private reportsService: ReportsService,
    private zone: NgZone,
    private cdr: ChangeDetectorRef,
    private router: Router,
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
      next: (dashboard: ReportsDashboard) => {
        this.zone.run(() => {
          this.dashboard = dashboard;
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudieron cargar los reportes.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  reload(): void {
    this.loadDashboard();
  }

  applyFilters(): void {
    if (
      this.filters.start_date &&
      this.filters.end_date &&
      this.filters.end_date < this.filters.start_date
    ) {
      this.error = 'La fecha hasta no puede ser anterior a la fecha desde.';
      return;
    }

    this.loadDashboard();
  }

  clearFilters(): void {
    this.setCurrentMonth();
    this.loadDashboard();
  }

  setToday(): void {
    const today = this.getTodayValue();

    this.filters = {
      start_date: today,
      end_date: today,
    };

    this.loadDashboard();
  }

  setCurrentMonth(): void {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

    this.filters = {
      start_date: this.formatDateKey(firstDay),
      end_date: this.formatDateKey(today),
    };
  }

  setLast30Days(): void {
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - 30);

    this.filters = {
      start_date: this.formatDateKey(startDate),
      end_date: this.formatDateKey(today),
    };

    this.loadDashboard();
  }

  /* =========================
     TABS
  ========================= */

  setActiveTab(tab: ReportsTab): void {
    this.activeTab = tab;
  }

  isTabActive(tab: ReportsTab): boolean {
    return this.activeTab === tab;
  }

  /* =========================
     EXPORT
  ========================= */

  exportCsv(): void {
    this.exporting = true;
    this.error = '';

    this.reportsService.exportCsv(this.filters).subscribe({
      next: (blob: Blob) => {
        this.zone.run(() => {
          this.downloadBlob(blob);
          this.exporting = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudo exportar el reporte.';
          this.exporting = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  private downloadBlob(blob: Blob): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');

    const start = this.filters.start_date || 'inicio';
    const end = this.filters.end_date || 'fin';

    link.href = url;
    link.download = `reportes_pagina3d_${start}_${end}.csv`;
    link.click();

    window.URL.revokeObjectURL(url);
  }

  /* =========================
     NAVIGATION
  ========================= */

  openTarget(target: string): void {
    if (!target) {
      return;
    }

    this.router.navigateByUrl(target);
  }

  openOrders(): void {
    this.router.navigate(['/orders']);
  }

  openFinance(): void {
    this.router.navigate(['/finance']);
  }

  openClients(): void {
    this.router.navigate(['/clients']);
  }

  openMaterials(): void {
    this.router.navigate(['/materials']);
  }

  openProduction(): void {
    this.router.navigate(['/production']);
  }

  openEmployees(): void {
    this.router.navigate(['/employees']);
  }

  /* =========================
     GETTERS
  ========================= */

  get summary(): ReportsSummary {
    return this.dashboard.summary;
  }

  get sales(): ReportsSales {
    return this.dashboard.sales;
  }

  get quotes(): ReportsQuotes {
    return this.dashboard.quotes;
  }

  get finance(): ReportsFinance {
    return this.dashboard.finance;
  }

  get clients(): ReportsClients {
    return this.dashboard.clients;
  }

  get inventory(): ReportsInventory {
    return this.dashboard.inventory;
  }

  get production(): ReportsProduction {
    return this.dashboard.production;
  }

  get employees(): ReportsEmployees {
    return this.dashboard.employees;
  }

  get costs(): ReportsCosts {
    return this.dashboard.costs;
  }

  get alerts(): ReportsAlert[] {
    return this.dashboard.alerts;
  }

  get incomeCategories(): ReportsCategoryAmount[] {
    return this.finance.income_by_category || [];
  }

  get expenseCategories(): ReportsCategoryAmount[] {
    return this.finance.expense_by_category || [];
  }

  get accounts(): ReportsAccount[] {
    return this.finance.accounts || [];
  }

  get topOrders(): ReportTopOrder[] {
    return this.sales.top_orders || [];
  }

  get topClients(): ReportTopClient[] {
    return this.clients.top_clients || [];
  }

  get topColors(): ReportTopColor[] {
    return this.inventory.top_colors || [];
  }

  get periodLabel(): string {
    return `${this.formatDate(this.dashboard.period.start_date)} - ${this.formatDate(this.dashboard.period.end_date)}`;
  }

  get grossMarginLabel(): string {
    return `${this.summary.gross_margin_percent || 0}%`;
  }

  get collectionRate(): number {
    return this.getPercent(this.summary.collected, this.summary.sales);
  }

  get pendingRate(): number {
    return this.getPercent(this.summary.pending_collection, this.summary.sales);
  }

  get expenseRate(): number {
    return this.getPercent(this.finance.expenses, this.finance.income);
  }

  get payrollWeight(): number {
    return this.getPercent(this.employees.monthly_payroll, this.summary.sales);
  }

  get hasNegativeResult(): boolean {
    return Number(this.summary.net_financial_result || 0) < 0;
  }

  get hasAlerts(): boolean {
    return this.alerts.length > 0;
  }

  get criticalAlertsCount(): number {
    return this.alerts.filter(
      (alert: ReportsAlert) => alert.type === 'danger',
    ).length;
  }

  get warningAlertsCount(): number {
    return this.alerts.filter(
      (alert: ReportsAlert) => alert.type === 'warning',
    ).length;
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
    };

    return labels[status || ''] || status || '-';
  }

  getQuoteStatusLabel(status: string | null | undefined): string {
    const labels: Record<string, string> = {
      draft: 'Borrador',
      sent: 'Enviado',
      approved: 'Aprobado',
      rejected: 'Rechazado',
      converted: 'Convertido',
    };

    return labels[status || ''] || status || '-';
  }

  getEmployeeStatusLabel(status: string | null | undefined): string {
    const labels: Record<string, string> = {
      active: 'Activo',
      inactive: 'Inactivo',
      on_leave: 'Licencia',
      fired: 'Despedido',
      resigned: 'Renunció',
    };

    return labels[status || ''] || status || '-';
  }

  getAreaLabel(area: string | null | undefined): string {
    const labels: Record<string, string> = {
      production: 'Producción',
      admin: 'Administración',
      commercial: 'Comercial',
      finance: 'Finanzas',
      logistics: 'Logística',
      maintenance: 'Mantenimiento',
      general: 'General',
    };

    return labels[area || ''] || area || '-';
  }

  getCostStatusLabel(status: string | null | undefined): string {
    const labels: Record<string, string> = {
      pending: 'Pendiente',
      partial: 'Parcial',
      paid: 'Pagado',
      overdue: 'Vencido',
      cancelled: 'Cancelado',
    };

    return labels[status || ''] || status || '-';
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

  getCountFieldLabel(item: CountByField): string {
    const value = this.getCountFieldValue(item);

    return String(value || '-');
  }

  getOrderStatusFromCount(item: CountByField): string {
    return this.getOrderStatusLabel(
      String(this.getCountFieldValue(item) ?? ''),
    );
  }

  getQuoteStatusFromCount(item: CountByField): string {
    return this.getQuoteStatusLabel(
      String(this.getCountFieldValue(item) ?? ''),
    );
  }

  getEmployeeStatusFromCount(item: CountByField): string {
    return this.getEmployeeStatusLabel(
      String(this.getCountFieldValue(item) ?? ''),
    );
  }

  getAreaFromCount(item: CountByField): string {
    return this.getAreaLabel(
      String(this.getCountFieldValue(item) ?? ''),
    );
  }

  getCostStatusFromCount(item: CountByField): string {
    return this.getCostStatusLabel(
      String(this.getCountFieldValue(item) ?? ''),
    );
  }

  private getCountFieldValue(item: CountByField): string | number | null {
    const keys = Object.keys(item).filter((key: string) => key !== 'count');

    if (keys.length === 0) {
      return null;
    }

    return item[keys[0]] ?? null;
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

  formatNumber(value: number | string | null | undefined): string {
    const numberValue = Number(value ?? 0);

    return new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: 0,
    }).format(numberValue);
  }

  formatPercent(value: number | string | null | undefined): string {
    const numberValue = Number(value ?? 0);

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

  formatDateTime(value: string | null | undefined): string {
    if (!value) {
      return '-';
    }

    const date = new Date(value);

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

  /* =========================
     TRACK BY
  ========================= */

  trackAlert(index: number, alert: ReportsAlert): string {
    return `${alert.type}-${alert.title}-${index}`;
  }

  trackTopOrder(index: number, order: ReportTopOrder): number {
    return order.id;
  }

  trackTopClient(index: number, client: ReportTopClient): number {
    return client.id;
  }

  trackCategory(index: number, item: ReportsCategoryAmount): string {
    return `${item.category}-${index}`;
  }

  trackAccount(index: number, account: ReportsAccount): number {
    return account.id;
  }

  trackColor(index: number, color: ReportTopColor): string {
    return `${color.color}-${index}`;
  }

  trackCount(index: number, item: CountByField): string {
    return `${this.getCountFieldLabel(item)}-${index}`;
  }

  /* =========================
     EMPTY DATA
  ========================= */

  private getEmptyDashboard(): ReportsDashboard {
    return {
      period: {
        start_date: '',
        end_date: '',
      },
      summary: {
        sales: 0,
        collected: 0,
        pending_collection: 0,
        gross_profit: 0,
        gross_margin_percent: 0,
        net_financial_result: 0,
        orders: 0,
        quotes: 0,
        active_employees: 0,
        monthly_payroll: 0,
        low_stock: 0,
        overdue_orders: 0,
      },
      sales: {
        total_orders: 0,
        active_orders: 0,
        delivered_orders: 0,
        cancelled_orders: 0,
        overdue_orders: 0,
        total_sales: 0,
        paid_amount: 0,
        pending_amount: 0,
        real_cost: 0,
        real_profit: 0,
        gross_margin_percent: 0,
        average_ticket: 0,
        by_status: [],
        top_orders: [],
      },
      quotes: {
        total_quotes: 0,
        approved_quotes: 0,
        rejected_quotes: 0,
        converted_quotes: 0,
        sent_quotes: 0,
        conversion_rate_percent: 0,
        potential_revenue: 0,
        by_status: [],
      },
      finance: {
        income: 0,
        expenses: 0,
        net_result: 0,
        movement_count: 0,
        income_by_category: [],
        expense_by_category: [],
        accounts: [],
      },
      clients: {
        total_clients: 0,
        clients_with_sales: 0,
        clients_with_debt: 0,
        top_clients: [],
      },
      inventory: {
        total_items: 0,
        low_stock: 0,
        out_of_stock: 0,
        consumables: 0,
        assets: 0,
        top_colors: [],
      },
      production: {
        active_orders: 0,
        queued: 0,
        printing: 0,
        postprocessing: 0,
        ready: 0,
        delivered: 0,
        overdue: 0,
        by_status: [],
      },
      employees: {
        total: 0,
        active: 0,
        inactive: 0,
        on_leave: 0,
        monthly_payroll: 0,
        hourly_cost_total: 0,
        by_area: [],
        by_status: [],
      },
      costs: {
        total_costs: 0,
        paid_costs: 0,
        pending_costs: 0,
        overdue_costs: 0,
        total_amount: 0,
        paid_amount: 0,
        pending_amount: 0,
        by_status: [],
      },
      alerts: [],
      generated_at: '',
    };
  }

  private getTodayValue(): string {
    return this.formatDateKey(new Date());
  }

  private formatDateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }
}