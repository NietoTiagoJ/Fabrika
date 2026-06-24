import {
  ChangeDetectorRef,
  Component,
  NgZone,
  OnInit,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import {
  OrdersService,
  Order,
} from '../../core/services/orders';

type OrderStatusFilter =
  | 'all'
  | 'active'
  | 'pending'
  | 'approved'
  | 'queued'
  | 'in_production'
  | 'printing'
  | 'postprocessing'
  | 'ready'
  | 'delivered'
  | 'cancelled'
  | 'overdue';

type OrderDateFilter =
  | 'all'
  | 'today'
  | 'tomorrow'
  | 'week'
  | 'overdue'
  | 'no_date';

type OrderPriorityFilter =
  | 'all'
  | 'low'
  | 'normal'
  | 'medium'
  | 'high'
  | 'urgent';

type OrderHealth =
  | 'neutral'
  | 'success'
  | 'warning'
  | 'danger'
  | 'purple'
  | 'blue';

interface OrderKpi {
  label: string;
  value: string;
  helper: string;
  tone: OrderHealth;
}

interface OrderTabItem {
  key: OrderStatusFilter;
  label: string;
  count: number;
}

interface ClientTotal {
  name: string;
  total: number;
  orders: number;
}

interface UpcomingDelivery {
  order: Order;
  label: string;
  health: OrderHealth;
}

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
  ],
  templateUrl: './orders.html',
  styleUrl: './orders.scss',
})
export class Orders implements OnInit {
  orders: Order[] = [];
  selectedOrder: Order | null = null;

  loading = true;
  error = '';
  successMessage = '';

  updatingOrderId: number | null = null;
  openMenuOrderId: number | null = null;

  searchTerm = '';
  statusFilter: OrderStatusFilter = 'all';
  priorityFilter: OrderPriorityFilter = 'all';
  dateFilter: OrderDateFilter = 'all';
  clientFilter = 'all';

  constructor(
    private ordersService: OrdersService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private zone: NgZone,
  ) {}

  ngOnInit(): void {
    this.loadOrders();
  }

  /* =========================
     LOAD
  ========================= */

