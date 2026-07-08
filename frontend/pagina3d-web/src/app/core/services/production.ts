import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export interface PaginatedResponse<T> {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results: T[];
}

export type ApiListResponse<T> = T[] | PaginatedResponse<T>;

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

  created_by_username?: string;
}

export interface CloseProductionQueuePayload {
  quantity_completed?: number | string;
  quantity_failed?: number | string;
  force_close?: boolean;
}

export interface CloseProductionQueueResponse {
  success: boolean;
  status: string;
  quantity_completed: string;
  quantity_failed: string;
  order_status?: string | null;
}

export interface ProductionMaterialAvailabilityItem {
  inventory: number;
  name: string;
  sku?: string | null;
  unit?: string | null;
  item_kind?: string | null;
  category?: string | null;
  color?: string | null;
  brand?: string | null;

  required_quantity: string;
  available_quantity: string;
  stock_available_quantity?: string;
  reserved_by_other_productions?: string;
  missing_quantity: string;

  enough: boolean;
  reservation_ids?: number[];
}

export interface ProductionMaterialAvailability {
  has_materials: boolean;
  can_confirm: boolean;
  materials: ProductionMaterialAvailabilityItem[];
  missing_materials: ProductionMaterialAvailabilityItem[];
  detail: string;
}

export interface ProductionFailure {
  id: number;

  failure_category: string;
  failure_reason: string;
  description: string;

  progress_percent: string;
  wasted_main_material_quantity?: string;
  wasted_extra_material_cost?: string;

  lost_print_minutes?: number;
  lost_labor_minutes?: number;
  lost_opportunity_minutes?: number;

  lost_machine_cost?: string;
  lost_labor_cost?: string;
  lost_energy_cost?: string;
  lost_material_cost?: string;
  lost_extra_cost?: string;
  total_loss_cost: string;

  requires_reprint: boolean;
  requires_rework: boolean;

  status?: string;
  scrap_quantity?: string;
  recoverable_quantity?: string;

  created_at: string;
  resolved_at?: string | null;

  queue: number | null;
  job: number | null;
  reprint_queue?: number | null;
  inventory_movement?: number | null;
  reported_by?: number | null;
  reported_by_username?: string;
}

export interface ProductionReservation {
  id: number;

  queue?: number | null;
  job: number;
  inventory: number;
  bom_item?: number | null;

  source?: string;

  estimated_quantity?: string;
  reserved_quantity: string;
  consumed_quantity: string;
  released_quantity: string;
  remaining_reserved_quantity?: string;

  status: string;
  notes: string;

  inventory_movement: number | null;
  created_by: number | null;

  created_at: string;
  updated_at: string;

  inventory_name?: string;
  inventory_sku?: string;
  inventory_unit?: string;
}

export interface ProductionConsumption {
  id: number;

  queue: number;
  job: number | null;
  reservation: number | null;
  inventory: number;

  quantity: string;
  waste_quantity: string;
  unit_cost_snapshot: string;
  total_cost: string;
  reason: string;
  notes: string;

  inventory_movement: number | null;
  created_by: number | null;
  created_at: string;

  inventory_name?: string;
  inventory_sku?: string;
  created_by_username?: string;
}

export interface QualityCheck {
  id: number;

  queue: number;
  job: number | null;

  result: string;
  requires_rework: boolean;
  notes: string;

  checked_by: number | null;
  checked_by_username?: string;
  checked_at: string | null;

  created_at: string;
  updated_at: string;
}

export interface ProductionMaterialSummary {
  reservation_id: number;
  inventory: number | null;
  name: string;
  sku: string;
  unit: string;
  item_kind: string;
  category: string;
  color: string;
  brand: string;
  source: string;
  status: string;
  estimated_quantity: string;
  reserved_quantity: string;
  consumed_quantity: string;
  released_quantity: string;
  remaining_quantity: string;
}

export interface ProductionServiceSummary {
  job_id: number;
  name: string;
  job_type: string;
  job_type_label: string;
  status: string;
  estimated_minutes: number;
  actual_work_minutes: number;
}

export interface ProductionPrinterSummary {
  id: number;
  name: string;
  status: string;
  model: string;
}

export interface ProductionJob {
  id: number;

  events: ProductionEvent[];
  failures: ProductionFailure[];
  material_reservations: ProductionReservation[];
  consumptions?: ProductionConsumption[];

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

  can_start?: boolean;
  is_overdue?: boolean;

  printer_name?: string;
  assigned_to_username?: string;

  created_at: string;
  updated_at: string;

  queue: number;
  order_item: number | null;
  bom_item?: number | null;
  parent_job: number | null;
  printer: number | null;
  assigned_to: number | null;
  file: number | null;
  inventory_item: number | null;
  created_by: number | null;
  depends_on: number[];

  _queue?: ProductionQueue;
  _queue_code?: string;
  _order_number?: string;
  _client_name?: string;
  _product_name?: string;
  _product_sku?: string;
  _bom_name?: string;
  _origin_type?: string;
}

