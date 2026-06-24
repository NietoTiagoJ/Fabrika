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
import { forkJoin } from 'rxjs';

import {
  CalendarEvent,
  CalendarEventArea,
  CalendarEventCreatePayload,
  CalendarEventStatus,
  CalendarEventType,
  CalendarOccurrenceSource,
  CalendarRecurrenceType,
  CalendarService,
  CollectionCalendarSource,
  CostCalendarSource,
  OrderCalendarSource,
} from '../../core/services/calendar.service';

interface CalendarDay {
  date: Date;
  dateKey: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  events: CalendarEvent[];
}

interface CalendarManualEventForm {
  title: string;
  type: CalendarEventType;
  area: CalendarEventArea;
  date: string;
  time: string;
  amount: number | string | null;
  description: string;
  recurrence_type: CalendarRecurrenceType;
  recurrence_interval: number;
  recurrence_until: string | null;
}

type CalendarViewMode = 'month' | 'day' | 'agenda';

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
  ],
  templateUrl: './calendar.html',
  styleUrl: './calendar.scss',
})
export class Calendar implements OnInit {
  selectedMonth = '';
  selectedDate = '';

  viewMode: CalendarViewMode = 'month';

  loading = false;
  error = '';

  events: CalendarEvent[] = [];
  calendarDays: CalendarDay[] = [];

  showEventForm = false;
  savingEvent = false;
  eventFormError = '';

  manualEventForm: CalendarManualEventForm = this.getEmptyManualEventForm();

  readonly weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  typeFilters: Record<CalendarEventType, boolean> = {
    order_delivery: true,
    production: true,
    payment: true,
    collection: true,
    maintenance: true,
    business_event: true,
    internal_task: true,
    other: true,
  };

  areaFilters: Record<CalendarEventArea, boolean> = {
    commercial: true,
    finance: true,
    production: true,
    logistics: true,
    maintenance: true,
    admin: true,
    general: true,
  };

  constructor(
    private calendarService: CalendarService,
    private zone: NgZone,
    private cdr: ChangeDetectorRef,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.selectedMonth = this.getCurrentMonthValue();
    this.selectedDate = this.getTodayValue();
    this.manualEventForm = this.getEmptyManualEventForm();
    this.loadCalendar();
  }

  /* =========================
     LOAD
  ========================= */

