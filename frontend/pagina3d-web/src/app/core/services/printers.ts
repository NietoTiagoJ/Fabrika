import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';

export type PrinterTechnology =
  | 'fdm'
  | 'sla'
  | 'sls'
  | 'cnc'
  | 'laser'
  | 'other';

export type PrinterStatus =
  | 'available'
  | 'reserved'
  | 'printing'
  | 'maintenance'
  | 'offline';

export type PrinterMaintenanceType =
  | 'cleaning'
  | 'calibration'
  | 'repair'
  | 'part_replacement'
  | 'preventive'
  | 'corrective'
  | 'other';

export type PrinterMaintenanceStatus =
  | 'scheduled'
  | 'completed'
  | 'cancelled';

export interface PrinterModel {
  id: number;
  company: number;
  company_name?: string;

  brand: string;
  name: string;
  display_name?: string;

  technology: PrinterTechnology;
  technology_label?: string;

  build_volume_x_mm: string;
  build_volume_y_mm: string;
  build_volume_z_mm: string;
  volume_display?: string;

  nozzle_diameter_mm: string;
  filament_diameter_mm: string;
  max_nozzle_temp_c: string;
  max_bed_temp_c: string;

  closed_chamber: boolean;
  multi_material: boolean;

  default_power_consumption_w: string;
  default_machine_cost_per_hour: string;
  default_maintenance_cost_per_hour: string;
  default_total_cost_per_hour?: string;
  default_daily_capacity_hours: string;
  default_maintenance_interval_hours: string;

  notes: string;
  active: boolean;

  created_at: string;
  updated_at: string;
}

export interface PrinterModelPayload {
  brand: string;
  name: string;
  technology: PrinterTechnology;

  build_volume_x_mm: number | string;
  build_volume_y_mm: number | string;
  build_volume_z_mm: number | string;

  nozzle_diameter_mm: number | string;
  filament_diameter_mm: number | string;
  max_nozzle_temp_c: number | string;
  max_bed_temp_c: number | string;

  closed_chamber: boolean;
  multi_material: boolean;

  default_power_consumption_w: number | string;
  default_machine_cost_per_hour: number | string;
  default_maintenance_cost_per_hour: number | string;
  default_daily_capacity_hours: number | string;
  default_maintenance_interval_hours: number | string;

  notes: string;
  active: boolean;
}

export interface Printer {
  id: number;
  company: number;
  company_name?: string;

  printer_model: number | null;
  printer_model_display?: string | null;

  model: string;
  model_display?: string;

  internal_code: string;
  name: string;
  serial_number: string;

  status: PrinterStatus;
  status_label?: string;
  location: string;

  daily_capacity_hours: string;
  maintenance_interval_hours: string;
  power_consumption_w: string;
  machine_cost_per_hour: string;
  maintenance_cost_per_hour: string;
  total_cost_per_hour?: string;

  total_print_hours: string;
  last_maintenance_hours: string;
  hours_since_last_maintenance?: string;
  hours_until_maintenance?: string;
  maintenance_progress_percent?: string | number;
  needs_maintenance?: boolean;
  is_available_for_production?: boolean;

  notes: string;
  active: boolean;

  created_at: string;
  updated_at: string;
}

export interface PrinterPayload {
  printer_model: number | null;
  model: string;
  internal_code: string;
  name: string;
  serial_number: string;
  status: PrinterStatus;
  location: string;

  daily_capacity_hours: number | string;
  maintenance_interval_hours: number | string;
  power_consumption_w: number | string;
  machine_cost_per_hour: number | string;
  maintenance_cost_per_hour: number | string;
  total_print_hours: number | string;
  last_maintenance_hours: number | string;

  notes: string;
  active: boolean;
}

export interface PrinterMaintenance {
  id: number;
  company: number;
  company_name?: string;

  printer: number;
  printer_name?: string;
  printer_model_display?: string;