  loadOrders(): void {
    this.loading = true;
    this.error = '';
    this.successMessage = '';

    this.ordersService.getOrders().subscribe({
      next: (response: Order[]) => {
        this.zone.run(() => {
          this.orders = response || [];

          if (this.selectedOrder) {
            this.selectedOrder =
              this.orders.find((order: Order) => order.id === this.selectedOrder?.id) ||
              this.orders[0] ||
              null;
          } else {
            this.selectedOrder = this.orders[0] || null;
          }

          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: unknown) => {
        this.zone.run(() => {
          console.error('Error cargando órdenes:', error);
          this.error = 'No se pudieron cargar los pedidos.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  reload(): void {
    this.loadOrders();
  }

  /* =========================
     NAVIGATION
  ========================= */

  openCreateOrder(): void {
    this.router.navigate(['/commercial/create'], {
      queryParams: {
        type: 'order',
      },
    });
  }

  openReports(): void {
    this.router.navigate(['/reports']);
  }

  openProduction(): void {
    this.router.navigate(['/production']);
  }

  openFinance(): void {
    this.router.navigate(['/finance']);
  }

  /* =========================
     FILTERS
  ========================= */

  get filteredOrders(): Order[] {
    const search = this.normalize(this.searchTerm);

    return this.orders.filter((order: Order) => {
      const searchable = [
        this.getOrderNumber(order),
        this.getOrderClientName(order),
        this.getOrderMainLabel(order),
        this.getOrderSubtitle(order),
        this.getOrderStatusLabel(order.status),
        this.getPriorityLabel(order.priority),
        this.getPaymentStatusLabel(order),
        this.pickString(order, ['client_email', 'email']),
        this.pickString(order, ['client_phone', 'phone']),
      ]
        .map((value) => this.normalize(value))
        .join(' ');

      const matchesSearch = !search || searchable.includes(search);

      const matchesStatus = this.matchesStatusFilter(order);

      const matchesPriority =
        this.priorityFilter === 'all' ||
        order.priority === this.priorityFilter ||
        (this.priorityFilter === 'medium' && order.priority === 'normal');

      const matchesClient =
        this.clientFilter === 'all' ||
        this.getOrderClientName(order) === this.clientFilter;

      const matchesDate = this.matchesDateFilter(order);

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesClient &&
        matchesDate
      );
    });
  }

  private matchesStatusFilter(order: Order): boolean {
    if (this.statusFilter === 'all') {
      return true;
    }

    if (this.statusFilter === 'active') {
      return !['delivered', 'cancelled'].includes(order.status);
    }

    if (this.statusFilter === 'overdue') {
      return this.isOrderOverdue(order);
    }

    if (this.statusFilter === 'in_production') {
      return ['in_production', 'queued', 'printing', 'postprocessing'].includes(order.status);
    }

    return order.status === this.statusFilter;
  }

  matchesDateFilter(order: Order): boolean {
    if (this.dateFilter === 'all') {
      return true;
    }

    if (this.dateFilter === 'no_date') {
      return !order.due_date;
    }

    if (this.dateFilter === 'overdue') {
      return this.isOrderOverdue(order);
    }

    if (!order.due_date) {
      return false;
    }

    const days = this.getDaysUntil(order.due_date);

    if (this.dateFilter === 'today') {
      return days === 0;
    }

    if (this.dateFilter === 'tomorrow') {
      return days === 1;
    }

    if (this.dateFilter === 'week') {
      return days >= 0 && days <= 7;
    }

    return true;
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.statusFilter = 'all';
    this.priorityFilter = 'all';
    this.dateFilter = 'all';
    this.clientFilter = 'all';
  }

  setStatusFilter(status: OrderStatusFilter): void {
    this.statusFilter = status;
  }

  getClients(): string[] {
    const names = this.orders
      .map((order: Order) => this.getOrderClientName(order))
      .filter(Boolean);

    return Array.from(new Set(names)).sort();
  }

  /* =========================
     SELECTION / MENU
  ========================= */

  selectOrder(order: Order): void {
    this.selectedOrder = order;
    this.openMenuOrderId = null;
  }

  toggleMenu(order: Order, event: MouseEvent): void {
    event.stopPropagation();

    this.openMenuOrderId =
      this.openMenuOrderId === order.id
        ? null
        : order.id;
  }

  closeMenu(): void {
    this.openMenuOrderId = null;
  }

  /* =========================
     STATUS ACTIONS
  ========================= */

  updateStatus(order: Order, status: string): void {
    if (!this.canUpdate(order)) {
      return;
    }

    this.updatingOrderId = order.id;
    this.error = '';
    this.successMessage = '';

    this.ordersService.updateOrderStatus(order.id, status).subscribe({
      next: () => {
        this.zone.run(() => {
          this.updatingOrderId = null;
          this.openMenuOrderId = null;
          this.successMessage = `Pedido ${this.getOrderNumber(order)} actualizado.`;
          this.loadOrders();
          this.cdr.detectChanges();
        });
      },
      error: (error: unknown) => {
        this.zone.run(() => {
          console.error('Error actualizando estado:', error);
          this.error = 'No se pudo actualizar el estado del pedido.';
          this.updatingOrderId = null;
          this.cdr.detectChanges();
        });
      },
    });
  }

  advanceOrder(order: Order): void {
    const nextStatus = this.getNextStatus(order);

    if (!nextStatus) {
      return;
    }

    this.updateStatus(order, nextStatus);
  }

  getNextStatus(order: Order): string | null {
    const status = order.status;

    if (status === 'pending' || status === 'approved') {
      return 'queued';
    }

    if (status === 'queued') {
      return 'printing';
    }

    if (status === 'printing' || status === 'in_production') {
      return 'postprocessing';
    }

    if (status === 'postprocessing') {
      return 'ready';
    }

    if (status === 'ready') {
      return 'delivered';
    }

    if (status === 'cancelled') {
      return 'pending';
    }

    return null;
  }

  getNextStatusLabel(order: Order): string {
    const nextStatus = this.getNextStatus(order);

    if (!nextStatus) {
      return 'Sin acción';
    }

    const labels: Record<string, string> = {
      queued: 'Enviar a cola',
      printing: 'Iniciar impresión',
      postprocessing: 'Pasar a postproceso',
      ready: 'Marcar listo',
      delivered: 'Entregar',
      pending: 'Reabrir',
    };

    return labels[nextStatus] || this.getStatusLabel(nextStatus);
  }

  canAdvance(order: Order): boolean {
    return !!this.getNextStatus(order) && this.canUpdate(order);
  }

  canCancel(order: Order): boolean {
    return !['delivered', 'cancelled'].includes(order.status);
  }

  canUpdate(order: Order): boolean {
    return this.updatingOrderId !== order.id;
  }

  /* =========================
     KPI / SUMMARY
  ========================= */

  get kpis(): OrderKpi[] {
    return [
      {
        label: 'Pedidos activos',
        value: String(this.getActiveCount()),
        helper: `${this.getOverdueCount()} atrasados · ${this.getUrgentCount()} urgentes`,
        tone: this.getOverdueCount() > 0 ? 'danger' : 'purple',
      },
      {
        label: 'Facturación',
        value: this.money(this.getTotalBilling()),
        helper: `${this.orders.length} pedidos totales`,
        tone: 'success',
      },
      {
        label: 'Pendiente de cobro',
        value: this.money(this.getTotalPendingAmount()),
        helper: `${this.getDebtOrdersCount()} pedidos con saldo`,
        tone: this.getTotalPendingAmount() > 0 ? 'warning' : 'success',
      },
      {
        label: 'Listos para entregar',
        value: String(this.getReadyCount()),
        helper: 'Pedidos terminados',
        tone: 'blue',
      },
      {
        label: 'Próximas entregas',
        value: String(this.getUpcomingDeliveriesCount()),
        helper: `${this.getDueTodayCount()} para hoy`,
        tone: this.getDueTodayCount() > 0 ? 'warning' : 'neutral',
      },
    ];
  }

  get tabItems(): OrderTabItem[] {
    return [
      {
        key: 'all',
        label: 'Todos',
        count: this.orders.length,
      },
      {
        key: 'active',
        label: 'Activos',
        count: this.getActiveCount(),
      },
      {
        key: 'in_production',
        label: 'Producción',
        count: this.getInProductionCount(),
      },
      {
        key: 'ready',
        label: 'Listos',
        count: this.getReadyCount(),
      },
      {
        key: 'delivered',
        label: 'Entregados',
        count: this.getDeliveredCount(),
      },
      {
        key: 'overdue',
        label: 'Atrasados',
        count: this.getOverdueCount(),
      },
      {
        key: 'cancelled',
        label: 'Cancelados',
        count: this.getCancelledCount(),
      },
    ];
  }

  getTotalBilling(): number {
    return this.orders.reduce(
      (sum: number, order: Order) => sum + this.toNumber((order as any).final_price),
      0,
    );
  }

  getTotalPaidAmount(): number {
    return this.orders.reduce(
      (sum: number, order: Order) => sum + this.toNumber((order as any).paid_amount),
      0,
    );
  }

  getTotalPendingAmount(): number {
    return this.orders.reduce(
      (sum: number, order: Order) => sum + this.toNumber((order as any).pending_amount),
      0,
    );
  }

  getAverageTicket(): number {
    if (!this.orders.length) {
      return 0;
    }

    return this.getTotalBilling() / this.orders.length;
  }

  getOverdueCount(): number {
    return this.orders.filter((order: Order) => this.isOrderOverdue(order)).length;
  }

  getReadyCount(): number {
    return this.orders.filter((order: Order) => order.status === 'ready').length;
  }

  getPendingCount(): number {
    return this.orders.filter(
      (order: Order) => ['pending', 'approved'].includes(order.status),
    ).length;
  }

  getInProductionCount(): number {
    return this.orders.filter(
      (order: Order) =>
        ['queued', 'printing', 'postprocessing', 'in_production'].includes(order.status),
    ).length;
  }

  getDeliveredCount(): number {
    return this.orders.filter((order: Order) => order.status === 'delivered').length;
  }

  getCancelledCount(): number {
    return this.orders.filter((order: Order) => order.status === 'cancelled').length;
  }

  getActiveCount(): number {
    return this.orders.filter(
      (order: Order) => !['delivered', 'cancelled'].includes(order.status),
    ).length;
  }

  getUrgentCount(): number {
    return this.orders.filter(
      (order: Order) => ['urgent', 'high'].includes(order.priority),
    ).length;
  }

  getDebtOrdersCount(): number {
    return this.orders.filter((order: Order) => this.hasDebt(order)).length;
  }

  getUpcomingDeliveriesCount(): number {
    return this.orders.filter((order: Order) => {
      if (!order.due_date || order.status === 'delivered' || order.status === 'cancelled') {
        return false;
      }

      const days = this.getDaysUntil(order.due_date);

      return days >= 0 && days <= 7;
    }).length;
  }

  getDueTodayCount(): number {
    return this.orders.filter((order: Order) => {
      if (!order.due_date || ['delivered', 'cancelled'].includes(order.status)) {
        return false;
      }

      return this.getDaysUntil(order.due_date) === 0;
    }).length;
  }

  getDueThisWeekCount(): number {
    return this.orders.filter((order: Order) => {
      if (!order.due_date || ['delivered', 'cancelled'].includes(order.status)) {
        return false;
      }

      const days = this.getDaysUntil(order.due_date);

      return days >= 0 && days <= 7;
    }).length;
  }

  getOnTimeRate(): number {
    const finished = this.orders.filter(
      (order: Order) => order.status === 'delivered',
    );

    if (!finished.length) {
      return 0;
    }

    const onTime = finished.filter(
      (order: Order) => !this.isOrderOverdue(order),
    ).length;

    return Math.round((onTime / finished.length) * 100);
  }

  /* =========================
     ORDER DISPLAY
  ========================= */

  getOrderNumber(order: Order): string {
    return this.pickString(order, ['order_number']) || `OT-${order.id}`;
  }

  getOrderClientName(order: Order): string {
    const name = this.pickString(order, ['client_name', 'client_full_name', 'customer_name']);

    if (name && !name.includes('bound method')) {
      return name;
    }

    const clientId = this.pickString(order, ['client']);

    return clientId ? `Cliente #${clientId}` : 'Cliente sin asignar';
  }

  getOrderMainLabel(order: Order): string {
    const value = this.pickString(order, [
      'item_name',
      'file_name',
      'product_name',
      'project_name',
      'title',
      'name',
      'description',
    ]);

    if (value) {
      return value;
    }

    const notes = this.pickString(order, ['notes']);

    if (notes) {
      return notes.slice(0, 70);
    }

    return 'Pedido sin descripción';
  }

  getOrderSubtitle(order: Order): string {
    const parts = [
      this.pickString(order, ['material_name']),
      this.pickString(order, ['printer_name']),
      this.getItemsCount(order) > 0 ? `${this.getItemsCount(order)} items` : '',
    ].filter(Boolean);

    return parts.length ? parts.join(' · ') : this.getOrderClientName(order);
  }

  getOrderTechnicalLabel(order: Order): string {
    const material = this.pickString(order, ['material_name']) || 'Sin material';
    const printer = this.pickString(order, ['printer_name']) || 'Sin impresora';

    return `${material} · ${printer}`;
  }

  getOrderDeliveryLabel(order: Order): string {
    if (!order.due_date) {
      return 'Sin fecha';
    }

    if (order.status === 'delivered') {
      return 'Entregado';
    }

    if (this.isOrderOverdue(order)) {
      return 'Atrasado';
    }

    const days = this.getDaysUntil(order.due_date);

    if (days === 0) {
      return 'Entrega hoy';
    }

    if (days === 1) {
      return 'Entrega mañana';
    }

    return `Faltan ${days} días`;
  }

  getOrderHealth(order: Order): OrderHealth {
    if (this.isOrderOverdue(order) || order.priority === 'urgent') {
      return 'danger';
    }

    if (order.priority === 'high' || this.getDaysUntil(order.due_date) <= 1) {
      return 'warning';
    }

    if (order.status === 'ready' || order.status === 'delivered') {
      return 'success';
    }

    if (['queued', 'printing', 'postprocessing', 'in_production'].includes(order.status)) {
      return 'blue';
    }

    return 'neutral';
  }

  getOrderRowClass(order: Order): string {
    if (this.isOrderOverdue(order) || order.priority === 'urgent') {
      return 'danger-row';
    }

    if (order.priority === 'high') {
      return 'warning-row';
    }

    return '';
  }

  isOrderOverdue(order: Order): boolean {
    if (Boolean((order as any).is_overdue)) {
      return true;
    }

    if (!order.due_date) {
      return false;
    }

    if (['delivered', 'cancelled'].includes(order.status)) {
      return false;
    }

    return this.getDaysUntil(order.due_date) < 0;
  }

  getItemsCount(order: Order): number {
    return (order as any).items?.length || 0;
  }

  hasDebt(order: Order): boolean {
    return this.toNumber((order as any).pending_amount) > 0;
  }

  getClientInitials(name: string | null | undefined): string {
    if (!name) {
      return 'CL';
    }

    const initials = name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part: string) => part[0])
      .join('')
      .toUpperCase();

    return initials || 'CL';
  }

  /* =========================
     LABELS / CLASSES
  ========================= */

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      draft: 'Borrador',
      pending: 'Pendiente',
      approved: 'Aprobado',
      queued: 'En cola',
      in_production: 'En producción',
      printing: 'Imprimiendo',
      postprocessing: 'Postproceso',
      ready: 'Listo',
      delivered: 'Entregado',
      cancelled: 'Cancelado',
    };

    return labels[status] || status;
  }

  getOrderStatusLabel(status: string): string {
    return this.getStatusLabel(status);
  }

  getStatusClass(status: string): string {
    return `status-${status || 'pending'}`;
  }

  getPriorityLabel(priority: string): string {
    const labels: Record<string, string> = {
      low: 'Baja',
      normal: 'Normal',
      medium: 'Media',
      high: 'Alta',
      urgent: 'Urgente',
    };

    return labels[priority] || priority || 'Normal';
  }

  getPriorityClass(priority: string): string {
    return `priority-${priority || 'normal'}`;
  }

  getPaymentStatusLabel(order: Order): string {
    const status = this.pickString(order, ['payment_status']);

    if (status) {
      const labels: Record<string, string> = {
        pending: 'Pendiente',
        partial: 'Parcial',
        paid: 'Pagado',
        overdue: 'Vencido',
        cancelled: 'Cancelado',
      };

      return labels[status] || status;
    }

    if (this.toNumber((order as any).pending_amount) <= 0) {
      return 'Pagado';
    }

    if (this.toNumber((order as any).paid_amount) > 0) {
      return 'Parcial';
    }

    return 'Pendiente';
  }

  getPaymentStatusClass(order: Order): string {
    const label = this.getPaymentStatusLabel(order).toLowerCase();

    if (label.includes('pagado')) {
      return 'payment-paid';
    }

    if (label.includes('parcial')) {
      return 'payment-partial';
    }

    if (label.includes('vencido')) {
      return 'payment-overdue';
    }

    return 'payment-pending';
  }

  getHealthClass(health: OrderHealth | string): string {
    return `health-${health || 'neutral'}`;
  }

  getKpiClass(tone: OrderHealth): string {
    return `kpi-${tone}`;
  }

  /* =========================
     PROGRESS
  ========================= */

  getProgressValue(order: Order): number {
    const progress = this.toNumber((order as any).progress_percent);

    if (progress > 0) {
      return Math.min(Math.max(progress, 0), 100);
    }

    const values: Record<string, number> = {
      draft: 0,
      pending: 10,
      approved: 18,
      queued: 28,
      in_production: 50,
      printing: 55,
      postprocessing: 76,
      ready: 92,
      delivered: 100,
      cancelled: 0,
    };

    return values[order.status] ?? 0;
  }

  getProgressWidth(order: Order): string {
    return `${this.getProgressValue(order)}%`;
  }

  /* =========================
     LISTS
  ========================= */

  getTopClients(): ClientTotal[] {
    const totals: Record<string, ClientTotal> = {};

    for (const order of this.orders) {
      const name = this.getOrderClientName(order);

      if (!totals[name]) {
        totals[name] = {
          name,
          total: 0,
          orders: 0,
        };
      }

      totals[name].total += this.toNumber((order as any).final_price);
      totals[name].orders += 1;
    }

    return Object.values(totals)
      .sort((a: ClientTotal, b: ClientTotal) => b.total - a.total)
      .slice(0, 5);
  }

  getUpcomingDeliveries(): UpcomingDelivery[] {
    return this.orders
      .filter((order: Order) => {
        if (!order.due_date || ['delivered', 'cancelled'].includes(order.status)) {
          return false;
        }

        return this.getDaysUntil(order.due_date) <= 10;
      })
      .sort((a: Order, b: Order) => {
        const dateA = new Date(a.due_date || '').getTime();
        const dateB = new Date(b.due_date || '').getTime();

        return dateA - dateB;
      })
      .slice(0, 5)
      .map((order: Order) => ({
        order,
        label: this.getOrderDeliveryLabel(order),
        health: this.getOrderHealth(order),
      }));
  }

  /* =========================
     EXPORT
  ========================= */

  exportOrders(): void {
    const headers = [
      'Pedido',
      'Cliente',
      'Trabajo',
      'Estado',
      'Prioridad',
      'Pago',
      'Total',
      'Pagado',
      'Pendiente',
      'Entrega',
      'Acción sugerida',
    ];

    const rows = this.filteredOrders.map((order: Order) => [
      this.getOrderNumber(order),
      this.getOrderClientName(order),
      this.getOrderMainLabel(order),
      this.getStatusLabel(order.status),
      this.getPriorityLabel(order.priority),
      this.getPaymentStatusLabel(order),
      this.toNumber((order as any).final_price),
      this.toNumber((order as any).paid_amount),
      this.toNumber((order as any).pending_amount),
      this.formatDate(order.due_date),
      this.getNextStatusLabel(order),
    ]);

    const csvContent = [
      headers,
      ...rows,
    ]
      .map((row) =>
        row
          .map((value) => this.formatCsvValue(value))
          .join(','),
      )
      .join('\n');

    this.downloadCsv(csvContent);
  }

  private downloadCsv(csv: string): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `pedidos_${this.formatDateKey(new Date())}.csv`;
    link.click();

    window.URL.revokeObjectURL(url);
  }

  private formatCsvValue(value: unknown): string {
    const text = String(value ?? '').replace(/"/g, '""');

    return `"${text}"`;
  }

  /* =========================
     FORMATTERS
  ========================= */

  formatDate(value: string | null | undefined): string {
    if (!value) {
      return '-';
    }

    const date = value.includes('T')
      ? new Date(value)
      : new Date(`${value}T00:00:00`);

    if (Number.isNaN(date.getTime())) {
      return '-';
    }

    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }

  money(value: string | number | null | undefined): string {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(this.toNumber(value));
  }

  number(value: string | number | null | undefined): string {
    return new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: 0,
    }).format(this.toNumber(value));
  }

