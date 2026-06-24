import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export interface ProductionEvent {
  id: number;
  event_type: string;
  description: string;
  previous_value: string | null;
  new_value: string | null;
  created_at: string;
  queue: number | null;
  job: number | null;
  created_by: number | null;
}

export interface ProductionFailure {
  id: number;
  failure_category: string;
  failure_reason: string;
  description: string;
  progress_percent: string;
  total_loss_cost: string;
  requires_reprint: boolean;
  requires_rework: boolean;
  created_at: string;
  queue: number | null;
  job: number | null;
}

export interface ProductionReservation {
  id: number;
  reserved_quantity: string;
  consumed_quantity: string;
  released_quantity: string;
  status: string;
  notes: string;
  created_at: string;
  updated_at: string;
  job: number;
  inventory: number;
  inventory_movement: number | null;
  created_by: number | null;
}

export interface ProductionJob {
  id: number;

  events: ProductionEvent[];
  failures: ProductionFailure[];
  material_reservations: ProductionReservation[];

  job_origin: string;
  job_type: string;
  status: string;
  priority: string;

  name: string;
  description: string;

  quantity: string;
  estimated_material_quantity: string;
  actual_material_quantity: string;
  wasted_material_quantity: string;

  estimated_minutes: number;
  actual_work_minutes: number;
  estimated_print_minutes: number;
  actual_print_minutes: number;
  estimated_labor_minutes: number;
  actual_labor_minutes: number;

  waiting_minutes: number;
  paused_minutes: number;
  blocked_minutes: number;

  scheduled_start_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  paused_at: string | null;
  blocked_at: string | null;

  blocked_category: string | null;
  blocked_reason: string | null;

  is_reprint: boolean;
  requires_rework: boolean;

  notes: string;
  internal_notes: string;

  created_at: string;
  updated_at: string;

  queue: number;
  order_item: number | null;
  parent_job: number | null;
  printer: number | null;
  assigned_to: number | null;
  file: number | null;
  inventory_item: number | null;
  created_by: number | null;
  depends_on: number[];
}

export interface ProductionQueue {
  id: number;
  jobs: ProductionJob[];

  status: string;
  priority: string;

  promised_date: string | null;
  planned_start_at: string | null;
  production_started_at: string | null;
  finished_at: string | null;

  estimated_total_minutes: number;
  actual_work_minutes: number;
  waiting_minutes: number;
  paused_minutes: number;
  blocked_minutes: number;

  notes: string;
  internal_notes: string;

  created_at: string;
  updated_at: string;

  company: number;
  order: number | null;
  created_by: number | null;
}

@Injectable({
  providedIn: 'root'
})
export class ProductionService {
  private apiUrl = `${environment.apiUrl}/production`;

  constructor(
    private http: HttpClient
  ) {}

  getJobs(): Observable<ProductionJob[]> {
    return this.http.get<ProductionJob[]>(`${this.apiUrl}/jobs/`);
  }

  getQueues(): Observable<ProductionQueue[]> {
    return this.http.get<ProductionQueue[]>(`${this.apiUrl}/queues/`);
  }

  getReservations(): Observable<ProductionReservation[]> {
    return this.http.get<ProductionReservation[]>(`${this.apiUrl}/reservations/`);
  }

  getFailures(): Observable<ProductionFailure[]> {
    return this.http.get<ProductionFailure[]>(`${this.apiUrl}/failures/`);
  }

  getEvents(): Observable<ProductionEvent[]> {
    return this.http.get<ProductionEvent[]>(`${this.apiUrl}/events/`);
  }
}