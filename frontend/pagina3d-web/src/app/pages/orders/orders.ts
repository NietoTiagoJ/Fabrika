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
  OrderItem,
  OrderPayment,
  OrderAttachment,
  OrderProductionSummary,
  ApiListResponse,
} from '../../core/services/orders';

type OrderStatusFilter =
  | 'all'
  | 'active'
  | 'draft'
  | 'pending'
  | 'approved'
  | 'in_production'
  | 'ready'
  | 'delivered'
  | 'cancelled'
  | 'overdue'
  | 'with_debt'
  | 'with_failures';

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
  | 'high'
  | 'urgent';

type OrderHealth =
  | 'neutral'
  | 'success'
  | 'warning'
  | 'danger'
  | 'purple'
  | 'blue';

type TimelineStatus = 'done' | 'current' | 'pending' | 'failed';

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

interface OrderTimelineStep {
  key: string;
  label: string;
  description: string;
  date?: string;
  status: TimelineStatus;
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
  saving = false;
  error = '';
  successMessage = '';

  detailPanelOpen = false;
  updatingOrderId: number | null = null;
  openMenuOrderId: number | null = null;

  searchTerm = '';
  statusFilter: OrderStatusFilter = 'all';
  priorityFilter: OrderPriorityFilter = 'all';
  dateFilter: OrderDateFilter = 'all';
  clientFilter = 'all';

