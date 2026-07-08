import {
  ChangeDetectorRef,
  Component,
  NgZone,
  OnInit,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, Observable, from } from 'rxjs';
import { concatMap, toArray } from 'rxjs/operators';

import {
  OrdersService,
  Order,
  OrderItem,
  OrderPayment,
  OrderAttachment,
  OrderProductionSummary,
  OrderExtra,
  CreateOrderExtraPayload,
  UpdateOrderExtraPayload,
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

type PeriodFilter =
  | 'month'
  | 'last_30'
  | 'last_90'
  | 'year'
  | 'all';

type OrderExtraType = 'shipping' | 'tax' | 'fee' | 'discount' | 'other';
type OrderExtraCalculationType = 'fixed' | 'percentage';

interface FinanceExtraFormLine {
  uiKey: string;
  id: number | null;
  type: OrderExtraType;
  name: string;
  calculation_type: OrderExtraCalculationType;
  percentage: string;
  amount: string;
  active: boolean;
  notes: string;
}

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

interface StatusDistributionItem {
  key: string;
  label: string;
  count: number;
  percent: number;
  className: string;
}

interface DeliveryPerformanceSummary {
  total: number;
  onTime: number;
  delayed: number;
  overdue: number;
  onTimePercent: number;
  delayedPercent: number;
  overduePercent: number;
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
  deliveryPerformanceFilter: PeriodFilter = 'last_30';
  topClientsFilter: PeriodFilter = 'month';

  paymentAmount = '';
  paymentMethod = 'Efectivo';
  paymentNotes = '';

  financeEditOrderId: number | null = null;
  financeSaving = false;
  deletedFinanceExtraIds: number[] = [];
  financeForm: { extras: FinanceExtraFormLine[] } = {
    extras: [],
  };

  attachmentUploading = false;
  attachmentDescription = '';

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
          this.orders = this.sortOrdersByRecent(this.normalizeList<Order>(response));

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

  private sortOrdersByRecent(orders: Order[]): Order[] {
    return [...orders].sort((a: Order, b: Order) => {
      const dateA = new Date(a.created_at || a.updated_at || '').getTime() || 0;
      const dateB = new Date(b.created_at || b.updated_at || '').getTime() || 0;

      if (dateA !== dateB) {
        return dateB - dateA;
      }

      return (b.id || 0) - (a.id || 0);
    });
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

  openClients(): void {
    this.router.navigate(['/clients']);
  }

  /* =========================
     SELECTION / DRAWER
  ========================= */

  selectOrder(order: Order): void {
    this.selectedOrder = order;
    this.detailPanelOpen = true;
    this.openMenuOrderId = null;
    this.resetPaymentForm(order);
    this.syncFinanceForm(order);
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
    if (this.hasDebt(order)) {
      const confirmDelivery = confirm(
        `Este pedido todavía tiene saldo pendiente de ${this.money(order.pending_amount)}. ¿Querés marcarlo como entregado igual?`,
      );

      if (!confirmDelivery) {
        return;
      }
    }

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

  syncFinanceForm(order: Order): void {
    const extras = this.getActiveOrderExtras(order);

    if (extras.length > 0) {
      this.financeForm = {
        extras: extras.map((extra: OrderExtra) => this.mapExtraToFormLine(extra)),
      };
    } else {
      this.financeForm = {
        extras: this.buildLegacyExtraFormLines(order),
      };
    }

    this.deletedFinanceExtraIds = [];
  }

  startFinanceEdit(order: Order): void {
    this.financeEditOrderId = order.id;
    this.syncFinanceForm(order);
  }

  cancelFinanceEdit(): void {
    this.financeEditOrderId = null;
    this.deletedFinanceExtraIds = [];

    if (this.selectedOrder) {
      this.syncFinanceForm(this.selectedOrder);
    }
  }

  isFinanceEditing(order: Order): boolean {
    return this.financeEditOrderId === order.id;
  }

  addShippingExtra(): void {
    this.financeForm.extras.push(this.createFinanceExtraFormLine({
      type: 'shipping',
      name: 'Envío',
      calculation_type: 'fixed',
    }));
  }

  addVatExtra(rate: number = 21): void {
    this.financeForm.extras.push(this.createFinanceExtraFormLine({
      type: 'tax',
      name: `IVA ${rate}%`,
      calculation_type: 'percentage',
      percentage: String(rate),
    }));
  }

  addTaxExtra(): void {
    this.financeForm.extras.push(this.createFinanceExtraFormLine({
      type: 'tax',
      name: 'Impuesto / percepción',
      calculation_type: 'fixed',
    }));
  }

  addFeeExtra(): void {
    this.financeForm.extras.push(this.createFinanceExtraFormLine({
      type: 'fee',
      name: 'Recargo',
      calculation_type: 'fixed',
    }));
  }

  addDiscountExtra(): void {
    this.financeForm.extras.push(this.createFinanceExtraFormLine({
      type: 'discount',
      name: 'Descuento',
      calculation_type: 'fixed',
    }));
  }

  addOtherExtra(): void {
    this.financeForm.extras.push(this.createFinanceExtraFormLine({
      type: 'other',
      name: 'Otro extra',
      calculation_type: 'fixed',
    }));
  }

  removeFinanceExtra(index: number): void {
    const extra = this.financeForm.extras[index];

    if (!extra) {
      return;
    }

    if (extra.id) {
      this.deletedFinanceExtraIds.push(extra.id);
    }

    this.financeForm.extras.splice(index, 1);
  }

  getFinanceExtraTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      shipping: 'Envío',
      tax: 'Impuesto',
      fee: 'Recargo',
      discount: 'Descuento',
      other: 'Otro',
    };

    return labels[type] || type || 'Extra';
  }

  getFinanceExtraTypeClass(type: string): string {
    return `extra-${type || 'other'}`;
  }

  getFinanceExtraPreview(order: Order, extra: FinanceExtraFormLine): string {
    const value = this.getFinanceExtraFormAmount(order, extra);

    if (extra.calculation_type === 'percentage') {
      return `${this.toNumber(extra.percentage)}% = ${this.money(value)}`;
    }

    return this.money(value);
  }

  getFinanceExtraFormAmount(order: Order, extra: FinanceExtraFormLine): number {
    if (!extra.active) {
      return 0;
    }

    const value = extra.calculation_type === 'percentage'
      ? Math.round(this.getOrderItemsSubtotal(order) * this.toNumber(extra.percentage) / 100)
      : this.toNumber(extra.amount);

    if (extra.type === 'discount') {
      return -Math.abs(value);
    }

    return value;
  }

  getFinanceFormTotalPreview(order: Order): number {
    return this.getOrderItemsSubtotal(order) + this.financeForm.extras.reduce(
      (sum: number, extra: FinanceExtraFormLine) => sum + this.getFinanceExtraFormAmount(order, extra),
      0,
    );
  }

  saveFinanceExtras(order: Order): void {
    if (this.financeSaving || this.saving) {
      return;
    }

    const validationError = this.validateFinanceExtras();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    const requests: Observable<unknown>[] = [];

    this.deletedFinanceExtraIds.forEach((id: number) => {
      requests.push(this.ordersService.deleteExtra(id));
    });

    this.financeForm.extras.forEach((extra: FinanceExtraFormLine, index: number) => {
      const payload = this.buildFinanceExtraPayload(order, extra, index);

      if (extra.id) {
        requests.push(this.ordersService.updateExtra(extra.id, payload as UpdateOrderExtraPayload));
      } else {
        requests.push(this.ordersService.createExtra(payload as CreateOrderExtraPayload));
      }
    });

    this.financeSaving = true;
    this.error = '';
    this.successMessage = '';

    if (requests.length === 0) {
      this.refreshOrderAfterExtras(order.id, 'No hubo cambios para guardar.');
      return;
    }

    from(requests).pipe(
      concatMap((request: Observable<unknown>) => request),
      toArray(),
    ).subscribe({
      next: (responses: unknown[]) => {
        this.zone.run(() => {
          const updatedOrder = this.extractOrderFromMutationResponses(responses);

          if (updatedOrder) {
            this.finishFinanceSaveWithOrder(updatedOrder, 'Extras del pedido actualizados.');
            return;
          }

          this.refreshOrderAfterExtras(order.id, 'Extras del pedido actualizados.');
        });
      },
      error: (error: unknown) => {
        this.zone.run(() => {
          console.error('Error actualizando extras:', error);
          this.error = this.extractErrorDetail(error) || 'No se pudieron guardar los extras del pedido.';
          this.financeSaving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  private refreshOrderAfterExtras(orderId: number, message: string): void {
    this.ordersService.getOrder(orderId).subscribe({
      next: (updatedOrder: Order) => {
        this.zone.run(() => {
          this.finishFinanceSaveWithOrder(updatedOrder, message);
        });
      },
      error: (error: unknown) => {
        this.zone.run(() => {
          console.error('Error refrescando pedido:', error);
          this.error = 'Los extras se guardaron, pero no se pudo refrescar el pedido.';
          this.financeSaving = false;
          this.loadOrders();
        });
      },
    });
  }

  private finishFinanceSaveWithOrder(updatedOrder: Order, message: string): void {
    this.successMessage = message;
    this.error = '';
    this.financeSaving = false;
    this.financeEditOrderId = null;
    this.deletedFinanceExtraIds = [];

    this.replaceOrderInState(updatedOrder);
    this.selectedOrder = this.orders.find((order: Order) => order.id === updatedOrder.id) || updatedOrder;
    this.syncFinanceForm(this.selectedOrder);
    this.cdr.detectChanges();
  }

  private extractOrderFromMutationResponses(responses: unknown[]): Order | null {
    for (const response of [...responses].reverse()) {
      const order = (response as any)?.order;

      if (order?.id) {
        return order as Order;
      }
    }

    return null;
  }

  private replaceOrderInState(updatedOrder: Order): void {
    const exists = this.orders.some((item: Order) => item.id === updatedOrder.id);
    const nextOrders = exists
      ? this.orders.map((item: Order) => item.id === updatedOrder.id ? updatedOrder : item)
      : [updatedOrder, ...this.orders];

    this.orders = this.sortOrdersByRecent(nextOrders);
  }

  private buildFinanceExtraPayload(
    order: Order,
    extra: FinanceExtraFormLine,
    index: number,
  ): CreateOrderExtraPayload | UpdateOrderExtraPayload {
    return {
      order: order.id,
      type: extra.type,
      name: extra.name.trim(),
      calculation_type: extra.calculation_type,
      percentage: extra.calculation_type === 'percentage' ? this.toNumber(extra.percentage) : 0,
      amount: extra.calculation_type === 'fixed' ? this.toNumber(extra.amount) : 0,
      active: extra.active,
      notes: extra.notes || '',
      idempotency_key: extra.id ? undefined : `order-${order.id}-extra-${Date.now()}-${index}`,
    };
  }

  private validateFinanceExtras(): string {
    for (const [index, extra] of this.financeForm.extras.entries()) {
      const line = index + 1;

      if (!String(extra.name || '').trim()) {
        return `El extra ${line} necesita nombre.`;
      }

      if (extra.calculation_type === 'percentage') {
        if (this.toNumber(extra.percentage) <= 0) {
          return `El porcentaje del extra ${line} debe ser mayor a cero.`;
        }
      } else if (this.toNumber(extra.amount) < 0) {
        return `El monto del extra ${line} no puede ser negativo.`;
      }
    }

    return '';
  }

  private createFinanceExtraFormLine(
    partial: Partial<FinanceExtraFormLine>,
  ): FinanceExtraFormLine {
    return {
      uiKey: `extra-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      id: null,
      type: partial.type || 'other',
      name: partial.name || 'Extra',
      calculation_type: partial.calculation_type || 'fixed',
      percentage: partial.percentage || '',
      amount: partial.amount || '',
      active: partial.active ?? true,
      notes: partial.notes || '',
    };
  }

  private buildLegacyExtraFormLines(order: Order): FinanceExtraFormLine[] {
    const lines: FinanceExtraFormLine[] = [];

    if (this.hasLegacyOrderShipping(order)) {
      lines.push(this.createFinanceExtraFormLine({
        type: 'shipping',
        name: 'Envío',
        calculation_type: 'fixed',
        amount: String(this.getLegacyOrderShippingAmount(order)),
      }));
    }

    if (this.hasLegacyOrderTax(order)) {
      lines.push(this.createFinanceExtraFormLine({
        type: 'tax',
        name: 'Impuestos',
        calculation_type: 'fixed',
        amount: String(this.getLegacyOrderTaxAmount(order)),
      }));
    }

    return lines;
  }

  private mapExtraToFormLine(extra: OrderExtra): FinanceExtraFormLine {
    return {
      uiKey: `extra-${extra.id}`,
      id: extra.id,
      type: (extra.type || 'other') as OrderExtraType,
      name: extra.name || 'Extra',
      calculation_type: (extra.calculation_type || 'fixed') as OrderExtraCalculationType,
      percentage: this.toNumber(extra.percentage) > 0 ? String(this.toNumber(extra.percentage)) : '',
      amount: this.toNumber(extra.amount) > 0 ? String(this.toNumber(extra.amount)) : '',
      active: extra.active !== false,
      notes: extra.notes || '',
    };
  }

  private extractErrorDetail(error: unknown): string {
    const response = error as any;
    const data = response?.error;

    if (!data) {
      return '';
    }

    if (typeof data === 'string') {
      return data;
    }

    if (data.detail) {
      return String(data.detail);
    }

    const messages: string[] = [];

    Object.keys(data).forEach((key: string) => {
      const value = data[key];

      if (Array.isArray(value)) {
        messages.push(`${key}: ${value.join(', ')}`);
      } else if (typeof value === 'string') {
        messages.push(`${key}: ${value}`);
      }
    });

    return messages.join(' | ');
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
      ready: 'Listo para entregar',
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

  getPaymentBadgeLabel(order: Order): string {
    if (this.hasDebt(order) && ['ready', 'delivered'].includes(order.status)) {
      return 'Falta pago';
    }

    return this.getPaymentStatusLabel(order);
  }

  getDeliverButtonLabel(order: Order): string {
    return this.hasDebt(order)
      ? 'Marcar entregado con saldo'
      : 'Marcar entregado';
  }

  shouldShowPaymentWarning(order: Order): boolean {
    return this.hasDebt(order) && ['ready', 'delivered'].includes(order.status);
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
    if (this.hasDebt(order) && ['ready', 'delivered'].includes(order.status)) {
      return 'payment-debt';
    }

    return `payment-${order.payment_status || 'pending'}`;
  }

  getHealthClass(health: OrderHealth | string): string {
    return `health-${health || 'neutral'}`;
  }

  getKpiClass(tone: OrderHealth): string {
    return `kpi-${tone}`;
  }

  /* =========================
     FINANCE / ITEM HELPERS
  ========================= */

  getOrderItemsSubtotal(order: Order): number {
    const backendSubtotal = this.getPositiveOptionalOrderAmount(order, [
      'subtotal_amount',
      'items_subtotal',
    ]);

    if (backendSubtotal !== null) {
      return backendSubtotal;
    }

    const itemsTotal = (order.items || []).reduce((sum: number, item: OrderItem) => {
      return sum + this.toNumber(item.total_price);
    }, 0);

    return itemsTotal > 0 ? itemsTotal : this.toNumber(order.final_price);
  }

  getOrderExtras(order: Order): OrderExtra[] {
    return ((order as any).extras || []) as OrderExtra[];
  }

  getActiveOrderExtras(order: Order): OrderExtra[] {
    return this.getOrderExtras(order).filter((extra: OrderExtra) => extra.active !== false);
  }

  getOrderExtraAmount(order: Order, extra: OrderExtra): number {
    const source = extra as any;

    if (source.computed_amount !== null && source.computed_amount !== undefined && source.computed_amount !== '') {
      return this.toNumber(source.computed_amount);
    }

    if (extra.calculation_type === 'percentage') {
      const value = Math.round(this.getOrderItemsSubtotal(order) * this.toNumber(extra.percentage) / 100);
      return extra.type === 'discount' ? -Math.abs(value) : value;
    }

    const value = this.toNumber(extra.amount);
    return extra.type === 'discount' ? -Math.abs(value) : value;
  }

  getOrderExtraTypeTotal(order: Order, type: OrderExtraType): number {
    const extras = this.getActiveOrderExtras(order)
      .filter((extra: OrderExtra) => extra.type === type);

    return extras.reduce((sum: number, extra: OrderExtra) => {
      return sum + this.getOrderExtraAmount(order, extra);
    }, 0);
  }

  getOrderShippingAmount(order: Order): number {
    const extraTotal = this.getOrderExtraTypeTotal(order, 'shipping');

    if (extraTotal > 0 || this.hasActiveOrderExtraType(order, 'shipping')) {
      return extraTotal;
    }

    const backendTotal = this.getPositiveOptionalOrderAmount(order, ['shipping_total']);

    if (backendTotal !== null) {
      return backendTotal;
    }

    return this.getLegacyOrderShippingAmount(order);
  }

  hasOrderShipping(order: Order): boolean {
    return this.hasActiveOrderExtraType(order, 'shipping') || this.getOrderShippingAmount(order) > 0;
  }

  getOrderTaxAmount(order: Order): number {
    const extraTotal = this.getOrderExtraTypeTotal(order, 'tax');

    if (extraTotal > 0 || this.hasActiveOrderExtraType(order, 'tax')) {
      return extraTotal;
    }

    const backendTotal = this.getPositiveOptionalOrderAmount(order, ['tax_total']);

    if (backendTotal !== null) {
      return backendTotal;
    }

    return this.getLegacyOrderTaxAmount(order);
  }

  hasOrderTax(order: Order): boolean {
    return this.hasActiveOrderExtraType(order, 'tax') || this.getOrderTaxAmount(order) > 0;
  }

  getOrderFeeAmount(order: Order): number {
    const extraTotal = this.getOrderExtraTypeTotal(order, 'fee');

    if (extraTotal > 0 || this.hasActiveOrderExtraType(order, 'fee')) {
      return extraTotal;
    }

    return this.getPositiveOptionalOrderAmount(order, ['fee_total']) || 0;
  }

  hasOrderFee(order: Order): boolean {
    return this.hasActiveOrderExtraType(order, 'fee') || this.getOrderFeeAmount(order) > 0;
  }

  getOrderDiscountAmount(order: Order): number {
    const extraTotal = this.getOrderExtraTypeTotal(order, 'discount');

    if (extraTotal !== 0 || this.hasActiveOrderExtraType(order, 'discount')) {
      return extraTotal;
    }

    return this.getPositiveOptionalOrderAmount(order, ['discount_total']) || 0;
  }

  hasOrderDiscount(order: Order): boolean {
    return this.hasActiveOrderExtraType(order, 'discount') || this.getOrderDiscountAmount(order) !== 0;
  }

  getActiveOrderExtraLabels(order: Order): string[] {
    return this.getActiveOrderExtras(order).map((extra: OrderExtra) => {
      const amount = this.getOrderExtraAmount(order, extra);
      const calculation = extra.calculation_type === 'percentage'
        ? `${this.number(extra.percentage)}%`
        : this.money(this.toNumber(extra.amount));

      return `${extra.name} · ${calculation} · ${this.money(amount)}`;
    });
  }

  private hasActiveOrderExtraType(order: Order, type: OrderExtraType): boolean {
    return this.getActiveOrderExtras(order).some((extra: OrderExtra) => extra.type === type);
  }

  private getLegacyOrderShippingAmount(order: Order): number {
    return this.getOptionalOrderAmount(order, [
      'shipping_amount',
      'shipping_price',
      'shipping_cost',
      'delivery_amount',
      'delivery_cost',
      'envio',
      'shipping',
    ]);
  }

  private hasLegacyOrderShipping(order: Order): boolean {
    return this.getLegacyOrderShippingAmount(order) > 0;
  }

  private getLegacyOrderTaxAmount(order: Order): number {
    return this.getOptionalOrderAmount(order, [
      'tax_amount',
      'taxes_amount',
      'iva_amount',
      'vat_amount',
      'impuestos',
      'tax',
    ]);
  }

  private hasLegacyOrderTax(order: Order): boolean {
    return this.getLegacyOrderTaxAmount(order) > 0;
  }

  private getOptionalOrderAmount(order: Order, keys: string[]): number {
    const source = order as any;

    for (const key of keys) {
      if (source[key] === null || source[key] === undefined || source[key] === '') {
        continue;
      }

      return this.toNumber(source[key]);
    }

    return 0;
  }

  private getPositiveOptionalOrderAmount(order: Order, keys: string[]): number | null {
    const source = order as any;

    for (const key of keys) {
      if (source[key] === null || source[key] === undefined || source[key] === '') {
        continue;
      }

      const value = this.toNumber(source[key]);

      if (value > 0) {
        return value;
      }
    }

    return null;
  }

  getOrderFinanceSubtotalLabel(order: Order): string {
    return this.money(this.getOrderItemsSubtotal(order));
  }

  getOrderShippingLabel(order: Order): string {
    return this.hasOrderShipping(order)
      ? this.money(this.getOrderShippingAmount(order))
      : 'No cargado';
  }

  getOrderTaxLabel(order: Order): string {
    return this.hasOrderTax(order)
      ? this.money(this.getOrderTaxAmount(order))
      : 'No cargado';
  }

  getOrderFeeLabel(order: Order): string {
    return this.hasOrderFee(order)
      ? this.money(this.getOrderFeeAmount(order))
      : 'No cargado';
  }

  getOrderDiscountLabel(order: Order): string {
    return this.hasOrderDiscount(order)
      ? this.money(this.getOrderDiscountAmount(order))
      : 'No cargado';
  }

  getItemImage(item: OrderItem): string {
    const source = item as any;

    return this.pickString(source, [
      'image',
      'image_url',
      'main_image',
      'main_image_url',
      'thumbnail',
      'thumbnail_url',
      'preview_url',
      'file_url',
    ]);
  }

  getItemMaterialLabel(item: OrderItem): string {
    return [
      item.product_variant_name,
      item.inventory_name,
      item.bom_name ? `BOM ${item.bom_name}` : '',
      item.service_name,
      item.estimated_weight_g ? `${this.number(item.estimated_weight_g)} g estimados` : '',
    ].filter(Boolean).join(' · ') || 'Sin material definido';
  }

  getItemUnitPrice(item: OrderItem): number {
    return this.toNumber(item.unit_price);
  }

  getAttachmentTitle(attachment: OrderAttachment): string {
    return attachment.description || this.getFileName(attachment.file_url || attachment.file) || 'Archivo adjunto';
  }

  private getFileName(value: string | null | undefined): string {
    if (!value) {
      return '';
    }

    const clean = String(value).split('?')[0];
    const parts = clean.split('/').filter(Boolean);

    return parts[parts.length - 1] || '';
  }

  /* =========================
     ATTACHMENTS / REFERENCES
  ========================= */

  onOrderReferenceFilesSelected(event: Event, order: Order): void {
    const input = event.target as HTMLInputElement;

    if (!input.files?.length) {
      return;
    }

    this.uploadOrderReferenceFiles(order, input.files);
    input.value = '';
  }

  onOrderReferenceFileDrop(event: DragEvent, order: Order): void {
    event.preventDefault();

    if (!event.dataTransfer?.files?.length) {
      return;
    }

    this.uploadOrderReferenceFiles(order, event.dataTransfer.files);
  }

  onOrderReferenceDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  uploadOrderReferenceFiles(order: Order, files: FileList): void {
    if (this.attachmentUploading || !order?.id) {
      return;
    }

    const validFiles = Array.from(files).filter((file: File) => this.isAllowedReferenceFile(file));

    if (validFiles.length === 0) {
      this.error = 'Solo se permiten imágenes, PDF o archivos de referencia comunes.';
      this.cdr.detectChanges();
      return;
    }

    this.attachmentUploading = true;
    this.error = '';
    this.successMessage = '';

    const description = this.attachmentDescription.trim() || 'Referencia visual del pedido';
    const requests = validFiles.map((file: File) => {
      return this.ordersService.uploadAttachment({
        order: order.id,
        file,
        description,
      });
    });

    forkJoin(requests).subscribe({
      next: () => {
        this.zone.run(() => {
          this.attachmentDescription = '';
          this.refreshOrderAfterAttachment(order.id, `${validFiles.length} archivo/s agregado/s al pedido.`);
        });
      },
      error: (error: unknown) => {
        this.zone.run(() => {
          console.error('Error subiendo referencias:', error);
          this.error = this.extractErrorDetail(error) || 'No se pudieron cargar las referencias del pedido.';
          this.attachmentUploading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  deleteOrderAttachment(order: Order, attachment: OrderAttachment, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();

    if (this.attachmentUploading || !attachment?.id) {
      return;
    }

    const confirmed = typeof window === 'undefined'
      ? true
      : window.confirm('¿Quitar este archivo del pedido?');

    if (!confirmed) {
      return;
    }

    this.attachmentUploading = true;
    this.error = '';
    this.successMessage = '';

    this.ordersService.deleteAttachment(attachment.id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.refreshOrderAfterAttachment(order.id, 'Archivo quitado del pedido.');
        });
      },
      error: (error: unknown) => {
        this.zone.run(() => {
          console.error('Error eliminando adjunto:', error);
          this.error = this.extractErrorDetail(error) || 'No se pudo quitar el archivo del pedido.';
          this.attachmentUploading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  private refreshOrderAfterAttachment(orderId: number, message: string): void {
    this.ordersService.getOrder(orderId).subscribe({
      next: (updatedOrder: Order) => {
        this.zone.run(() => {
          this.successMessage = message;
          this.attachmentUploading = false;
          this.replaceOrderInState(updatedOrder);
          this.selectedOrder = this.orders.find((order: Order) => order.id === updatedOrder.id) || updatedOrder;
          this.cdr.detectChanges();
        });
      },
      error: (error: unknown) => {
        this.zone.run(() => {
          console.error('Error refrescando pedido:', error);
          this.error = 'El archivo se guardó, pero no se pudo refrescar el pedido.';
          this.attachmentUploading = false;
          this.loadOrders();
        });
      },
    });
  }

  private isAllowedReferenceFile(file: File): boolean {
    const name = file.name.toLowerCase();

    return (
      file.type.startsWith('image/') ||
      file.type === 'application/pdf' ||
      name.endsWith('.stl') ||
      name.endsWith('.3mf') ||
      name.endsWith('.obj') ||
      name.endsWith('.step') ||
      name.endsWith('.zip') ||
      name.endsWith('.rar')
    );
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
      return 6;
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
    const scopedOrders = this.getOrdersForPeriod(this.topClientsFilter);

    scopedOrders.forEach((order: Order) => {
      if (order.status === 'cancelled') {
        return;
      }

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
    return this.getDeliveryPerformanceSummary().onTimePercent;
  }

  getStatusDistributionItems(): StatusDistributionItem[] {
    const total = this.orders.length || 1;

    const rows = [
      { key: 'pending', label: 'Pendientes', count: this.getPendingCount(), className: 'yellow' },
      { key: 'approved', label: 'Aprobados', count: this.getApprovedCount(), className: 'purple-dot' },
      { key: 'in_production', label: 'En producción', count: this.getInProductionCount(), className: 'blue' },
      { key: 'ready', label: 'Listos', count: this.getReadyCount(), className: 'green-dot' },
      { key: 'delivered', label: 'Entregados', count: this.getDeliveredCount(), className: 'teal-dot' },
      { key: 'overdue', label: 'Atrasados', count: this.getOverdueCount(), className: 'red-dot' },
      { key: 'cancelled', label: 'Cancelados', count: this.getCancelledCount(), className: 'gray-dot' },
    ];

    return rows.map((row) => ({
      ...row,
      percent: Math.round((row.count / total) * 100),
    }));
  }

  getDeliveryPerformanceSummary(): DeliveryPerformanceSummary {
    const delivered = this.getOrdersForPeriod(this.deliveryPerformanceFilter)
      .filter((order: Order) => order.status === 'delivered');

    const summary: DeliveryPerformanceSummary = {
      total: delivered.length,
      onTime: 0,
      delayed: 0,
      overdue: 0,
      onTimePercent: 0,
      delayedPercent: 0,
      overduePercent: 0,
    };

    delivered.forEach((order: Order) => {
      const delayDays = this.getDeliveryDelayDays(order);

      if (delayDays <= 0) {
        summary.onTime += 1;
      } else if (delayDays <= 2) {
        summary.delayed += 1;
      } else {
        summary.overdue += 1;
      }
    });

    if (summary.total > 0) {
      summary.onTimePercent = Math.round((summary.onTime / summary.total) * 100);
      summary.delayedPercent = Math.round((summary.delayed / summary.total) * 100);
      summary.overduePercent = Math.round((summary.overdue / summary.total) * 100);
    }

    return summary;
  }

  getPeriodLabel(period: PeriodFilter): string {
    const labels: Record<PeriodFilter, string> = {
      month: 'este mes',
      last_30: 'últimos 30 días',
      last_90: 'últimos 90 días',
      year: 'este año',
      all: 'total histórico',
    };

    return labels[period];
  }

  private getOrdersForPeriod(period: PeriodFilter): Order[] {
    if (period === 'all') {
      return this.orders;
    }

    const now = new Date();
    const start = this.startOfDay(new Date());

    if (period === 'month') {
      start.setDate(1);
    } else if (period === 'last_30') {
      start.setDate(start.getDate() - 30);
    } else if (period === 'last_90') {
      start.setDate(start.getDate() - 90);
    } else if (period === 'year') {
      start.setMonth(0, 1);
    }

    return this.orders.filter((order: Order) => {
      const baseDate = this.parseDate(order.delivered_at || order.created_at || order.updated_at);

      if (!baseDate) {
        return false;
      }

      return baseDate >= start && baseDate <= now;
    });
  }

  private getDeliveryDelayDays(order: Order): number {
    const due = this.parseDate(order.due_date);
    const deliveredAt = this.parseDate(order.delivered_at);

    if (!due || !deliveredAt) {
      return 0;
    }

    const dueDay = this.startOfDay(due);
    const deliveredDay = this.startOfDay(deliveredAt);

    return Math.round((deliveredDay.getTime() - dueDay.getTime()) / 86400000);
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

  trackStatusDistribution(index: number, item: StatusDistributionItem): string {
    return item.key;
  }

  trackImage(index: number, image: string): string {
    return image;
  }
}
