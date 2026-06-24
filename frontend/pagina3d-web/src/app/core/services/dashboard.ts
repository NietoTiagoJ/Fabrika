import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import {
  ReportsDashboard,
  ReportsFilters,
} from './reports.service';

export type DashboardData = ReportsDashboard;

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  private readonly apiUrl = 'http://127.0.0.1:8000/api/reports';

  constructor(private http: HttpClient) {}

  getDashboard(filters?: ReportsFilters): Observable<ReportsDashboard> {
    let url = `${this.apiUrl}/dashboard/`;

    if (filters?.start_date || filters?.end_date) {
      const params = new URLSearchParams();

      if (filters.start_date) {
        params.set('start_date', filters.start_date);
      }

      if (filters.end_date) {
        params.set('end_date', filters.end_date);
      }

      url = `${url}?${params.toString()}`;
    }

    return this.http.get<ReportsDashboard>(url);
  }
}