  maintenance_type: PrinterMaintenanceType;
  maintenance_type_label?: string;
  status: PrinterMaintenanceStatus;
  status_label?: string;

  date: string;
  print_hours_at_maintenance: string;
  cost: string;
  performed_by: string;
  description: string;
  parts_replaced: string;
  next_maintenance_hours: string | null;
  next_maintenance_date: string | null;

  created_by?: number | null;
  created_at: string;
  updated_at: string;
}

export interface PrinterMaintenancePayload {
  printer: number | null;
  maintenance_type: PrinterMaintenanceType;
  status: PrinterMaintenanceStatus;
  date: string;
  print_hours_at_maintenance: number | string;
  cost: number | string;
  performed_by: string;
  description: string;
  parts_replaced: string;
  next_maintenance_hours: number | string | null;
  next_maintenance_date: string | null;
}

export interface PrinterUsageLog {
  id: number;
  company: number;
  company_name?: string;

  printer: number;
  printer_name?: string;
  printer_model_display?: string;

  production_queue?: number | null;
  production_job?: number | null;

  started_at: string | null;
  ended_at: string | null;
  hours: string;
  material_used: string;
  notes: string;

  created_by?: number | null;
  created_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrinterUsagePayload {
  printer: number | null;
  production_queue?: number | null;
  production_job?: number | null;
  started_at: string | null;
  ended_at: string | null;
  hours: number | string;
  material_used: number | string;
  notes: string;
}

export interface PrinterRegisterHoursPayload {
  hours: number | string;
  started_at?: string | null;
  ended_at?: string | null;
  production_queue?: number | null;
  production_job?: number | null;
  material_used?: number | string;
  notes?: string;
  set_available_after?: boolean;
}

export interface PrinterStatusLog {
  id: number;
  company: number;
  company_name?: string;
  printer: number;
  printer_name?: string;
  previous_status: PrinterStatus | '';
  previous_status_label?: string;
  new_status: PrinterStatus;
  new_status_label?: string;
  reason: string;
  changed_by?: number | null;
  changed_by_name?: string | null;
  created_at: string;
}

export interface PrinterStats {
  total_printers: number | string;
  available: number | string;
  reserved: number | string;
  printing: number | string;
  maintenance: number | string;
  offline: number | string;
  needs_maintenance: number | string;
  total_daily_capacity_hours: number | string;
  total_print_hours: number | string;
  average_cost_per_hour: number | string;
}

export interface PrinterHistoryResponse {
  usage_logs: PrinterUsageLog[];
  maintenances: PrinterMaintenance[];
  status_logs: PrinterStatusLog[];
}

export interface PrinterModelFilters {
  active?: boolean | '';
  technology?: PrinterTechnology | '';
  search?: string;
}

export interface PrinterFilters {
  active?: boolean | '';
  status?: PrinterStatus | '';
  printer_model?: number | '';
  technology?: PrinterTechnology | '';
  available?: boolean | '';
  maintenance_due?: boolean | '';
  search?: string;
}

export interface PrinterMaintenanceFilters {
  printer?: number | '';
  maintenance_type?: PrinterMaintenanceType | '';
  status?: PrinterMaintenanceStatus | '';
  start_date?: string;
  end_date?: string;
}

export interface PrinterUsageFilters {
  printer?: number | '';
  production_queue?: number | '';
  production_job?: number | '';
  start_date?: string;
  end_date?: string;
}

export interface PrinterStatusLogFilters {
  printer?: number | '';
  new_status?: PrinterStatus | '';
  start_date?: string;
  end_date?: string;
}

@Injectable({
  providedIn: 'root',
})
export class PrintersService {
  private readonly apiUrl = environment.apiUrl;
  private readonly printersUrl = `${this.apiUrl}/printers`;

  constructor(private http: HttpClient) {}

  /* =========================
     MODELS
  ========================= */

