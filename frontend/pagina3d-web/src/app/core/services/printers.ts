import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export interface Printer {
  id: number;
  company: number;

  name: string;
  model: string;
  status: string;

  power_consumption_w: string;
  machine_cost_per_hour: string;
  maintenance_cost_per_hour: string;
  print_cost_per_hour: string;

  total_print_hours: string;

  notes: string;
  active: boolean;

  created_at: string;
  updated_at: string;
}

export interface PrinterCreate {
  name: string;
  model: string;
  status: string;

  power_consumption_w: number;
  machine_cost_per_hour: number;
  maintenance_cost_per_hour: number;
  print_cost_per_hour: number;

  notes: string;
  active: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class PrintersService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getPrinters(): Observable<Printer[]> {
    return this.http.get<Printer[]>(`${this.apiUrl}/printers/`);
  }

  createPrinter(data: PrinterCreate): Observable<Printer> {
    return this.http.post<Printer>(`${this.apiUrl}/printers/`, data);
  }

  updatePrinter(id: number, data: Partial<PrinterCreate>): Observable<Printer> {
    return this.http.patch<Printer>(`${this.apiUrl}/printers/${id}/`, data);
  }
}