export interface ProductionQueue {
  id: number;

  jobs: ProductionJob[];

  quality_approved?: boolean;
  has_open_jobs?: boolean;
  has_open_reservations?: boolean;
  has_material_reservations?: boolean;
  can_confirm_planning?: boolean;
  can_confirm_materials?: boolean;
  can_start_production?: boolean;
  can_close?: boolean;
  close_blockers?: string[];
  next_action?: string | null;
  next_action_label?: string;

  events?: ProductionEvent[];
  failures?: ProductionFailure[];
  material_reservations?: ProductionReservation[];
  consumptions?: ProductionConsumption[];
  quality_checks?: QualityCheck[];

  code: string;
  origin_type: string;

  status: string;
  priority: string;

  quantity_planned: string;
  quantity_completed: string;
  quantity_failed: string;
  quantity_pending?: string;

  promised_date: string | null;
  planned_start_at: string | null;
  production_started_at: string | null;
  finished_at: string | null;

  destination_stock_location?: string;

  estimated_total_minutes: number;
  actual_work_minutes: number;
  waiting_minutes: number;
  paused_minutes: number;
  blocked_minutes: number;

  estimated_material_cost?: string;
  real_material_cost?: string;
  estimated_labor_cost?: string;
  real_labor_cost?: string;
  estimated_machine_cost?: string;
  real_machine_cost?: string;
  failure_cost?: string;
  total_estimated_cost?: string;
  total_real_cost?: string;

  notes: string;
  internal_notes: string;

  progress_percent?: number;
  is_overdue?: boolean;

  order_number?: string;
  client_name?: string;
  product_name?: string;
  product_sku?: string;
  bom_name?: string;

  main_piece_name?: string;
  materials_summary?: ProductionMaterialSummary[];
  materials_summary_text?: string;
  services_summary?: ProductionServiceSummary[];
  services_summary_text?: string;
  printer_summary?: ProductionPrinterSummary[];
  production_short_status?: string;
  production_short_status_label?: string;

  created_at: string;
  updated_at: string;

  company: number;
  parent_queue?: number | null;
  order: number | null;
  order_item?: number | null;
  product?: number | null;
  product_variant?: number | null;
  bom?: number | null;
  created_by: number | null;
}

export interface CreateProductionQueuePayload {
  company: number;
  origin_type: string;
  status?: string;
  priority?: string;
  order?: number | null;
  order_item?: number | null;
  product?: number | null;
  product_variant?: number | null;
  bom?: number | null;
  parent_queue?: number | null;
  quantity_planned?: string | number;
  promised_date?: string | null;
  planned_start_at?: string | null;
  destination_stock_location?: string;
  notes?: string;
  internal_notes?: string;
}

export interface CreateProductionJobPayload {
  queue: number;
  job_origin?: string;
  job_type?: string;
  status?: string;
  priority?: string;
  name: string;
  description?: string;
  order_item?: number | null;
  bom_item?: number | null;
  printer?: number | null;
  assigned_to?: number | null;
  file?: number | null;
  inventory_item?: number | null;
  quantity?: string | number;
  estimated_material_quantity?: string | number;
  estimated_minutes?: number;
  estimated_print_minutes?: number;
  estimated_labor_minutes?: number;
  notes?: string;
  internal_notes?: string;
  depends_on?: number[];
}

export interface CloseMaterialsPayload {
  reservation_id: number;
  consumed_quantity: string | number;
  released_quantity?: string | number;
  waste_quantity?: string | number;
  notes?: string;
}

export interface SaveQueuePlanningPayload {
  job_id: number;
  printer: number;
  inventory: number;
  estimated_minutes: number;
  reserved_quantity: string | number;
  notes?: string;
  confirm?: boolean;
}

export interface SaveQueuePlanningResponse {
  success: boolean;
  status: string;
  reservation_id: number;
  reservation_created: boolean;
  material_availability: ProductionMaterialAvailability;
  queue: ProductionQueue;
}

