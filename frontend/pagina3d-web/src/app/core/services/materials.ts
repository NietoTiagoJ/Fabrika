import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export interface Material {
  id: number;
  company?: number;

  name: string;
  code?: string;
  description?: string;

  item_kind?: string;
  category?: string;
  material_type?: string;
  brand?: string;
  color?: string;

  unit?: string;

  initial_weight_g?: string;
  current_weight_g?: string;

  current_stock?: string;
  minimum_stock?: string;
  maximum_stock?: string;

  purchase_cost?: string;
  cost_per_gram?: string;
  unit_cost?: string;

  low_stock_alert_g?: string;

  location?: string;
  warehouse?: string;

  stock_status?: string;
  inventory_value?: string;

  active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface MaterialCreate {
  name: string;
  material_type?: string;
  brand?: string;
  color?: string;

  initial_weight_g?: number;
  current_weight_g?: number;

  purchase_cost?: number;
  low_stock_alert_g?: number;

  item_kind?: string;
  category?: string;
  unit?: string;
  current_stock?: number;
  minimum_stock?: number;
  maximum_stock?: number;
  unit_cost?: number;

  active: boolean;
}

export interface InventoryMovement {
  id: number;
  movement_type: string;
  quantity: string;
  unit_cost?: string;
  total_cost?: string;
  notes?: string;
  created_at: string;
  inventory: number;
  created_by?: number;
}

@Injectable({
  providedIn: 'root'
})
export class MaterialsService {
  private apiUrl = environment.apiUrl;

  constructor(
    private http: HttpClient
  ) {}

  getMaterials(): Observable<Material[]> {
    return this.http.get<Material[]>(
      `${this.apiUrl}/inventory/items/`
    );
  }

  getProductionMaterials(): Observable<Material[]> {
    const params = new HttpParams()
      .set('item_kind', 'consumable')
      .set('active', 'true');

    return this.http.get<Material[]>(
      `${this.apiUrl}/inventory/items/`,
      { params }
    );
  }

  getStats(): Observable<any> {
    return this.http.get<any>(
      `${this.apiUrl}/inventory/items/stats/`
    );
  }

  getReorderSuggestions(): Observable<Material[]> {
    return this.http.get<Material[]>(
      `${this.apiUrl}/inventory/items/reorder/`
    );
  }

  getMonthlyConsumption(): Observable<any> {
    return this.http.get<any>(
      `${this.apiUrl}/inventory/items/monthly-consumption/`
    );
  }

  getMovements(): Observable<InventoryMovement[]> {
    return this.http.get<InventoryMovement[]>(
      `${this.apiUrl}/inventory/movements/`
    );
  }

  createMaterial(data: MaterialCreate): Observable<Material> {
    return this.http.post<Material>(
      `${this.apiUrl}/inventory/items/`,
      data
    );
  }

  updateMaterial(id: number, data: Partial<MaterialCreate>): Observable<Material> {
    return this.http.patch<Material>(
      `${this.apiUrl}/inventory/items/${id}/`,
      data
    );
  }

  getMaterialHistory(id: number): Observable<any> {
    return this.http.get<any>(
      `${this.apiUrl}/inventory/items/${id}/history/`
    );
  }
}