  percent(value: string | number | null | undefined): string {
    return `${new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: 1,
    }).format(this.toNumber(value))}%`;
  }

  private getDaysUntil(value: string | null | undefined): number {
    if (!value) {
      return 9999;
    }

    const today = new Date();
    const date = value.includes('T')
      ? new Date(value)
      : new Date(`${value}T00:00:00`);

    today.setHours(0, 0, 0, 0);
    date.setHours(0, 0, 0, 0);

    if (Number.isNaN(date.getTime())) {
      return 9999;
    }

    const difference = date.getTime() - today.getTime();

    return Math.ceil(difference / (1000 * 60 * 60 * 24));
  }

  private formatDateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private normalize(value: string | number | null | undefined): string {
    return (value ?? '')
      .toString()
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  private toNumber(value: string | number | null | undefined): number {
    const numberValue = Number(value || 0);

    return Number.isFinite(numberValue) ? numberValue : 0;
  }

  private pickString(order: Order, keys: string[]): string {
    const source = order as any;

    for (const key of keys) {
      const value = source[key];

      if (value === null || value === undefined || value === '') {
        continue;
      }

      return String(value);
    }

    return '';
  }

  /* =========================
     TRACK BY
  ========================= */

  trackOrder(index: number, order: Order): number {
    return order.id;
  }

  trackTab(index: number, tab: OrderTabItem): string {
    return tab.key;
  }

  trackKpi(index: number, kpi: OrderKpi): string {
    return `${kpi.label}-${index}`;
  }

  trackClient(index: number, client: string): string {
    return client;
  }

  trackClientTotal(index: number, client: ClientTotal): string {
    return client.name;
  }

  trackUpcomingDelivery(index: number, item: UpcomingDelivery): number {
    return item.order.id;
  }
}