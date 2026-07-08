import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';

export type EmployeeStatus =
  | 'active'
  | 'inactive'
  | 'on_leave'
  | 'fired'
  | 'resigned';

export type EmployeeArea =
  | 'production'
  | 'admin'
  | 'commercial'
  | 'finance'
  | 'logistics'
  | 'maintenance'
  | 'general';

export type EmployeeContractType =
  | 'full_time'
  | 'part_time'
  | 'hourly'
  | 'temporary'
  | 'contractor'
  | 'other';

export type EmployeeEventType =
  | 'note'
  | 'created'
  | 'status_change'
  | 'area_change'
  | 'salary_change'
  | 'training'
  | 'incident'
  | 'leave'
  | 'termination'
  | 'other';

export interface EmployeeEvent {
  id: number;
  company?: number;
  employee?: number;
  employee_name?: string;
  event_type: EmployeeEventType;
  event_type_label: string;
  title: string;
  description: string;
  event_date: string;
  created_by?: number | null;
  created_by_name?: string;
  created_at: string;
  updated_at: string;
}

export interface EmployeeEventPayload {
  event_type: EmployeeEventType;
  title: string;
  description?: string;
  event_date?: string;
}

export interface Employee {
  id: number;

  company?: number;
  company_name?: string;

  employee_number: string;

  first_name: string;
  last_name: string;
  display_name: string;

  document_number: string;
  phone: string;
  email: string;

  position: string;
  area: EmployeeArea;
  area_label: string;
  status: EmployeeStatus;
  status_label: string;
  contract_type: EmployeeContractType;
  contract_type_label: string;

  hire_date: string | null;
  termination_date: string | null;

  base_salary: string;
  hourly_cost: string;
  monthly_cost: string;

  emergency_contact_name: string;
  emergency_contact_phone: string;

  notes: string;

  active: boolean;
  is_active_employee: boolean;
  is_available_for_work: boolean;

  recent_events?: EmployeeEvent[];

  created_at: string;
  updated_at: string;
}

export interface EmployeeProfile extends Employee {
  events: EmployeeEvent[];
  profile_summary: {
    total_events: number;
    monthly_cost: string;
    hourly_cost: string;
    is_currently_active: boolean;
    is_available_for_work: boolean;
  };
}

export interface EmployeeCreatePayload {
  first_name: string;
  last_name?: string;

  document_number?: string;
  phone?: string;
  email?: string;

  position?: string;
  area?: EmployeeArea;
  status?: EmployeeStatus;
  contract_type?: EmployeeContractType;

  hire_date?: string | null;
  termination_date?: string | null;

  base_salary?: number | string;
  hourly_cost?: number | string;

  emergency_contact_name?: string;
  emergency_contact_phone?: string;

  notes?: string;
  active?: boolean;
}

export interface EmployeeFilters {
  status?: EmployeeStatus | '';
  area?: EmployeeArea | '';
  contract_type?: EmployeeContractType | '';
  active?: 'true' | 'false' | '';
  search?: string;
  ordering?: string;
}

export interface EmployeeSummary {
  total: number;
  active: number;
  inactive: number;
  on_leave: number;
  fired: number;
  resigned: number;
  monthly_payroll: string;
  hourly_cost_total: string;
  average_salary: string;
  by_area: {
    area: EmployeeArea;
    count: number;
  }[];
  by_status: {
    status: EmployeeStatus;
    count: number;
  }[];
}

export interface EmployeeOptionItem<T = string> {
  value: T;
  label: string;
}

export interface EmployeeOptions {
  statuses: EmployeeOptionItem<EmployeeStatus>[];
  areas: EmployeeOptionItem<EmployeeArea>[];
  contract_types: EmployeeOptionItem<EmployeeContractType>[];
  event_types: EmployeeOptionItem<EmployeeEventType>[];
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
export class EmployeesService {
  private readonly apiUrl = `${environment.apiUrl}/employees`;

  constructor(private http: HttpClient) {}