export interface CloseProductionPayload {
  quantity_completed?: string | number;
  quantity_failed?: string | number;
  force_close?: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class ProductionService {
  private apiUrl = `${environment.apiUrl}/production`;

  constructor(
    private http: HttpClient,
  ) {}

  getQueues(): Observable<ApiListResponse<ProductionQueue>> {
    return this.http.get<ApiListResponse<ProductionQueue>>(`${this.apiUrl}/queues/`);
  }

  getQueue(id: number): Observable<ProductionQueue> {
    return this.http.get<ProductionQueue>(`${this.apiUrl}/queues/${id}/`);
  }

  getJobs(): Observable<ApiListResponse<ProductionJob>> {
    return this.http.get<ApiListResponse<ProductionJob>>(`${this.apiUrl}/jobs/`);
  }

  getJob(id: number): Observable<ProductionJob> {
    return this.http.get<ProductionJob>(`${this.apiUrl}/jobs/${id}/`);
  }

  getReservations(): Observable<ApiListResponse<ProductionReservation>> {
    return this.http.get<ApiListResponse<ProductionReservation>>(`${this.apiUrl}/reservations/`);
  }

  getConsumptions(): Observable<ApiListResponse<ProductionConsumption>> {
    return this.http.get<ApiListResponse<ProductionConsumption>>(`${this.apiUrl}/consumptions/`);
  }

  getFailures(): Observable<ApiListResponse<ProductionFailure>> {
    return this.http.get<ApiListResponse<ProductionFailure>>(`${this.apiUrl}/failures/`);
  }

  getQualityChecks(): Observable<ApiListResponse<QualityCheck>> {
    return this.http.get<ApiListResponse<QualityCheck>>(`${this.apiUrl}/quality-checks/`);
  }

  getEvents(): Observable<ApiListResponse<ProductionEvent>> {
    return this.http.get<ApiListResponse<ProductionEvent>>(`${this.apiUrl}/events/`);
  }

  createQueue(payload: CreateProductionQueuePayload): Observable<ProductionQueue> {
    return this.http.post<ProductionQueue>(`${this.apiUrl}/queues/`, payload);
  }

  updateQueue(
    id: number,
    payload: Partial<CreateProductionQueuePayload>,
  ): Observable<ProductionQueue> {
    return this.http.patch<ProductionQueue>(`${this.apiUrl}/queues/${id}/`, payload);
  }

  applyBom(
    queueId: number,
    payload: { bom_id?: number; bom?: number; quantity?: string | number },
  ): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/queues/${queueId}/apply-bom/`, payload);
  }

  saveQueuePlanning(
    queueId: number,
    payload: SaveQueuePlanningPayload,
  ): Observable<SaveQueuePlanningResponse> {
    return this.http.post<SaveQueuePlanningResponse>(
      `${this.apiUrl}/queues/${queueId}/save-planning/`,
      payload,
    );
  }

  markQueuePlanned(queueId: number): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/queues/${queueId}/mark-planned/`, {});
  }

  getQueueMaterialAvailability(queueId: number): Observable<ProductionMaterialAvailability> {
    return this.http.get<ProductionMaterialAvailability>(
      `${this.apiUrl}/queues/${queueId}/material-availability/`,
    );
  }

  confirmQueueMaterials(queueId: number): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/queues/${queueId}/confirm-materials/`, {});
  }

  updateJob(
    id: number,
    payload: Partial<CreateProductionJobPayload>,
  ): Observable<ProductionJob> {
    return this.http.patch<ProductionJob>(`${this.apiUrl}/jobs/${id}/`, payload);
  }

  createReservation(payload: Partial<ProductionReservation>): Observable<ProductionReservation> {
    return this.http.post<ProductionReservation>(`${this.apiUrl}/reservations/`, payload);
  }

  updateReservation(
    id: number,
    payload: Partial<ProductionReservation>,
  ): Observable<ProductionReservation> {
    return this.http.patch<ProductionReservation>(`${this.apiUrl}/reservations/${id}/`, payload);
  }

  finishQueuePrint(queueId: number): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/queues/${queueId}/finish-print/`, {});
  }

  startQueue(queueId: number): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/queues/${queueId}/start/`, {});
  }

  sendQueueToQuality(queueId: number): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/queues/${queueId}/send-to-quality/`, {});
  }

  approveQueueQuality(queueId: number): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/queues/${queueId}/approve-quality/`, {});
  }

  closeQueue(
    queueId: number,
    payload: CloseProductionQueuePayload = {},
  ): Observable<CloseProductionQueueResponse> {
    return this.http.post<CloseProductionQueueResponse>(
      `${this.apiUrl}/queues/${queueId}/close/`,
      payload,
    );
  }

  createJob(payload: CreateProductionJobPayload): Observable<ProductionJob> {
    return this.http.post<ProductionJob>(`${this.apiUrl}/jobs/`, payload);
  }

  startJob(id: number): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/jobs/${id}/start/`, {});
  }

  pauseJob(id: number): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/jobs/${id}/pause/`, {});
  }

  resumeJob(id: number): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/jobs/${id}/resume/`, {});
  }

  finishJob(
    id: number,
    payload: { actual_work_minutes?: number } = {},
  ): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/jobs/${id}/finish/`, payload);
  }

  blockJob(
    id: number,
    payload: { blocked_category?: string; blocked_reason?: string },
  ): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/jobs/${id}/block/`, payload);
  }

  closeJobMaterials(id: number, payload: CloseMaterialsPayload): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/jobs/${id}/close-materials/`, payload);
  }

  createFailure(payload: Partial<ProductionFailure>): Observable<ProductionFailure> {
    return this.http.post<ProductionFailure>(`${this.apiUrl}/failures/`, payload);
  }

  createQualityCheck(payload: Partial<QualityCheck>): Observable<QualityCheck> {
    return this.http.post<QualityCheck>(`${this.apiUrl}/quality-checks/`, payload);
  }
}