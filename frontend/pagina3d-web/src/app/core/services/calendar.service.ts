import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export type CalendarEventType =
  | 'order_delivery'
  | 'production'
  | 'payment'
  | 'collection'
  | 'maintenance'
  | 'business_event'
  | 'internal_task'
  | 'other';

export type CalendarEventStatus =
  | 'scheduled'
  | 'pending'
  | 'completed'
  | 'overdue'
  | 'cancelled';

export type CalendarEventSource =
  | 'manual'
  | 'order'
  | 'cost'
  | 'collection'
  | 'production'
  | 'system';

export type CalendarEventArea =
  | 'commercial'
  | 'finance'
  | 'production'
  | 'logistics'
  | 'maintenance'
  | 'admin'
  | 'general';

export type CalendarRecurrenceType =
  | 'none'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly';

export interface CalendarEvent {
  id: string;
  event_id?: number;

  type: CalendarEventType;
  status: CalendarEventStatus;
  source: CalendarEventSource;
  area?: CalendarEventArea;

  source_id?: number | null;
  target_path?: string;

  title: string;
  subtitle?: string;
  description?: string;

  date: string;
  time?: string | null;
  end_time?: string | null;

  amount?: number;
  priority?: string;
  is_recurring?: boolean;
}

export interface CalendarBackendEvent {
  id: number;
  title: string;
  subtitle: string;
  description: string;

  event_type: CalendarEventType;
  status: CalendarEventStatus;
  area: CalendarEventArea;

  source: CalendarEventSource;
  source_id: number | null;
  target_path: string;

  start_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;

  amount: string;
  priority: string;

  recurrence_type: CalendarRecurrenceType;
  recurrence_interval: number;
  recurrence_until: string | null;

  active: boolean;
  is_recurring: boolean;
  is_overdue: boolean;

  created_at: string;
  updated_at: string;
}

export interface CalendarOccurrenceSource {
  id: string;
  event_id: number;

  title: string;
  subtitle: string;
  description: string;

  event_type: CalendarEventType;
  status: CalendarEventStatus;
  area: CalendarEventArea;

  source: CalendarEventSource;
  source_id: number | null;
  target_path: string;

  date: string;
  start_time: string | null;
  end_time: string | null;

  amount: string;
  priority: string;
  is_recurring: boolean;
}

export interface CalendarEventCreatePayload {
  title: string;
  subtitle?: string;
  description?: string;

  event_type: CalendarEventType;
  status?: CalendarEventStatus;
  area?: CalendarEventArea;

  source?: CalendarEventSource;
  source_id?: number | null;
  target_path?: string;

  start_date: string;
  end_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;

  amount?: number | string;
  priority?: string;

  recurrence_type?: CalendarRecurrenceType;
  recurrence_interval?: number;
  recurrence_until?: string | null;

  active?: boolean;
}

export interface CalendarOccurrenceFilters {
  start_date?: string;
  end_date?: string;
  event_type?: CalendarEventType | '';
  status?: CalendarEventStatus | '';
  area?: CalendarEventArea | '';
  source?: CalendarEventSource | '';
  search?: string;
}

export interface OrderCalendarSource {
  id: number;
  order_number?: string;
  client_display?: string;
  client_name?: string;
  status?: string;
  priority?: string;
  due_date?: string | null;
  final_price?: number | string;
  pending_amount?: number | string;
}

export interface CostCalendarSource {
  id: number;
  name: string;
  description?: string;
  amount: number | string;
  remaining_amount?: number | string;
  paid_amount?: number | string;
  due_date?: string | null;
  payment_status?: string;
  supplier?: string;
  category_name?: string;
}

export interface CollectionCalendarSource {
  order_id: number;
  order_number: string;
  client_id: number;
  client_name: string;
  final_price: number;
  paid_amount: number;
  pending_amount: number;
  due_date: string | null;
  days_overdue: number;
  status: string;
}

type ListResponse<T> =
  | T[]
  | {
      results?: T[];
      items?: T[];
      data?: T[];
    };

@Injectable({
  providedIn: 'root',
})
export class CalendarService {
  private readonly apiUrl = 'http://127.0.0.1:8000/api';
  private readonly calendarUrl = 'http://127.0.0.1:8000/api/calendar';

  constructor(private http: HttpClient) {}

  /* =========================
     BACKEND CALENDAR EVENTS
  ========================= */

  getEvents(): Observable<CalendarBackendEvent[]> {
    return this.http
      .get<ListResponse<CalendarBackendEvent>>(`${this.calendarUrl}/events/`)
      .pipe(
        map((response) => this.normalizeList<CalendarBackendEvent>(response)),
      );
  }

  getOccurrences(
    filters?: CalendarOccurrenceFilters,
  ): Observable<CalendarOccurrenceSource[]> {
    let params = new HttpParams();

    if (filters?.start_date) {
      params = params.set('start_date', filters.start_date);
    }

    if (filters?.end_date) {
      params = params.set('end_date', filters.end_date);
    }

    if (filters?.event_type) {
      params = params.set('event_type', filters.event_type);
    }

    if (filters?.status) {
      params = params.set('status', filters.status);
    }

    if (filters?.area) {
      params = params.set('area', filters.area);
    }

    if (filters?.source) {
      params = params.set('source', filters.source);
    }

    if (filters?.search) {
      params = params.set('search', filters.search);
    }

    return this.http.get<CalendarOccurrenceSource[]>(
      `${this.calendarUrl}/events/occurrences/`,
      { params },
    );
  }

  createEvent(
    payload: CalendarEventCreatePayload,
  ): Observable<CalendarBackendEvent> {
    return this.http.post<CalendarBackendEvent>(
      `${this.calendarUrl}/events/`,
      payload,
    );
  }

  updateEvent(
    id: number,
    payload: Partial<CalendarEventCreatePayload>,
  ): Observable<CalendarBackendEvent> {
    return this.http.patch<CalendarBackendEvent>(
      `${this.calendarUrl}/events/${id}/`,
      payload,
    );
  }

  completeEvent(id: number): Observable<CalendarBackendEvent> {
    return this.http.post<CalendarBackendEvent>(
      `${this.calendarUrl}/events/${id}/complete/`,
      {},
    );
  }

  cancelEvent(id: number): Observable<CalendarBackendEvent> {
    return this.http.post<CalendarBackendEvent>(
      `${this.calendarUrl}/events/${id}/cancel/`,
      {},
    );
  }

  reactivateEvent(id: number): Observable<CalendarBackendEvent> {
    return this.http.post<CalendarBackendEvent>(
      `${this.calendarUrl}/events/${id}/reactivate/`,
      {},
    );
  }

  /* =========================
     AUTOMATIC SOURCES
  ========================= */

  getOrders(): Observable<OrderCalendarSource[]> {
    return this.http
      .get<ListResponse<OrderCalendarSource>>(`${this.apiUrl}/orders/`)
      .pipe(
        map((response) => this.normalizeList<OrderCalendarSource>(response)),
      );
  }

  getCosts(): Observable<CostCalendarSource[]> {
    return this.http
      .get<ListResponse<CostCalendarSource>>(`${this.apiUrl}/costs/costs/`)
      .pipe(
        map((response) => this.normalizeList<CostCalendarSource>(response)),
      );
  }

  getCollections(): Observable<CollectionCalendarSource[]> {
    return this.http
      .get<ListResponse<CollectionCalendarSource>>(
        `${this.apiUrl}/finance/collections/`,
      )
      .pipe(
        map((response) => this.normalizeList<CollectionCalendarSource>(response)),
      );
  }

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