  getEmployees(filters?: EmployeeFilters): Observable<Employee[]> {
    let params = new HttpParams();

    if (filters?.status) {
      params = params.set('status', filters.status);
    }

    if (filters?.area) {
      params = params.set('area', filters.area);
    }

    if (filters?.contract_type) {
      params = params.set('contract_type', filters.contract_type);
    }

    if (filters?.active) {
      params = params.set('active', filters.active);
    }

    if (filters?.search) {
      params = params.set('search', filters.search);
    }

    if (filters?.ordering) {
      params = params.set('ordering', filters.ordering);
    }

    return this.http
      .get<ListResponse<Employee>>(`${this.apiUrl}/`, { params })
      .pipe(map((response) => this.normalizeList<Employee>(response)));
  }

  getEmployee(id: number): Observable<Employee> {
    return this.http.get<Employee>(`${this.apiUrl}/${id}/`);
  }

  getEmployeeProfile(id: number): Observable<EmployeeProfile> {
    return this.http.get<EmployeeProfile>(`${this.apiUrl}/${id}/profile/`);
  }

  createEmployee(payload: EmployeeCreatePayload): Observable<Employee> {
    return this.http.post<Employee>(`${this.apiUrl}/`, payload);
  }

  updateEmployee(
    id: number,
    payload: Partial<EmployeeCreatePayload>,
  ): Observable<Employee> {
    return this.http.patch<Employee>(`${this.apiUrl}/${id}/`, payload);
  }

  activateEmployee(id: number): Observable<Employee> {
    return this.http.post<Employee>(`${this.apiUrl}/${id}/activate/`, {});
  }

  deactivateEmployee(id: number): Observable<Employee> {
    return this.http.post<Employee>(`${this.apiUrl}/${id}/deactivate/`, {});
  }

  markOnLeave(id: number): Observable<Employee> {
    return this.http.post<Employee>(`${this.apiUrl}/${id}/mark_on_leave/`, {});
  }

  markResigned(id: number, terminationDate?: string | null): Observable<Employee> {
    return this.http.post<Employee>(`${this.apiUrl}/${id}/mark_resigned/`, {
      termination_date: terminationDate || null,
    });
  }

  markFired(id: number, terminationDate?: string | null): Observable<Employee> {
    return this.http.post<Employee>(`${this.apiUrl}/${id}/mark_fired/`, {
      termination_date: terminationDate || null,
    });
  }

  getSummary(filters?: EmployeeFilters): Observable<EmployeeSummary> {
    let params = new HttpParams();

    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.area) params = params.set('area', filters.area);
    if (filters?.contract_type) params = params.set('contract_type', filters.contract_type);
    if (filters?.active) params = params.set('active', filters.active);
    if (filters?.search) params = params.set('search', filters.search);

    return this.http.get<EmployeeSummary>(`${this.apiUrl}/summary/`, { params });
  }

  getOptions(): Observable<EmployeeOptions> {
    return this.http.get<EmployeeOptions>(`${this.apiUrl}/options/`);
  }

  getEmployeeEvents(employeeId: number): Observable<EmployeeEvent[]> {
    return this.http
      .get<ListResponse<EmployeeEvent>>(`${this.apiUrl}/${employeeId}/events/`)
      .pipe(map((response) => this.normalizeList<EmployeeEvent>(response)));
  }

  createEmployeeEvent(
    employeeId: number,
    payload: EmployeeEventPayload,
  ): Observable<EmployeeEvent> {
    return this.http.post<EmployeeEvent>(`${this.apiUrl}/${employeeId}/events/`, payload);
  }

  updateEmployeeEvent(
    employeeId: number,
    eventId: number,
    payload: Partial<EmployeeEventPayload>,
  ): Observable<EmployeeEvent> {
    return this.http.patch<EmployeeEvent>(
      `${this.apiUrl}/${employeeId}/events/${eventId}/`,
      payload,
    );
  }

  deleteEmployeeEvent(employeeId: number, eventId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${employeeId}/events/${eventId}/`);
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