  getPrinterModels(filters?: PrinterModelFilters): Observable<PrinterModel[]> {
    let params = new HttpParams();

    if (filters?.active !== undefined && filters.active !== '') {
      params = params.set('active', String(filters.active));
    }

    if (filters?.technology) {
      params = params.set('technology', filters.technology);
    }

    if (filters?.search) {
      params = params.set('search', filters.search);
    }

    return this.http
      .get<ListResponse<PrinterModel>>(`${this.printersUrl}/models/`, { params })
      .pipe(map((response) => this.normalizeList<PrinterModel>(response)));
  }

  createPrinterModel(payload: PrinterModelPayload): Observable<PrinterModel> {
    return this.http.post<PrinterModel>(`${this.printersUrl}/models/`, payload);
  }

  updatePrinterModel(id: number, payload: Partial<PrinterModelPayload>): Observable<PrinterModel> {
    return this.http.patch<PrinterModel>(`${this.printersUrl}/models/${id}/`, payload);
  }

  /* =========================
     PRINTERS
  ========================= */

  getPrinters(filters?: PrinterFilters): Observable<Printer[]> {
    let params = new HttpParams();

    if (filters?.active !== undefined && filters.active !== '') {
      params = params.set('active', String(filters.active));
    }

    if (filters?.status) {
      params = params.set('status', filters.status);
    }

    if (filters?.printer_model) {
      params = params.set('printer_model', String(filters.printer_model));
    }

    if (filters?.technology) {
      params = params.set('technology', filters.technology);
    }

    if (filters?.available !== undefined && filters.available !== '') {
      params = params.set('available', String(filters.available));
    }

    if (filters?.maintenance_due !== undefined && filters.maintenance_due !== '') {
      params = params.set('maintenance_due', String(filters.maintenance_due));
    }

    if (filters?.search) {
      params = params.set('search', filters.search);
    }

    return this.http
      .get<ListResponse<Printer>>(`${this.printersUrl}/`, { params })
      .pipe(map((response) => this.normalizeList<Printer>(response)));
  }

  getPrinterStats(): Observable<PrinterStats> {
    return this.http.get<PrinterStats>(`${this.printersUrl}/stats/`);
  }

  getAvailablePrinters(): Observable<Printer[]> {
    return this.http
      .get<ListResponse<Printer>>(`${this.printersUrl}/available/`)
      .pipe(map((response) => this.normalizeList<Printer>(response)));
  }

  getMaintenanceDuePrinters(): Observable<Printer[]> {
    return this.http
      .get<ListResponse<Printer>>(`${this.printersUrl}/maintenance-due/`)
      .pipe(map((response) => this.normalizeList<Printer>(response)));
  }

  getPrinterHistory(id: number): Observable<PrinterHistoryResponse> {
    return this.http.get<PrinterHistoryResponse>(`${this.printersUrl}/${id}/history/`);
  }

  createPrinter(payload: PrinterPayload): Observable<Printer> {
    return this.http.post<Printer>(`${this.printersUrl}/`, payload);
  }

  updatePrinter(id: number, payload: Partial<PrinterPayload>): Observable<Printer> {
    return this.http.patch<Printer>(`${this.printersUrl}/${id}/`, payload);
  }

  changePrinterStatus(id: number, status: PrinterStatus, reason = ''): Observable<Printer> {
    return this.http.post<Printer>(`${this.printersUrl}/${id}/change-status/`, {
      status,
      reason,
    });
  }

  markAvailable(id: number, reason = ''): Observable<Printer> {
    return this.http.post<Printer>(`${this.printersUrl}/${id}/mark-available/`, { reason });
  }

  markMaintenance(id: number, reason = ''): Observable<Printer> {
    return this.http.post<Printer>(`${this.printersUrl}/${id}/mark-maintenance/`, { reason });
  }

  markOffline(id: number, reason = ''): Observable<Printer> {
    return this.http.post<Printer>(`${this.printersUrl}/${id}/mark-offline/`, { reason });
  }

