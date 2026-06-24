import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';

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
  status: EmployeeStatus;
  contract_type: EmployeeContractType;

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

  created_at: string;
  updated_at: string;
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
}

export interface EmployeeSummary {
  total: number;
  active: number;
  inactive: number;
  on_leave: number;
  monthly_payroll: string;
  hourly_cost_total: string;
  by_area: {
    area: EmployeeArea;
    count: number;
  }[];
  by_status: {
    status: EmployeeStatus;
    count: number;
  }[];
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
  private readonly apiUrl = 'http://127.0.0.1:8000/api/employees';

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

    return this.http
      .get<ListResponse<Employee>>(`${this.apiUrl}/`, { params })
      .pipe(
        map((response) => this.normalizeList<Employee>(response)),
      );
  }

  getEmployee(id: number): Observable<Employee> {
    return this.http.get<Employee>(`${this.apiUrl}/${id}/`);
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
    return this.http.post<Employee>(
      `${this.apiUrl}/${id}/activate/`,
      {},
    );
  }

  deactivateEmployee(id: number): Observable<Employee> {
    return this.http.post<Employee>(
      `${this.apiUrl}/${id}/deactivate/`,
      {},
    );
  }

  markOnLeave(id: number): Observable<Employee> {
    return this.http.post<Employee>(
      `${this.apiUrl}/${id}/mark_on_leave/`,
      {},
    );
  }

  markResigned(
    id: number,
    terminationDate?: string | null,
  ): Observable<Employee> {
    return this.http.post<Employee>(
      `${this.apiUrl}/${id}/mark_resigned/`,
      {
        termination_date: terminationDate || null,
      },
    );
  }

  getSummary(): Observable<EmployeeSummary> {
    return this.http.get<EmployeeSummary>(`${this.apiUrl}/summary/`);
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