  paymentAmount = '';
  paymentMethod = 'Efectivo';
  paymentNotes = '';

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
      next: (response: ApiListResponse<Order>) => {
        this.zone.run(() => {
          this.orders = this.normalizeList<Order>(response);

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
          console.error('Error cargando pedidos:', error);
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

  private normalizeList<T>(value: ApiListResponse<T> | T[] | { results?: T[] } | null | undefined): T[] {
    if (Array.isArray(value)) {
      return value;
    }

    if (value?.results && Array.isArray(value.results)) {
      return value.results;
    }

    return [];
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

  openMaterials(): void {
    this.router.navigate(['/materials']);
  }

  /* =========================
     SELECTION / DRAWER
  ========================= */

  selectOrder(order: Order): void {
    this.selectedOrder = order;
    this.detailPanelOpen = true;
    this.openMenuOrderId = null;
    this.resetPaymentForm(order);
  }

  closeDetailPanel(): void {
    this.detailPanelOpen = false;
  }

  toggleMenu(order: Order, event: Event): void {
    event.stopPropagation();
    this.openMenuOrderId = this.openMenuOrderId === order.id ? null : order.id;
  }

  closeMenu(): void {
    this.openMenuOrderId = null;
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
        this.getStatusLabel(order.status),
        this.getPriorityLabel(order.priority),
        this.getPaymentStatusLabel(order),
        this.getProductionStatusLabel(order.production_status || ''),
        this.pickString(order, ['client_email', 'email']),
        this.pickString(order, ['client_phone', 'phone']),
      ]
        .map((value) => this.normalize(value))
        .join(' ');

      const matchesSearch = !search || searchable.includes(search);
      const matchesStatus = this.matchesStatusFilter(order);

      const matchesPriority =
        this.priorityFilter === 'all' ||
        order.priority === this.priorityFilter;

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

    if (this.statusFilter === 'with_debt') {
      return this.hasDebt(order);
    }

    if (this.statusFilter === 'with_failures') {
      return !!order.production_has_failures;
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

    const date = this.parseDate(order.due_date);

    if (!date) {
      return false;
    }

    const today = this.startOfDay(new Date());
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    const weekEnd = new Date(today);
    weekEnd.setDate(today.getDate() + 7);

    const target = this.startOfDay(date);

    if (this.dateFilter === 'today') {
      return target.getTime() === today.getTime();
    }

    if (this.dateFilter === 'tomorrow') {
      return target.getTime() === tomorrow.getTime();
    }

    if (this.dateFilter === 'week') {
      return target >= today && target <= weekEnd;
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
    return Array
      .from(new Set(this.orders.map((order: Order) => this.getOrderClientName(order)).filter(Boolean)))
      .sort((a: string, b: string) => a.localeCompare(b));
  }

  /* =========================
     ACTIONS
  ========================= */

  approveOrder(order: Order): void {
    this.runOrderAction(order, () => this.ordersService.approveOrder(order.id), 'Pedido aprobado.');
  }

  sendToProduction(order: Order): void {
    this.runOrderAction(order, () => this.ordersService.sendToProduction(order.id), 'Pedido enviado a producción.');
  }

  markReady(order: Order): void {
    this.runOrderAction(order, () => this.ordersService.markReady(order.id), 'Pedido marcado como listo.');
  }

  markDelivered(order: Order): void {
    this.runOrderAction(order, () => this.ordersService.markDelivered(order.id), 'Pedido entregado.');
  }

  cancelOrder(order: Order): void {
    this.runOrderAction(order, () => this.ordersService.cancelOrder(order.id), 'Pedido cancelado.');
  }

  advanceOrder(order: Order): void {
    if (this.canApprove(order)) {
      this.approveOrder(order);
      return;
    }

    if (this.canSendToProduction(order)) {
      this.sendToProduction(order);
      return;
    }

    if (this.canMarkReady(order)) {
      this.markReady(order);
      return;
    }

    if (this.canDeliver(order)) {
      this.markDelivered(order);
      return;
    }
  }

  registerPayment(order: Order): void {
    if (this.saving || this.toNumber(this.paymentAmount) <= 0) {
      return;
    }

    this.saving = true;
    this.error = '';

    this.ordersService.registerPayment(order.id, {
      amount: this.paymentAmount,
      payment_method: this.paymentMethod,
      notes: this.paymentNotes,
      idempotency_key: `order-${order.id}-payment-${Date.now()}`,
    }).subscribe({
      next: () => {
        this.zone.run(() => {
          this.successMessage = 'Pago registrado.';
          this.saving = false;
          this.loadOrders();
        });
      },
      error: (error: unknown) => {
        this.zone.run(() => {
          console.error('Error registrando pago:', error);
          this.error = 'No se pudo registrar el pago.';
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  private runOrderAction(order: Order, action: () => any, successMessage: string): void {
    if (this.updatingOrderId || this.saving) {
      return;
    }

    this.updatingOrderId = order.id;
    this.saving = true;
    this.error = '';

    action().subscribe({
      next: () => {
        this.zone.run(() => {
          this.successMessage = successMessage;
          this.updatingOrderId = null;
          this.saving = false;
          this.loadOrders();
        });
      },
      error: (error: unknown) => {
        this.zone.run(() => {
          console.error('Error actualizando pedido:', error);
          const detail = (error as any)?.error?.detail || 'No se pudo actualizar el pedido.';
          this.error = detail;
          this.updatingOrderId = null;
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  canAdvance(order: Order): boolean {
    return this.canApprove(order) ||
      this.canSendToProduction(order) ||
      this.canMarkReady(order) ||
      this.canDeliver(order);
  }

  canApprove(order: Order): boolean {
    return order.can_approve ?? ['draft', 'pending'].includes(order.status);
  }

  canSendToProduction(order: Order): boolean {
    return order.can_send_to_production ?? (
      order.status === 'approved' &&
      this.getProductionRequiredItems(order).length > 0
    );
  }

  canMarkReady(order: Order): boolean {
    if (order.can_mark_ready !== undefined) {
      return order.can_mark_ready;
    }

    return ['approved', 'in_production'].includes(order.status);
  }

  canDeliver(order: Order): boolean {
    return order.can_deliver ?? order.status === 'ready';
  }

  canCancel(order: Order): boolean {
    return order.can_cancel ?? !['delivered', 'cancelled'].includes(order.status);
  }

  getNextStatusLabel(order: Order): string {
    if (this.canApprove(order)) {
      return 'Aprobar pedido';
    }

    if (this.canSendToProduction(order)) {
      return 'Enviar a producción';
    }

    if (this.canMarkReady(order)) {
      return 'Marcar listo';
    }

    if (this.canDeliver(order)) {
      return 'Marcar entregado';
    }

    return 'Sin acción pendiente';
  }

  private resetPaymentForm(order: Order): void {
    const pending = this.toNumber(order.pending_amount);
    this.paymentAmount = pending > 0 ? String(pending) : '';
    this.paymentMethod = 'Efectivo';
    this.paymentNotes = '';
  }

  /* =========================
     KPI / TABS
  ========================= */

  get kpis(): OrderKpi[] {
    return [
      {
        label: 'Pedidos activos',
        value: String(this.getActiveCount()),
        helper: `${this.getInProductionCount()} en producción`,
        tone: 'blue',
      },
      {
        label: 'Atrasados',
        value: String(this.getOverdueCount()),
        helper: 'Pedidos con fecha vencida',
        tone: this.getOverdueCount() > 0 ? 'danger' : 'success',
      },
      {
        label: 'Listos',
        value: String(this.getReadyCount()),
        helper: 'Pendientes de entrega',
        tone: 'success',
      },
      {
        label: 'Pendiente cobro',
        value: this.money(this.getPendingCollectionTotal()),
        helper: `${this.getOrdersWithDebtCount()} pedidos con saldo`,
        tone: this.getPendingCollectionTotal() > 0 ? 'warning' : 'success',
      },
      {
        label: 'Fallas producción',
        value: String(this.getOrdersWithFailuresCount()),
        helper: 'Requieren revisión operativa',
        tone: this.getOrdersWithFailuresCount() > 0 ? 'danger' : 'purple',
      },
    ];
  }

  get tabItems(): OrderTabItem[] {
    return [
      { key: 'all', label: 'Todos', count: this.orders.length },
      { key: 'active', label: 'Activos', count: this.getActiveCount() },
      { key: 'pending', label: 'Pendientes', count: this.getStatusCount('pending') },
      { key: 'approved', label: 'Aprobados', count: this.getStatusCount('approved') },
      { key: 'in_production', label: 'Producción', count: this.getInProductionCount() },
      { key: 'ready', label: 'Listos', count: this.getReadyCount() },
      { key: 'with_debt', label: 'A cobrar', count: this.getOrdersWithDebtCount() },
      { key: 'overdue', label: 'Atrasados', count: this.getOverdueCount() },
    ];
  }

  getActiveCount(): number {
    return this.orders.filter((order: Order) => !['delivered', 'cancelled'].includes(order.status)).length;
  }

  getStatusCount(status: string): number {
    return this.orders.filter((order: Order) => order.status === status).length;
  }

  getPendingCount(): number {
    return this.getStatusCount('pending');
  }

  getApprovedCount(): number {
    return this.getStatusCount('approved');
  }

  getInProductionCount(): number {
    return this.orders.filter((order: Order) => {
      return order.status === 'in_production' ||
        ['planned', 'materials_reserved', 'in_progress', 'postprocess', 'quality_check'].includes(order.production_status || '');
    }).length;
  }

  getReadyCount(): number {
    return this.getStatusCount('ready');
  }

  getDeliveredCount(): number {
    return this.getStatusCount('delivered');
  }

  getCancelledCount(): number {
    return this.getStatusCount('cancelled');
  }

  getOverdueCount(): number {
    return this.orders.filter((order: Order) => this.isOrderOverdue(order)).length;
  }

  getOrdersWithDebtCount(): number {
    return this.orders.filter((order: Order) => this.hasDebt(order)).length;
  }

  getOrdersWithFailuresCount(): number {
    return this.orders.filter((order: Order) => !!order.production_has_failures).length;
  }

  getPendingCollectionTotal(): number {
    return this.orders.reduce((sum: number, order: Order) => sum + this.toNumber(order.pending_amount), 0);
  }

  getTotalBilled(): number {
    return this.orders.reduce((sum: number, order: Order) => sum + this.toNumber(order.final_price), 0);
  }

  getTotalCollected(): number {
    return this.orders.reduce((sum: number, order: Order) => sum + this.toNumber(order.paid_amount), 0);
  }

  /* =========================
     ORDER DISPLAY
  ========================= */

  getOrderNumber(order: Order): string {
    return order.order_number || `OT-${order.id}`;
  }

  getOrderClientName(order: Order): string {
    return order.client_name || this.pickString(order, ['client_display_name', 'customer_name']) || 'Sin cliente';
  }

  getClientInitials(name: string): string {
    const parts = name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2);

    if (parts.length === 0) {
      return 'CL';
    }

    return parts.map((part: string) => part.charAt(0).toUpperCase()).join('');
  }

  getOrderMainLabel(order: Order): string {
    const firstItem = this.getFirstActiveItem(order);

    if (!firstItem) {
      return 'Sin ítems cargados';
    }

    if ((order.items || []).length <= 1) {
      return firstItem.name || firstItem.product_name || 'Ítem sin nombre';
    }

    return `${firstItem.name || firstItem.product_name || 'Ítem'} + ${(order.items || []).length - 1} más`;
  }

  getOrderSubtitle(order: Order): string {
    const items = order.items || [];
    const requiresProduction = this.getProductionRequiredItems(order).length;

    if (requiresProduction > 0) {
      return `${requiresProduction} ítem/s requieren producción`;
    }

    if (items.length > 0) {
      return `${items.length} ítem/s · sin producción`;
    }

    return order.quote_number ? `Desde presupuesto ${order.quote_number}` : 'Pedido manual';
  }

  getOrderTechnicalLabel(order: Order): string {
    const item = this.getFirstActiveItem(order);

    if (!item) {
      return 'Sin información técnica.';
    }

    const parts = [
      this.getItemTypeLabel(item.item_type),
      item.product_name,
      item.product_variant_name,
      item.bom_name ? `BOM ${item.bom_name}` : '',
      item.inventory_name,
      item.service_name,
    ].filter(Boolean);

    return parts.join(' · ') || 'Sin información técnica.';
  }

  getFirstActiveItem(order: Order): OrderItem | null {
    return (order.items || []).find((item: OrderItem) => item.active !== false) || (order.items || [])[0] || null;
  }

  getProductionRequiredItems(order: Order): OrderItem[] {
    return (order.items || []).filter((item: OrderItem) => item.active !== false && item.requires_production);
  }

  getOrderDeliveryLabel(order: Order): string {
    if (!order.due_date) {
      return 'Sin fecha';
    }

    if (this.isOrderOverdue(order)) {
      return 'Atrasado';
    }

    const due = this.parseDate(order.due_date);

    if (!due) {
      return 'Sin fecha';
    }

    const today = this.startOfDay(new Date());
    const target = this.startOfDay(due);
    const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);

    if (diffDays === 0) {
      return 'Entrega hoy';
    }

    if (diffDays === 1) {
      return 'Entrega mañana';
    }

    if (diffDays > 1 && diffDays <= 7) {
      return `En ${diffDays} días`;
    }

    return this.formatDate(order.due_date);
  }

  getOrderHealth(order: Order): OrderHealth {
    if (order.status === 'cancelled') {
      return 'neutral';
    }

    if (order.production_has_failures || this.isOrderOverdue(order)) {
      return 'danger';
    }

    if (this.hasDebt(order) && ['ready', 'delivered'].includes(order.status)) {
      return 'warning';
    }

    if (order.status === 'ready' || order.status === 'delivered') {
      return 'success';
    }

    if (order.status === 'in_production') {
      return 'blue';
    }

    if (order.status === 'approved') {
      return 'purple';
    }

    return 'neutral';
  }

  getOrderRowClass(order: Order): string {
    if (this.isOrderOverdue(order)) {
      return 'danger-row';
    }

    if (this.hasDebt(order) && ['ready', 'delivered'].includes(order.status)) {
      return 'warning-row';
    }

    return '';
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      draft: 'Borrador',
      pending: 'Pendiente',
      approved: 'Aprobado',
      in_production: 'En producción',
      ready: 'Listo',
      delivered: 'Entregado',
      cancelled: 'Cancelado',
    };

    return labels[status] || status || '-';
  }

  getProductionStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      none: 'Sin producción',
      draft: 'Borrador',
      pending: 'Pendiente',
      planned: 'Planificada',
      materials_reserved: 'Material reservado',
      in_progress: 'En producción',
      postprocess: 'Postproceso',
      quality_check: 'Control de calidad',
      partially_finished: 'Parcial',
      finished: 'Finalizada',
      failed: 'Fallida',
      cancelled: 'Cancelada',
    };

    return labels[status] || status || 'Sin producción';
  }

  getPriorityLabel(priority: string): string {
    const labels: Record<string, string> = {
      low: 'Baja',
      normal: 'Normal',
      high: 'Alta',
      urgent: 'Urgente',
    };

    return labels[priority] || priority || 'Normal';
  }

  getSaleTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      cash: 'Contado',
      deposit: 'Seña + saldo',
      account: 'Cuenta corriente',
      consignment: 'Consignación',
    };

    return labels[type] || type || '-';
  }

  getPaymentStatusLabel(order: Order): string {
    const labels: Record<string, string> = {
      pending: 'Pendiente',
      partial: 'Parcial',
      paid: 'Pagado',
      overdue: 'Vencido',
      cancelled: 'Cancelado',
    };

    return labels[order.payment_status] || order.payment_status || '-';
  }

  getItemTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      printed_product: 'Producto impreso',
      custom_product: 'Personalizado',
      design_service: 'Diseño',
      training: 'Capacitación',
      machine_sale: 'Venta de máquina',
      technical_service: 'Servicio técnico',
      repair: 'Reparación',
      material_sale: 'Venta de material',
      accessory_sale: 'Accesorio',
      other: 'Otro',
    };

    return labels[type] || type || '-';
  }

  getProgressValue(order: Order): number {
    const productionProgress = this.toNumber(order.production_progress);

    if (productionProgress > 0 && order.status === 'in_production') {
      return Math.min(100, Math.round(productionProgress));
    }

    return Math.min(100, Math.max(0, Math.round(this.toNumber(order.progress_percent))));
  }

  getProgressWidth(order: Order): string {
    return `${this.getProgressValue(order)}%`;
  }

  getPaymentProgress(order: Order): number {
    const total = this.toNumber(order.final_price);

    if (total <= 0) {
      return 0;
    }

    return Math.min(100, Math.round((this.toNumber(order.paid_amount) / total) * 100));
  }

  hasDebt(order: Order): boolean {
    return this.toNumber(order.pending_amount) > 0;
  }

  isOrderOverdue(order: Order): boolean {
    if (order.is_overdue !== undefined) {
      return !!order.is_overdue;
    }

    if (!order.due_date || ['delivered', 'cancelled'].includes(order.status)) {
      return false;
    }

    const date = this.parseDate(order.due_date);

    if (!date) {
      return false;
    }

    return this.startOfDay(date) < this.startOfDay(new Date());
  }

  getStatusClass(status: string): string {
    return `status-${status || 'pending'}`;
  }

  getProductionStatusClass(status: string): string {
    return `production-${status || 'none'}`;
  }

  getPriorityClass(priority: string): string {
    return `priority-${priority || 'normal'}`;
  }

  getPaymentStatusClass(order: Order): string {
    return `payment-${order.payment_status || 'pending'}`;
  }

  getHealthClass(health: OrderHealth | string): string {
    return `health-${health || 'neutral'}`;
  }

  getKpiClass(tone: OrderHealth): string {
    return `kpi-${tone}`;
  }

  /* =========================
     DETAIL HELPERS
  ========================= */

  getProductionSummaries(order: Order): OrderProductionSummary[] {
    return order.production_queues || [];
  }

  getOrderImages(order: Order | null): string[] {
    if (!order) {
      return [];
    }

    const urls: string[] = [];

    const pushIfImage = (value: unknown): void => {
      if (!value) {
        return;
      }

      const text = String(value).trim();

      if (!text) {
        return;
      }

      if (this.looksLikeImageUrl(text)) {
        urls.push(text);
      }
    };

    (order.attachments || []).forEach((attachment: OrderAttachment) => {
      pushIfImage(attachment.file_url);
      pushIfImage(attachment.file);
    });

    (order.items || []).forEach((item: any) => {
      pushIfImage(item.image);
      pushIfImage(item.image_url);
      pushIfImage(item.main_image);
      pushIfImage(item.main_image_url);
      pushIfImage(item.preview_url);
      pushIfImage(item.thumbnail_url);
    });

    return Array.from(new Set(urls));
  }

  private looksLikeImageUrl(value: string): boolean {
    const lower = value.toLowerCase();

    return (
      lower.startsWith('http://') ||
      lower.startsWith('https://') ||
      lower.startsWith('/media/') ||
      lower.startsWith('/uploads/') ||
      lower.startsWith('data:image/') ||
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.webp') ||
      lower.endsWith('.gif')
    );
  }

  getOrderTimeline(order: Order): OrderTimelineStep[] {
    const currentIndex = this.getTimelineIndex(order);
    const failedIndex = order.status === 'cancelled' ? currentIndex : null;

    const firstPayment = (order.payments || [])[0] || null;
    const firstProduction = this.getProductionSummaries(order)[0] || null;

    return [
      {
        key: 'created',
        label: 'Pedido creado',
        description: order.quote_number ? `Desde presupuesto ${order.quote_number}` : 'Pedido cargado manualmente',
        date: this.formatDateTime(order.created_at),
        status: this.getTimelineStatus(0, currentIndex, failedIndex),
      },
      {
        key: 'approved',
        label: 'Pedido aprobado',
        description: 'Confirmación comercial para avanzar.',
        date: this.formatDateTime(order.approved_at),
        status: this.getTimelineStatus(1, currentIndex, failedIndex),
      },
      {
        key: 'payment',
        label: 'Pago / seña',
        description: this.getPaymentTimelineDescription(order),
        date: this.formatDateTime(firstPayment?.created_at || firstPayment?.payment_date),
        status: this.getPaymentTimelineStatus(order, currentIndex),
      },
      {
        key: 'production',
        label: 'Producción',
        description: firstProduction ? `${firstProduction.code} · ${this.getProductionStatusLabel(firstProduction.status)}` : 'Sin producción asociada todavía',
        date: '',
        status: this.getProductionTimelineStatus(order, currentIndex),
      },
      {
        key: 'ready',
        label: 'Listo para entregar',
        description: 'Pedido terminado y disponible para entrega.',
        date: this.formatDateTime(order.ready_at),
        status: this.getTimelineStatus(4, currentIndex, failedIndex),
      },
      {
        key: 'delivered',
        label: 'Entregado',
        description: this.hasDebt(order) ? 'Entregado con saldo pendiente.' : 'Pedido entregado al cliente.',
        date: this.formatDateTime(order.delivered_at),
        status: this.getTimelineStatus(5, currentIndex, failedIndex),
      },
      {
        key: 'paid',
        label: 'Pago completo',
        description: this.hasDebt(order) ? `Falta cobrar ${this.money(order.pending_amount)}` : 'Pedido pagado completamente.',
        date: '',
        status: this.hasDebt(order) ? 'pending' : 'done',
      },
    ];
  }

  private getTimelineIndex(order: Order): number {
    if (order.status === 'cancelled') {
      return 0;
    }

    if (order.status === 'delivered') {
      return 5;
    }

    if (order.status === 'ready') {
      return 4;
    }

    if (order.status === 'in_production') {
      return 3;
    }

    if (this.getProductionSummaries(order).length > 0) {
      return 3;
    }

    if (order.payment_status === 'partial' || order.payment_status === 'paid') {
      return 2;
    }

    if (order.status === 'approved') {
      return 1;
    }

    return 0;
  }

  private getTimelineStatus(index: number, currentIndex: number, failedIndex: number | null): TimelineStatus {
    if (failedIndex !== null && index === failedIndex) {
      return 'failed';
    }

    if (index < currentIndex) {
      return 'done';
    }

    if (index === currentIndex) {
      return 'current';
    }

    return 'pending';
  }

  getTimelineClass(step: OrderTimelineStep): string {
    return `timeline-${step.status}`;
  }

  private getPaymentTimelineDescription(order: Order): string {
    if (order.payment_status === 'paid') {
      return `Pagado: ${this.money(order.paid_amount)}`;
    }

    if (order.payment_status === 'partial') {
      return `Pagado ${this.money(order.paid_amount)} · pendiente ${this.money(order.pending_amount)}`;
    }

    return `Pendiente de cobro: ${this.money(order.pending_amount)}`;
  }

  private getPaymentTimelineStatus(order: Order, currentIndex: number): TimelineStatus {
    if (order.payment_status === 'paid') {
      return 'done';
    }

    if (order.payment_status === 'partial') {
      return 'current';
    }

    if (currentIndex >= 2) {
      return 'current';
    }

    return 'pending';
  }

  private getProductionTimelineStatus(order: Order, currentIndex: number): TimelineStatus {
    if (order.production_has_failures) {
      return 'failed';
    }

    if (order.production_ready || order.production_status === 'finished') {
      return 'done';
    }

    if (this.getProductionSummaries(order).length > 0 || currentIndex >= 3) {
      return 'current';
    }

    return 'pending';
  }

  /* =========================
     BOTTOM LISTS
  ========================= */

  getUpcomingDeliveries(): UpcomingDelivery[] {
    return this.orders
      .filter((order: Order) => {
        return !!order.due_date && !['delivered', 'cancelled'].includes(order.status);
      })
      .sort((a: Order, b: Order) => String(a.due_date).localeCompare(String(b.due_date)))
      .slice(0, 5)
      .map((order: Order) => ({
        order,
        label: this.getOrderDeliveryLabel(order),
        health: this.getOrderHealth(order),
      }));
  }

  getTopClients(): ClientTotal[] {
    const map = new Map<string, ClientTotal>();

    this.orders.forEach((order: Order) => {
      const name = this.getOrderClientName(order);
      const current = map.get(name) || {
        name,
        total: 0,
        orders: 0,
      };

      current.total += this.toNumber(order.final_price);
      current.orders += 1;
      map.set(name, current);
    });

    return Array
      .from(map.values())
      .sort((a: ClientTotal, b: ClientTotal) => b.total - a.total)
      .slice(0, 5);
  }

  getOnTimeRate(): number {
    const delivered = this.orders.filter((order: Order) => order.status === 'delivered');

    if (delivered.length === 0) {
      return 0;
    }

    const onTime = delivered.filter((order: Order) => {
      if (!order.due_date || !order.delivered_at) {
        return true;
      }

      const due = this.parseDate(order.due_date);
      const deliveredAt = this.parseDate(order.delivered_at);

      if (!due || !deliveredAt) {
        return true;
      }

      return this.startOfDay(deliveredAt) <= this.startOfDay(due);
    }).length;

    return Math.round((onTime / delivered.length) * 100);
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
      'Producción',
      'Prioridad',
      'Pago',
      'Total',
      'Pagado',
      'Pendiente',
      'Entrega',
      'Atrasado',
    ];

    const rows = this.filteredOrders.map((order: Order) => [
      this.getOrderNumber(order),
      this.getOrderClientName(order),
      this.getOrderMainLabel(order),
      this.getStatusLabel(order.status),
      this.getProductionStatusLabel(order.production_status || 'none'),
      this.getPriorityLabel(order.priority),
      this.getPaymentStatusLabel(order),
      this.toNumber(order.final_price),
      this.toNumber(order.paid_amount),
      this.toNumber(order.pending_amount),
      this.formatDate(order.due_date),
      this.isOrderOverdue(order) ? 'Sí' : 'No',
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map((value) => this.formatCsvValue(value)).join(','))
      .join('\n');

    this.downloadCsv(csv);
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

  formatDate(value: string | null | undefined): string {
    if (!value) {
      return 'Sin fecha';
    }

    const date = this.parseDate(value);

    if (!date) {
      return 'Sin fecha';
    }

    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }

  formatDateTime(value: string | null | undefined): string {
    if (!value) {
      return '';
    }

    const date = this.parseDate(value);

    if (!date) {
      return '';
    }

    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  private formatDateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private parseDate(value: string | null | undefined): Date | null {
    if (!value) {
      return null;
    }

    const text = String(value);
    const date = text.includes('T') ? new Date(text) : new Date(`${text}T00:00:00`);

    if (Number.isNaN(date.getTime())) {
      return null;
    }

    return date;
  }

  private startOfDay(date: Date): Date {
    const copy = new Date(date);
    copy.setHours(0, 0, 0, 0);
    return copy;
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

  private pickString(source: unknown, keys: string[]): string {
    const object = source as any;

    for (const key of keys) {
      const value = object?.[key];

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

  trackItem(index: number, item: OrderItem): number {
    return item.id;
  }

  trackPayment(index: number, payment: OrderPayment): number {
    return payment.id;
  }

  trackAttachment(index: number, attachment: OrderAttachment): number {
    return attachment.id;
  }

  trackProduction(index: number, production: OrderProductionSummary): number {
    return production.id;
  }

  trackTimeline(index: number, step: OrderTimelineStep): string {
    return step.key;
  }

  trackClient(index: number, client: string): string {
    return client;
  }

  trackUpcomingDelivery(index: number, item: UpcomingDelivery): number {
    return item.order.id;
  }

  trackClientTotal(index: number, client: ClientTotal): string {
    return client.name;
  }

  trackImage(index: number, image: string): string {
    return image;
  }
}
