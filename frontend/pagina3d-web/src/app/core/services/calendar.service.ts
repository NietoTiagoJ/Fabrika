import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';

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

export type CalendarPriority =
  | 'low'
  | 'normal'
  | 'high'
  | 'urgent';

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
  priority?: CalendarPriority | string;
  is_recurring?: boolean;
}

export interface CalendarBackendEvent {
  id: number;
  title: string;
  subtitle: string;
  description: string;

  event_type: CalendarEventType;
  event_type_label?: string;
  status: CalendarEventStatus;
  status_label?: string;
  effective_status?: CalendarEventStatus;
  area: CalendarEventArea;
  area_label?: string;

  source: CalendarEventSource;
  source_id: number | null;
  target_path: string;

  start_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;

  amount: string;
  priority: CalendarPriority;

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
  priority: CalendarPriority;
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
  priority?: CalendarPriority | string;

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

export interface CalendarOptionItem {
  value: string;
  label: string;
}

export interface CalendarOptions {
  event_types: CalendarOptionItem[];
  statuses: CalendarOptionItem[];
  sources: CalendarOptionItem[];
  areas: CalendarOptionItem[];
  recurrence_types: CalendarOptionItem[];
  priorities: CalendarOptionItem[];
}

export interface CalendarSummary {
  total: number;
  overdue: number;
  completed: number;
  pending: number;
  by_type: { event_type: CalendarEventType; count: number }[];
  by_area: { area: CalendarEventArea; count: number }[];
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
  private readonly apiUrl = environment.apiUrl;
  private readonly calendarUrl = `${environment.apiUrl}/calendar`;

  constructor(private http: HttpClient) {}

  getEvents(): Observable<CalendarBackendEvent[]> {
    return this.http
      .get<ListResponse<CalendarBackendEvent>>(`${this.calendarUrl}/events/`)
      .pipe(
        map((response) => this.normalizeList<CalendarBackendEvent>(response)),
      );
  }

  getEvent(id: number): Observable<CalendarBackendEvent> {
    return this.http.get<CalendarBackendEvent>(`${this.calendarUrl}/events/${id}/`);
  }

  getOccurrences(filters?: CalendarOccurrenceFilters): Observable<CalendarOccurrenceSource[]> {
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

  getSummary(filters?: CalendarOccurrenceFilters): Observable<CalendarSummary> {
    let params = new HttpParams();

    if (filters?.start_date) {
      params = params.set('start_date', filters.start_date);
    }

    if (filters?.end_date) {
      params = params.set('end_date', filters.end_date);
    }

    return this.http.get<CalendarSummary>(`${this.calendarUrl}/events/summary/`, { params });
  }

  getOptions(): Observable<CalendarOptions> {
    return this.http.get<CalendarOptions>(`${this.calendarUrl}/events/options/`);
  }

  createEvent(payload: CalendarEventCreatePayload): Observable<CalendarBackendEvent> {
    return this.http.post<CalendarBackendEvent>(
      `${this.calendarUrl}/events/`,
      payload,
    );
  }

  updateEvent(id: number, payload: Partial<CalendarEventCreatePayload>): Observable<CalendarBackendEvent> {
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