  loadCalendar(): void {
    this.loading = true;
    this.error = '';

    const range = this.getVisibleRange();

    forkJoin({
      orders: this.calendarService.getOrders(),
      costs: this.calendarService.getCosts(),
      collections: this.calendarService.getCollections(),
      occurrences: this.calendarService.getOccurrences({
        start_date: range.startDate,
        end_date: range.endDate,
      }),
    }).subscribe({
      next: (response: {
        orders: OrderCalendarSource[];
        costs: CostCalendarSource[];
        collections: CollectionCalendarSource[];
        occurrences: CalendarOccurrenceSource[];
      }) => {
        this.zone.run(() => {
          const orderEvents = this.mapOrdersToEvents(response.orders);
          const costEvents = this.mapCostsToEvents(response.costs);
          const collectionEvents = this.mapCollectionsToEvents(response.collections);
          const backendEvents = this.mapOccurrencesToEvents(response.occurrences);

          this.events = [
            ...orderEvents,
            ...costEvents,
            ...collectionEvents,
            ...backendEvents,
          ];

          this.buildCalendarDays();
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudo cargar el calendario operativo.';
          this.events = [];
          this.buildCalendarDays();
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  changeMonth(): void {
    const [yearText, monthText] = this.selectedMonth.split('-');
    this.selectedDate = `${yearText}-${monthText}-01`;
    this.loadCalendar();
  }

  goToToday(): void {
    this.selectedMonth = this.getCurrentMonthValue();
    this.selectedDate = this.getTodayValue();
    this.loadCalendar();
  }

  previousMonth(): void {
    const [yearText, monthText] = this.selectedMonth.split('-');
    const date = new Date(Number(yearText), Number(monthText) - 2, 1);

    this.selectedMonth = this.formatMonthValue(date);
    this.selectedDate = this.formatDateKey(date);
    this.loadCalendar();
  }

  nextMonth(): void {
    const [yearText, monthText] = this.selectedMonth.split('-');
    const date = new Date(Number(yearText), Number(monthText), 1);

    this.selectedMonth = this.formatMonthValue(date);
    this.selectedDate = this.formatDateKey(date);
    this.loadCalendar();
  }

  selectDate(dateKey: string): void {
    this.selectedDate = dateKey;
    this.buildCalendarDays();
  }

  setViewMode(mode: CalendarViewMode): void {
    this.viewMode = mode;
  }

  /* =========================
     FILTERS
  ========================= */

  toggleTypeFilter(type: CalendarEventType): void {
    this.typeFilters[type] = !this.typeFilters[type];
    this.buildCalendarDays();
  }

  togglePaymentCollectionFilter(): void {
    const nextValue = !(this.typeFilters.payment && this.typeFilters.collection);
    this.typeFilters.payment = nextValue;
    this.typeFilters.collection = nextValue;
    this.buildCalendarDays();
  }

  toggleBusinessFilter(): void {
    const nextValue = !(this.typeFilters.business_event && this.typeFilters.other);
    this.typeFilters.business_event = nextValue;
    this.typeFilters.other = nextValue;
    this.buildCalendarDays();
  }

  toggleReminderFilter(): void {
    const nextValue = !(this.typeFilters.internal_task && this.typeFilters.maintenance);
    this.typeFilters.internal_task = nextValue;
    this.typeFilters.maintenance = nextValue;
    this.buildCalendarDays();
  }

  toggleAreaFilter(area: CalendarEventArea): void {
    this.areaFilters[area] = !this.areaFilters[area];
    this.buildCalendarDays();
  }

  enableAllFilters(): void {
    Object.keys(this.typeFilters).forEach((key: string) => {
      this.typeFilters[key as CalendarEventType] = true;
    });

    Object.keys(this.areaFilters).forEach((key: string) => {
      this.areaFilters[key as CalendarEventArea] = true;
    });

    this.buildCalendarDays();
  }

  /* =========================
     MANUAL EVENTS BACKEND
  ========================= */

  openEventForm(type: CalendarEventType = 'internal_task'): void {
    this.manualEventForm = this.getEmptyManualEventForm(type);
    this.showEventForm = true;
    this.eventFormError = '';
  }

  closeEventForm(): void {
    this.showEventForm = false;
    this.savingEvent = false;
    this.eventFormError = '';
    this.manualEventForm = this.getEmptyManualEventForm();
  }

  saveManualEvent(): void {
    this.eventFormError = '';

    const title = String(this.manualEventForm.title ?? '').trim();

    if (!title) {
      this.eventFormError = 'Agregá un título.';
      return;
    }

    if (!this.manualEventForm.date) {
      this.eventFormError = 'Seleccioná una fecha.';
      return;
    }

    if (this.manualEventForm.recurrence_interval <= 0) {
      this.eventFormError = 'El intervalo de repetición debe ser mayor a cero.';
      return;
    }

    this.savingEvent = true;

    const payload: CalendarEventCreatePayload = {
      title,
      subtitle: 'Evento manual',
      description: String(this.manualEventForm.description ?? '').trim(),

      event_type: this.manualEventForm.type,
      status: 'scheduled',
      area: this.manualEventForm.area,

      source: 'manual',
      source_id: null,
      target_path: '',

      start_date: this.manualEventForm.date,
      end_date: null,

      start_time: this.manualEventForm.time || null,
      end_time: null,

      amount: Number(this.manualEventForm.amount ?? 0) || 0,
      priority: 'normal',

      recurrence_type: this.manualEventForm.recurrence_type,
      recurrence_interval: Number(this.manualEventForm.recurrence_interval || 1),
      recurrence_until: this.manualEventForm.recurrence_until || null,

      active: true,
    };

    this.calendarService.createEvent(payload).subscribe({
      next: () => {
        this.zone.run(() => {
          this.showEventForm = false;
          this.savingEvent = false;
          this.eventFormError = '';
          this.manualEventForm = this.getEmptyManualEventForm();

          this.loadCalendar();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.eventFormError = this.getApiErrorMessage(
            error,
            'No se pudo guardar el evento.',
          );
          this.savingEvent = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  deleteManualEvent(event: CalendarEvent): void {
    if (event.source !== 'manual' || !event.event_id) {
      return;
    }

    const confirmed = window.confirm(`¿Eliminar el evento "${event.title}"?`);

    if (!confirmed) {
      return;
    }

    this.calendarService.cancelEvent(event.event_id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadCalendar();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudo eliminar el evento.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  completeManualEvent(event: CalendarEvent): void {
    if (!event.event_id) {
      return;
    }

    this.calendarService.completeEvent(event.event_id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadCalendar();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudo completar el evento.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  /* =========================
     NAVIGATION
  ========================= */

  openEventTarget(event: CalendarEvent): void {
    if (event.target_path) {
      this.router.navigateByUrl(event.target_path);
      return;
    }

    if (event.source === 'order') {
      this.router.navigate(['/orders']);
      return;
    }

    if (event.source === 'cost' || event.source === 'collection') {
      this.router.navigate(['/finance']);
      return;
    }

    if (event.source === 'production') {
      this.router.navigate(['/production']);
      return;
    }
  }

  /* =========================
     GETTERS
  ========================= */

  get filteredEvents(): CalendarEvent[] {
    return this.events.filter((event: CalendarEvent) =>
      this.typeFilters[event.type] &&
      this.areaFilters[event.area || 'general'],
    );
  }

  get selectedDayEvents(): CalendarEvent[] {
    return this.filteredEvents
      .filter((event: CalendarEvent) => event.date === this.selectedDate)
      .sort((a: CalendarEvent, b: CalendarEvent) => {
        const timeA = a.time || '99:99';
        const timeB = b.time || '99:99';
        return timeA.localeCompare(timeB);
      });
  }

  get agendaEvents(): CalendarEvent[] {
    const today = this.selectedDate || this.getTodayValue();

    return this.filteredEvents
      .filter((event: CalendarEvent) => event.date >= today)
      .sort((a: CalendarEvent, b: CalendarEvent) => {
        const dateCompare = a.date.localeCompare(b.date);

        if (dateCompare !== 0) {
          return dateCompare;
        }

        return (a.time || '99:99').localeCompare(b.time || '99:99');
      });
  }

  get upcomingEvents(): CalendarEvent[] {
    return this.agendaEvents.slice(0, 6);
  }

  get monthEventsCount(): number {
    const [yearText, monthText] = this.selectedMonth.split('-');

    return this.filteredEvents.filter((event: CalendarEvent) =>
      event.date.startsWith(`${yearText}-${monthText}`),
    ).length;
  }

  get overdueEventsCount(): number {
    return this.filteredEvents.filter(
      (event: CalendarEvent) => event.status === 'overdue',
    ).length;
  }

  get paymentAndCollectionCount(): number {
    return this.filteredEvents.filter(
      (event: CalendarEvent) =>
        event.type === 'payment' || event.type === 'collection',
    ).length;
  }

  get businessEventsCount(): number {
    return this.filteredEvents.filter(
      (event: CalendarEvent) =>
        event.type === 'business_event' || event.type === 'other',
    ).length;
  }

  get deliveryCount(): number {
    return this.filteredEvents.filter(
      (event: CalendarEvent) => event.type === 'order_delivery',
    ).length;
  }

  get productionCount(): number {
    return this.filteredEvents.filter(
      (event: CalendarEvent) => event.type === 'production',
    ).length;
  }

  get remindersCount(): number {
    return this.filteredEvents.filter(
      (event: CalendarEvent) =>
        event.type === 'internal_task' || event.type === 'maintenance',
    ).length;
  }

  get selectedDateLabel(): string {
    return this.formatDateHuman(this.selectedDate);
  }

  get selectedMonthLabel(): string {
    const [yearText, monthText] = this.selectedMonth.split('-');
    const date = new Date(Number(yearText), Number(monthText) - 1, 1);

    return new Intl.DateTimeFormat('es-AR', {
      month: 'long',
      year: 'numeric',
    }).format(date);
  }

  getEventsForDay(day: CalendarDay): CalendarEvent[] {
    return day.events.slice(0, 2);
  }

  getRemainingEventsCount(day: CalendarDay): number {
    return Math.max(0, day.events.length - 2);
  }

  /* =========================
     LABELS / FORMATTERS
  ========================= */

  getEventTypeLabel(type: CalendarEventType): string {
    const labels: Record<CalendarEventType, string> = {
      order_delivery: 'Entregas',
      production: 'Producción',
      payment: 'Pagos',
      collection: 'Cobros',
      maintenance: 'Mantenimiento',
      business_event: 'Eventos',
      internal_task: 'Tareas',
      other: 'Otros',
    };

    return labels[type];
  }

  getEventTypeSingularLabel(type: CalendarEventType): string {
    const labels: Record<CalendarEventType, string> = {
      order_delivery: 'Entrega',
      production: 'Producción',
      payment: 'Pago',
      collection: 'Cobro',
      maintenance: 'Mantenimiento',
      business_event: 'Evento',
      internal_task: 'Tarea',
      other: 'Otro',
    };

    return labels[type];
  }

  getEventAreaLabel(area: CalendarEventArea | undefined): string {
    const labels: Record<CalendarEventArea, string> = {
      commercial: 'Comercial',
      finance: 'Finanzas',
      production: 'Producción',
      logistics: 'Logística',
      maintenance: 'Mantenimiento',
      admin: 'Administración',
      general: 'General',
    };

    return labels[area || 'general'];
  }

  getEventTypeClass(type: CalendarEventType): string {
    return `event-${type}`;
  }

  getEventStatusClass(status: CalendarEventStatus): string {
    return `status-${status}`;
  }

  getEventStatusLabel(status: CalendarEventStatus): string {
    const labels: Record<CalendarEventStatus, string> = {
      scheduled: 'Programado',
      pending: 'Pendiente',
      completed: 'Completado',
      overdue: 'Vencido',
      cancelled: 'Cancelado',
    };

    return labels[status];
  }

  getCompactEventTitle(event: CalendarEvent): string {
    return event.title
      .replace(' · Entrega', '')
      .replace(' · Cobro pendiente', '')
      .trim();
  }

  getEventTimeLabel(event: CalendarEvent): string {
    if (event.time) {
      return event.time.slice(0, 5);
    }

    if (event.type === 'payment' || event.type === 'collection') {
      return 'Pendiente';
    }

    return 'Todo el día';
  }

  getMonthShort(value: string): string {
    const date = new Date(`${value}T00:00:00`);

    return new Intl.DateTimeFormat('es-AR', {
      month: 'short',
    }).format(date).replace('.', '').toUpperCase();
  }

  getDayNumberFromDate(value: string): string {
    const date = new Date(`${value}T00:00:00`);
    return String(date.getDate()).padStart(2, '0');
  }

  formatMoney(value: number | string | null | undefined): string {
    const numberValue = Number(value ?? 0);

    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(numberValue);
  }

  formatDateHuman(value: string | null | undefined): string {
    if (!value) {
      return '-';
    }

    const date = new Date(`${value}T00:00:00`);

    return new Intl.DateTimeFormat('es-AR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(date);
  }

  /* =========================
     TRACK BY
  ========================= */

  trackDay(index: number, day: CalendarDay): string {
    return day.dateKey;
  }

  trackEvent(index: number, event: CalendarEvent): string {
    return event.id;
  }

  /* =========================
     BUILD DAYS
  ========================= */

  private buildCalendarDays(): void {
    const [yearText, monthText] = this.selectedMonth.split('-');
    const year = Number(yearText);
    const month = Number(monthText) - 1;

    const firstDay = new Date(year, month, 1);
    const mondayOffset = (firstDay.getDay() + 6) % 7;

    const gridStart = new Date(firstDay);
    gridStart.setDate(firstDay.getDate() - mondayOffset);

    const days: CalendarDay[] = [];

    for (let index = 0; index < 42; index += 1) {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + index);

      const dateKey = this.formatDateKey(date);

      const events = this.filteredEvents
        .filter((event: CalendarEvent) => event.date === dateKey)
        .sort((a: CalendarEvent, b: CalendarEvent) => {
          const priorityA = this.getEventPriorityValue(a);
          const priorityB = this.getEventPriorityValue(b);

          if (priorityA !== priorityB) {
            return priorityB - priorityA;
          }

          return (a.time || '99:99').localeCompare(b.time || '99:99');
        });

      days.push({
        date,
        dateKey,
        dayNumber: date.getDate(),
        isCurrentMonth: date.getMonth() === month,
        isToday: dateKey === this.getTodayValue(),
        isSelected: dateKey === this.selectedDate,
        events,
      });
    }

    this.calendarDays = days;
  }

  /* =========================
     MAPPERS
  ========================= */

  private mapOccurrencesToEvents(
    occurrences: CalendarOccurrenceSource[],
  ): CalendarEvent[] {
    return occurrences.map((item: CalendarOccurrenceSource) => ({
      id: `backend-${item.id}`,
      event_id: item.event_id,

      source: item.source,
      source_id: item.source_id,
      target_path: item.target_path,

      type: item.event_type,
      status: item.status,
      area: item.area,

      title: item.title,
      subtitle: item.subtitle,
      description: item.description,

      date: item.date,
      time: item.start_time,
      end_time: item.end_time,

      amount: Number(item.amount ?? 0),
      priority: item.priority,
      is_recurring: item.is_recurring,
    }));
  }

  private mapOrdersToEvents(orders: OrderCalendarSource[]): CalendarEvent[] {
    return orders
      .filter((order: OrderCalendarSource) => !!order.due_date)
      .map((order: OrderCalendarSource) => ({
        id: `order-${order.id}`,
        source: 'order',
        source_id: order.id,
        target_path: '/orders',

        type: 'order_delivery',
        status: this.getOrderStatus(order),
        area: 'logistics',

        title: `${order.order_number || 'Pedido'} · Entrega`,
        subtitle: order.client_display || order.client_name || 'Cliente sin nombre',
        description: `Estado: ${order.status || 'sin estado'}`,

        date: String(order.due_date),
        amount: Number(order.pending_amount ?? order.final_price ?? 0),
        priority: order.priority || 'normal',
      }));
  }

  private mapCostsToEvents(costs: CostCalendarSource[]): CalendarEvent[] {
    return costs
      .filter((cost: CostCalendarSource) => !!cost.due_date)
      .map((cost: CostCalendarSource) => ({
        id: `cost-${cost.id}`,
        source: 'cost',
        source_id: cost.id,
        target_path: '/finance',

        type: 'payment',
        status: this.getCostStatus(cost),
        area: 'finance',

        title: cost.name,
        subtitle: cost.supplier || cost.category_name || 'Costo pendiente',
        description: cost.description || 'Pago registrado en costos',

        date: String(cost.due_date),
        amount: Number(cost.remaining_amount ?? cost.amount ?? 0),
        priority: this.getCostStatus(cost) === 'overdue' ? 'urgent' : 'normal',
      }));
  }

  private mapCollectionsToEvents(
    collections: CollectionCalendarSource[],
  ): CalendarEvent[] {
    return collections
      .filter((collection: CollectionCalendarSource) => !!collection.due_date)
      .map((collection: CollectionCalendarSource) => ({
        id: `collection-${collection.order_id}`,
        source: 'collection',
        source_id: collection.order_id,
        target_path: '/finance',

        type: 'collection',
        status: collection.days_overdue > 0 ? 'overdue' : 'pending',
        area: 'finance',

        title: `${collection.order_number} · Cobro pendiente`,
        subtitle: collection.client_name,
        description: 'Saldo pendiente del pedido',

        date: String(collection.due_date),
        amount: Number(collection.pending_amount ?? 0),
        priority: collection.days_overdue > 0 ? 'high' : 'normal',
      }));
  }

  private getOrderStatus(order: OrderCalendarSource): CalendarEventStatus {
    if (order.status === 'delivered') {
      return 'completed';
    }

    if (order.status === 'cancelled') {
      return 'cancelled';
    }

    if (order.due_date && this.isPastDate(order.due_date)) {
      return 'overdue';
    }

    return 'pending';
  }

  private getCostStatus(cost: CostCalendarSource): CalendarEventStatus {
    if (cost.payment_status === 'paid') {
      return 'completed';
    }

    if (cost.payment_status === 'cancelled') {
      return 'cancelled';
    }

    if (cost.due_date && this.isPastDate(cost.due_date)) {
      return 'overdue';
    }

    return 'pending';
  }

  private getEventPriorityValue(event: CalendarEvent): number {
    if (event.status === 'overdue') {
      return 5;
    }

    if (event.priority === 'urgent') {
      return 4;
    }

    if (event.priority === 'high') {
      return 3;
    }

    if (event.type === 'order_delivery') {
      return 2;
    }

    return 1;
  }

  private isPastDate(value: string): boolean {
    return value < this.getTodayValue();
  }

  /* =========================
     FORM DEFAULTS
  ========================= */

  private getEmptyManualEventForm(
    type: CalendarEventType = 'internal_task',
  ): CalendarManualEventForm {
    return {
      title: '',
      type,
      area: this.getDefaultAreaForType(type),
      date: this.selectedDate || this.getTodayValue(),
      time: '',
      amount: null,
      description: '',
      recurrence_type: 'none',
      recurrence_interval: 1,
      recurrence_until: null,
    };
  }

  private getDefaultAreaForType(type: CalendarEventType): CalendarEventArea {
    if (type === 'payment' || type === 'collection') {
      return 'finance';
    }

    if (type === 'production') {
      return 'production';
    }

    if (type === 'maintenance') {
      return 'maintenance';
    }

    if (type === 'order_delivery') {
      return 'logistics';
    }

    if (type === 'business_event') {
      return 'commercial';
    }

    return 'general';
  }

  /* =========================
     DATE HELPERS
  ========================= */

  private getCurrentMonthValue(): string {
    const date = new Date();
    return this.formatMonthValue(date);
  }

  private getTodayValue(): string {
    return this.formatDateKey(new Date());
  }

  private formatMonthValue(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');

    return `${year}-${month}`;
  }

  private formatDateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private getVisibleRange(): {
    startDate: string;
    endDate: string;
  } {
    const [yearText, monthText] = this.selectedMonth.split('-');
    const year = Number(yearText);
    const month = Number(monthText) - 1;

    const firstDay = new Date(year, month, 1);
    const mondayOffset = (firstDay.getDay() + 6) % 7;

    const gridStart = new Date(firstDay);
    gridStart.setDate(firstDay.getDate() - mondayOffset);

    const gridEnd = new Date(gridStart);
    gridEnd.setDate(gridStart.getDate() + 41);

    return {
      startDate: this.formatDateKey(gridStart),
      endDate: this.formatDateKey(gridEnd),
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