  registerHours(id: number, payload: PrinterRegisterHoursPayload): Observable<PrinterUsageLog> {
    return this.http.post<PrinterUsageLog>(`${this.printersUrl}/${id}/register-hours/`, payload);
  }

  /* =========================
     MAINTENANCE
  ========================= */

  getMaintenanceLogs(filters?: PrinterMaintenanceFilters): Observable<PrinterMaintenance[]> {
    let params = new HttpParams();

    if (filters?.printer) {
      params = params.set('printer', String(filters.printer));
    }

    if (filters?.maintenance_type) {
      params = params.set('maintenance_type', filters.maintenance_type);
    }

    if (filters?.status) {
      params = params.set('status', filters.status);
    }

    if (filters?.start_date) {
      params = params.set('start_date', filters.start_date);
    }

    if (filters?.end_date) {
      params = params.set('end_date', filters.end_date);
    }

    return this.http
      .get<ListResponse<PrinterMaintenance>>(`${this.printersUrl}/maintenance/`, { params })
      .pipe(map((response) => this.normalizeList<PrinterMaintenance>(response)));
  }

  createMaintenance(payload: PrinterMaintenancePayload): Observable<PrinterMaintenance> {
    return this.http.post<PrinterMaintenance>(`${this.printersUrl}/maintenance/`, payload);
  }

  updateMaintenance(id: number, payload: Partial<PrinterMaintenancePayload>): Observable<PrinterMaintenance> {
    return this.http.patch<PrinterMaintenance>(`${this.printersUrl}/maintenance/${id}/`, payload);
  }

  /* =========================
     USAGE LOGS
  ========================= */

  getUsageLogs(filters?: PrinterUsageFilters): Observable<PrinterUsageLog[]> {
    let params = new HttpParams();

    if (filters?.printer) {
      params = params.set('printer', String(filters.printer));
    }

    if (filters?.production_queue) {
      params = params.set('production_queue', String(filters.production_queue));
    }

    if (filters?.production_job) {
      params = params.set('production_job', String(filters.production_job));
    }

    if (filters?.start_date) {
      params = params.set('start_date', filters.start_date);
    }

    if (filters?.end_date) {
      params = params.set('end_date', filters.end_date);
    }

    return this.http
      .get<ListResponse<PrinterUsageLog>>(`${this.printersUrl}/usage-logs/`, { params })
      .pipe(map((response) => this.normalizeList<PrinterUsageLog>(response)));
  }

  createUsageLog(payload: PrinterUsagePayload): Observable<PrinterUsageLog> {
    return this.http.post<PrinterUsageLog>(`${this.printersUrl}/usage-logs/`, payload);
  }

  updateUsageLog(id: number, payload: Partial<PrinterUsagePayload>): Observable<PrinterUsageLog> {
    return this.http.patch<PrinterUsageLog>(`${this.printersUrl}/usage-logs/${id}/`, payload);
  }

  /* =========================
     STATUS LOGS
  ========================= */

  getStatusLogs(filters?: PrinterStatusLogFilters): Observable<PrinterStatusLog[]> {
    let params = new HttpParams();

    if (filters?.printer) {
      params = params.set('printer', String(filters.printer));
    }

    if (filters?.new_status) {
      params = params.set('new_status', filters.new_status);
    }

    if (filters?.start_date) {
      params = params.set('start_date', filters.start_date);
    }

    if (filters?.end_date) {
      params = params.set('end_date', filters.end_date);
    }

    return this.http
      .get<ListResponse<PrinterStatusLog>>(`${this.printersUrl}/status-logs/`, { params })
      .pipe(map((response) => this.normalizeList<PrinterStatusLog>(response)));
  }

  /* =========================
     HELPERS
  ========================= */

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

type ListResponse<T> =
  | T[]
  | {
      results?: T[];
      items?: T[];
      data?: T[];
    };
