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
import { catchError, forkJoin, of } from 'rxjs';

import {
  CalendarBackendEvent,
  CalendarEvent,
  CalendarEventArea,
  CalendarEventCreatePayload,
  CalendarEventStatus,
  CalendarEventType,
  CalendarOccurrenceSource,
  CalendarPriority,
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
  subtitle: string;
  type: CalendarEventType;
  area: CalendarEventArea;
  status: CalendarEventStatus;
  priority: CalendarPriority;
  date: string;
  end_date: string | null;
  time: string;
  end_time: string;
  amount: number | string | null;
  description: string;
  recurrence_type: CalendarRecurrenceType;
  recurrence_interval: number;
  recurrence_until: string | null;
  active: boolean;
}

type CalendarViewMode = 'month' | 'day' | 'agenda';
type CalendarDrawer = 'none' | 'event' | 'detail';
type CalendarEventFormMode = 'create' | 'edit';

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
  searchTerm = '';

  viewMode: CalendarViewMode = 'month';
  activeDrawer: CalendarDrawer = 'none';
  eventFormMode: CalendarEventFormMode = 'create';

  loading = false;
  savingEvent = false;
  error = '';
  eventFormError = '';

  events: CalendarEvent[] = [];
  calendarDays: CalendarDay[] = [];

  selectedEvent: CalendarEvent | null = null;
  editingEventId: number | null = null;

  manualEventForm: CalendarManualEventForm = this.getEmptyManualEventForm();

  readonly weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  readonly areaOptions: CalendarEventArea[] = [
    'commercial',
    'finance',
    'production',
    'logistics',
    'maintenance',
    'admin',
    'general',
  ];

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
    this.cdr.detectChanges();

    const range = this.getVisibleRange();

    forkJoin({
      orders: this.calendarService.getOrders().pipe(
        catchError(() => of([] as OrderCalendarSource[])),
      ),
      costs: this.calendarService.getCosts().pipe(
        catchError(() => of([] as CostCalendarSource[])),
      ),
      collections: this.calendarService.getCollections().pipe(
        catchError(() => of([] as CollectionCalendarSource[])),
      ),
      occurrences: this.calendarService.getOccurrences({
        start_date: range.startDate,
        end_date: range.endDate,
      }).pipe(
        catchError(() => of([] as CalendarOccurrenceSource[])),
      ),
    }).subscribe({
      next: (response: {
        orders: OrderCalendarSource[];
        costs: CostCalendarSource[];
        collections: CollectionCalendarSource[];
        occurrences: CalendarOccurrenceSource[];
      }) => {
        this.zone.run(() => {
          this.events = [
            ...this.mapOrdersToEvents(response.orders),
            ...this.mapCostsToEvents(response.costs),
            ...this.mapCollectionsToEvents(response.collections),
            ...this.mapOccurrencesToEvents(response.occurrences),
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

  reload(): void {
    this.loadCalendar();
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

  refreshCalendarView(): void {
    this.buildCalendarDays();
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

    this.searchTerm = '';
    this.buildCalendarDays();
  }

  /* =========================
     DRAWERS
  ========================= */

  openCreateDrawer(type: CalendarEventType = 'internal_task'): void {
    this.activeDrawer = 'event';
    this.eventFormMode = 'create';
    this.editingEventId = null;
    this.eventFormError = '';
    this.manualEventForm = this.getEmptyManualEventForm(type);
  }

  openDetailDrawer(event: CalendarEvent): void {
    this.selectedEvent = event;
    this.activeDrawer = 'detail';
  }

  openEditDrawer(event: CalendarEvent): void {
    if (!event.event_id) {
      return;
    }

    this.eventFormMode = 'edit';
    this.editingEventId = event.event_id;
    this.eventFormError = '';

    this.calendarService.getEvent(event.event_id).subscribe({
      next: (backendEvent: CalendarBackendEvent) => {
        this.zone.run(() => {
          this.manualEventForm = this.mapBackendEventToForm(backendEvent);
          this.activeDrawer = 'event';
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.manualEventForm = this.mapCalendarEventToForm(event);
          this.activeDrawer = 'event';
          this.cdr.detectChanges();
        });
      },
    });
  }

  closeDrawer(): void {
    this.activeDrawer = 'none';
    this.selectedEvent = null;
    this.editingEventId = null;
    this.savingEvent = false;
    this.eventFormError = '';
    this.manualEventForm = this.getEmptyManualEventForm();
  }

  onFormTypeChange(): void {
    this.manualEventForm.area = this.getDefaultAreaForType(this.manualEventForm.type);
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

    if (this.manualEventForm.end_date && this.manualEventForm.end_date < this.manualEventForm.date) {
      this.eventFormError = 'La fecha de fin no puede ser anterior al inicio.';
      return;
    }

    if (
      this.manualEventForm.time &&
      this.manualEventForm.end_time &&
      (!this.manualEventForm.end_date || this.manualEventForm.end_date === this.manualEventForm.date) &&
      this.manualEventForm.end_time <= this.manualEventForm.time
    ) {
      this.eventFormError = 'La hora de fin debe ser posterior a la hora de inicio.';
      return;
    }

    if (Number(this.manualEventForm.recurrence_interval || 0) <= 0) {
      this.eventFormError = 'El intervalo de repetición debe ser mayor a cero.';
      return;
    }

    this.savingEvent = true;

    const payload = this.buildEventPayload();

    const request = this.eventFormMode === 'edit' && this.editingEventId
      ? this.calendarService.updateEvent(this.editingEventId, payload)
      : this.calendarService.createEvent(payload);

    request.subscribe({
      next: () => {
        this.zone.run(() => {
          this.closeDrawer();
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

  completeEvent(event: CalendarEvent): void {
    if (!event.event_id) {
      return;
    }

    this.calendarService.completeEvent(event.event_id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.closeDrawer();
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

  cancelEvent(event: CalendarEvent): void {
    if (!event.event_id) {
      return;
    }

    const confirmed = window.confirm(`¿Cancelar el evento "${event.title}"?`);

    if (!confirmed) {
      return;
    }

    this.calendarService.cancelEvent(event.event_id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.closeDrawer();
          this.loadCalendar();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudo cancelar el evento.';
          this.cdr.detectChanges();
        });
      },
    });
  }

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
    const term = this.normalize(this.searchTerm);

    return this.events.filter((event: CalendarEvent) => {
      const typeEnabled = this.typeFilters[event.type];
      const areaEnabled = this.areaFilters[event.area || 'general'];

      const searchable = this.normalize([
        event.title,
        event.subtitle,
        event.description,
        event.source,
        event.area,
        event.status,
        this.getEventTypeSingularLabel(event.type),
        this.getEventAreaLabel(event.area),
      ].join(' '));

      const matchesSearch = !term || searchable.includes(term);

      return typeEnabled && areaEnabled && matchesSearch;
    });
  }

  get selectedDayEvents(): CalendarEvent[] {
    return this.filteredEvents
      .filter((event: CalendarEvent) => event.date === this.selectedDate)
      .sort((a: CalendarEvent, b: CalendarEvent) => {
        const priorityA = this.getEventPriorityValue(a);
        const priorityB = this.getEventPriorityValue(b);

        if (priorityA !== priorityB) {
          return priorityB - priorityA;
        }

        return (a.time || '99:99').localeCompare(b.time || '99:99');
      });
  }

  get agendaEvents(): CalendarEvent[] {
    const today = this.getTodayValue();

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

  get financeEventsCount(): number {
    return this.filteredEvents.filter(
      (event: CalendarEvent) => event.type === 'payment' || event.type === 'collection',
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

  get manualEventsCount(): number {
    return this.filteredEvents.filter(
      (event: CalendarEvent) => event.source === 'manual',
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

  get drawerTitle(): string {
    if (this.activeDrawer === 'detail' && this.selectedEvent) {
      return this.selectedEvent.title;
    }

    if (this.activeDrawer === 'event') {
      return this.eventFormMode === 'edit' ? 'Editar evento' : 'Nuevo evento';
    }

    return '';
  }

  get drawerSubtitle(): string {
    if (this.activeDrawer === 'detail' && this.selectedEvent) {
      return `${this.getEventTypeSingularLabel(this.selectedEvent.type)} · ${this.formatDateHuman(this.selectedEvent.date)}`;
    }

    if (this.activeDrawer === 'event') {
      return 'Agregá tareas, mantenimientos, eventos comerciales o recordatorios internos.';
    }

    return '';
  }

  getEventsForDay(day: CalendarDay): CalendarEvent[] {
    return day.events.slice(0, 3);
  }

  getRemainingEventsCount(day: CalendarDay): number {
    return Math.max(0, day.events.length - 3);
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

  getPriorityLabel(priority: string | undefined): string {
    const labels: Record<string, string> = {
      low: 'Baja',
      normal: 'Normal',
      high: 'Alta',
      urgent: 'Urgente',
    };

    return labels[priority || 'normal'] || priority || 'Normal';
  }

  getEventOriginLabel(event: CalendarEvent): string {
    const labels: Record<string, string> = {
      manual: 'Manual',
      order: 'Pedido',
      cost: 'Costo',
      collection: 'Cobro',
      production: 'Producción',
      system: 'Sistema',
    };

    return labels[event.source] || event.source;
  }

  getEventTypeClass(type: CalendarEventType): string {
    return `event-${type}`;
  }

  getEventStatusClass(status: CalendarEventStatus): string {
    return `status-${status}`;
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

  getTypeIcon(type: CalendarEventType): string {
    const icons: Record<CalendarEventType, string> = {
      order_delivery: '▣',
      production: '⚙',
      payment: '$',
      collection: '$',
      maintenance: '⚒',
      business_event: '✦',
      internal_task: '✓',
      other: '•',
    };

    return icons[type];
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

  trackArea(index: number, area: CalendarEventArea): string {
    return area;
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

  private mapOccurrencesToEvents(occurrences: CalendarOccurrenceSource[]): CalendarEvent[] {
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

  private mapCollectionsToEvents(collections: CollectionCalendarSource[]): CalendarEvent[] {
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

  private mapBackendEventToForm(event: CalendarBackendEvent): CalendarManualEventForm {
    return {
      title: event.title || '',
      subtitle: event.subtitle || '',
      type: event.event_type || 'internal_task',
      area: event.area || 'general',
      status: event.status || 'scheduled',
      priority: event.priority || 'normal',
      date: event.start_date || this.selectedDate || this.getTodayValue(),
      end_date: event.end_date || null,
      time: event.start_time ? event.start_time.slice(0, 5) : '',
      end_time: event.end_time ? event.end_time.slice(0, 5) : '',
      amount: Number(event.amount ?? 0) || null,
      description: event.description || '',
      recurrence_type: event.recurrence_type || 'none',
      recurrence_interval: event.recurrence_interval || 1,
      recurrence_until: event.recurrence_until || null,
      active: event.active,
    };
  }

  private mapCalendarEventToForm(event: CalendarEvent): CalendarManualEventForm {
    return {
      title: event.title || '',
      subtitle: event.subtitle || '',
      type: event.type || 'internal_task',
      area: event.area || 'general',
      status: event.status || 'scheduled',
      priority: (event.priority as CalendarPriority) || 'normal',
      date: event.date || this.selectedDate || this.getTodayValue(),
      end_date: null,
      time: event.time ? event.time.slice(0, 5) : '',
      end_time: event.end_time ? event.end_time.slice(0, 5) : '',
      amount: Number(event.amount ?? 0) || null,
      description: event.description || '',
      recurrence_type: event.is_recurring ? 'weekly' : 'none',
      recurrence_interval: 1,
      recurrence_until: null,
      active: true,
    };
  }

  private buildEventPayload(): CalendarEventCreatePayload {
    const recurrenceType = this.manualEventForm.recurrence_type || 'none';

    return {
      title: String(this.manualEventForm.title ?? '').trim(),
      subtitle: String(this.manualEventForm.subtitle ?? '').trim(),
      description: String(this.manualEventForm.description ?? '').trim(),

      event_type: this.manualEventForm.type,
      status: this.manualEventForm.status || 'scheduled',
      area: this.manualEventForm.area,

      source: 'manual',
      source_id: null,
      target_path: '',

      start_date: this.manualEventForm.date,
      end_date: this.manualEventForm.end_date || null,
      start_time: this.manualEventForm.time || null,
      end_time: this.manualEventForm.end_time || null,

      amount: Number(this.manualEventForm.amount ?? 0) || 0,
      priority: this.manualEventForm.priority || 'normal',

      recurrence_type: recurrenceType,
      recurrence_interval: recurrenceType === 'none'
        ? 1
        : Number(this.manualEventForm.recurrence_interval || 1),
      recurrence_until: recurrenceType === 'none'
        ? null
        : this.manualEventForm.recurrence_until || null,

      active: this.manualEventForm.active,
    };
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

  private getEmptyManualEventForm(type: CalendarEventType = 'internal_task'): CalendarManualEventForm {
    return {
      title: '',
      subtitle: '',
      type,
      area: this.getDefaultAreaForType(type),
      status: 'scheduled',
      priority: 'normal',
      date: this.selectedDate || this.getTodayValue(),
      end_date: null,
      time: '',
      end_time: '',
      amount: null,
      description: '',
      recurrence_type: 'none',
      recurrence_interval: 1,
      recurrence_until: null,
      active: true,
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

  private getVisibleRange(): { startDate: string; endDate: string } {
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

  private normalize(value: string | null | undefined): string {
    return (value || '')
      .toString()
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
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
