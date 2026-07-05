import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export type InventoryItemKind =
  | 'material'
  | 'consumable'
  | 'tool'
  | 'spare_part'
  | 'packaging'
  | 'asset'
  | 'other'
  | string;

export type InventoryCategory =
  | 'filament'
  | 'resin'
  | 'packaging'
  | 'accessory'
  | 'tool'
  | 'spare_part'
  | 'consumable'
  | 'paint'
  | 'chemical'
  | 'hardware'
  | 'other'
  | string;

export type InventoryConditionStatus =
  | 'available'
  | 'in_use'
  | 'loaned'
  | 'damaged'
  | 'lost'
  | 'repair'
  | 'out_of_service'
  | 'discarded'
  | string;

export type InventoryStockStatus =
  | 'available_stock'
  | 'low_stock'
  | 'out_of_stock'
  | 'inactive'
  | string;

export interface Material {
  id: number;
  company?: number | null;

  sku?: string | null;
  serial_number?: string | null;

  name: string;
  description?: string | null;
  image?: string | null;

  item_kind: InventoryItemKind;
  category: InventoryCategory;
  unit: string;

  brand?: string | null;
  color?: string | null;

  supplier?: string | null;
  supplier_ref?: number | null;
  supplier_ref_name?: string | null;

  purchase_date?: string | null;
  location?: string | null;

  initial_quantity?: string | number | null;
  current_quantity?: string | number | null;
  reserved_quantity?: string | number | null;
  available_quantity?: string | number | null;

  low_stock_alert?: string | number | null;
  minimum_purchase_quantity?: string | number | null;
  reorder_quantity?: string | number | null;

  purchase_cost?: string | number | null;
  cost_per_unit?: string | number | null;
  replacement_cost?: string | number | null;

  stock_status?: InventoryStockStatus | null;
  stock_status_label?: string | null;
  inventory_value?: string | number | null;

  useful_life_quantity?: string | number | null;
  useful_life_unit?: string | null;
  used_life_quantity?: string | number | null;
  useful_life_percent?: string | number | null;
  useful_life_remaining?: string | number | null;
  needs_replacement?: boolean;

  total_movements?: number | null;
  last_movement_date?: string | null;

  condition_status?: InventoryConditionStatus | null;
  claim_status?: string | null;

  notes?: string | null;

  active: boolean;
  created_at?: string;
  updated_at?: string;

  /**
   * Campos viejos mantenidos temporalmente para que la página actual
   * de Materials no rompa hasta alinear toda la UI al contrato real.
   * No usarlos en código nuevo.
   */
  code?: string | null;
  material_type?: string | null;
  initial_weight_g?: string | number | null;
  current_weight_g?: string | number | null;
  current_stock?: string | number | null;
  minimum_stock?: string | number | null;
  maximum_stock?: string | number | null;
  cost_per_gram?: string | number | null;
  unit_cost?: string | number | null;
  low_stock_alert_g?: string | number | null;
  warehouse?: string | null;
}

export interface MaterialCreate {
  sku?: string | null;
  serial_number?: string | null;

  name: string;
  description?: string | null;

  item_kind?: InventoryItemKind;
  category?: InventoryCategory;
  unit?: string;

  brand?: string | null;
  color?: string | null;

  supplier?: string | null;
  supplier_ref?: number | null;

  purchase_date?: string | null;
  location?: string | null;

  initial_quantity?: number | string | null;
  current_quantity?: number | string | null;

  low_stock_alert?: number | string | null;
  minimum_purchase_quantity?: number | string | null;
  reorder_quantity?: number | string | null;

  purchase_cost?: number | string | null;
  replacement_cost?: number | string | null;

  condition_status?: InventoryConditionStatus;
  claim_status?: string | null;

  notes?: string | null;
  active: boolean;

  /**
   * Campos viejos temporales. La pantalla actual todavía los usa.
   * El servicio los transforma a campos reales antes de enviar.
   */
  material_type?: string | null;
  initial_weight_g?: number | string | null;
  current_weight_g?: number | string | null;
  low_stock_alert_g?: number | string | null;
  current_stock?: number | string | null;
  minimum_stock?: number | string | null;
  maximum_stock?: number | string | null;
  unit_cost?: number | string | null;
}

export interface InventoryMovement {
  id: number;

  inventory: number;
  inventory_name?: string | null;
  inventory_sku?: string | null;
  inventory_category?: string | null;
  inventory_unit?: string | null;

  order?: number | null;
  created_by?: number | null;
  created_by_username?: string | null;

  movement_type: string;
  quantity: string | number;

  unit_cost_snapshot?: string | number | null;
  idempotency_key?: string | null;

  reason?: string | null;

  production_job?: number | null;
  production_job_label?: string | null;
  production_failure?: number | null;
  inventory_batch?: number | null;
  reservation?: number | null;

  notes?: string | null;
  created_at: string;
}

@Injectable({
  providedIn: 'root'
})
export class MaterialsService {
  private apiUrl = environment.apiUrl;

  private productionItemKinds = [
    'material',
    'consumable',
    'packaging',
    'spare_part'
  ];

  constructor(
    private http: HttpClient
  ) {}

  getMaterials(params?: {
    item_kind?: string;
    category?: string;
    active?: boolean;
    condition_status?: string;
    claim_status?: string;
    search?: string;
    ordering?: string;
  }): Observable<Material[]> {
    return this.http.get<Material[]>(
      `${this.apiUrl}/inventory/items/`,
      {
        params: this.buildParams(params)
      }
    );
  }

  getProductionMaterials(): Observable<Material[]> {
    return this.http.get<Material[]>(
      `${this.apiUrl}/inventory/items/production-materials/`
    );
  }

  /**
   * Fallback defensivo por si el backend todavía no tiene
   * /production-materials/ en algún entorno.
   * No usar salvo emergencia.
   */
  getProductionMaterialsFallback(): Observable<Material[]> {
    const params = new HttpParams()
      .set('active', 'true')
      .set('condition_status', 'available');

    return this.http.get<Material[]>(
      `${this.apiUrl}/inventory/items/`,
      { params }
    ).pipe(
      map((items) =>
        items.filter((item) =>
          this.productionItemKinds.includes(item.item_kind)
        )
      )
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
      this.normalizeMaterialPayload(data)
    );
  }

  updateMaterial(id: number, data: Partial<MaterialCreate>): Observable<Material> {
    return this.http.patch<Material>(
      `${this.apiUrl}/inventory/items/${id}/`,
      this.normalizeMaterialPayload(data)
    );
  }

  getMaterialHistory(id: number): Observable<InventoryMovement[]> {
    return this.http.get<InventoryMovement[]>(
      `${this.apiUrl}/inventory/items/${id}/history/`
    );
  }

  private buildParams(params?: Record<string, any>): HttpParams {
    let httpParams = new HttpParams();

    if (!params) {
      return httpParams;
    }

    Object.entries(params).forEach(([key, value]) => {
      if (
        value !== undefined &&
        value !== null &&
        value !== '' &&
        value !== 'all'
      ) {
        httpParams = httpParams.set(key, String(value));
      }
    });

    return httpParams;
  }

  private normalizeMaterialPayload(data: Partial<MaterialCreate>): Partial<MaterialCreate> {
    const payload: Partial<MaterialCreate> = {
      ...data,
    };

    /**
     * Compatibilidad temporal con el formulario viejo.
     * Esto evita mandar campos inexistentes al backend.
     */
    if (!payload.item_kind) {
      payload.item_kind = 'material';
    }

    if (!payload.category) {
      payload.category = this.inferCategoryFromLegacyMaterialType(
        payload.material_type
      );
    }

    if (!payload.unit) {
      payload.unit = this.inferUnitFromCategory(payload.category);
    }

    if (payload.initial_quantity === undefined || payload.initial_quantity === null) {
      payload.initial_quantity =
        payload.initial_weight_g ??
        payload.current_weight_g ??
        payload.current_stock ??
        null;
    }

    if (payload.current_quantity === undefined || payload.current_quantity === null) {
      payload.current_quantity =
        payload.current_weight_g ??
        payload.current_stock ??
        payload.initial_quantity ??
        null;
    }

    if (payload.low_stock_alert === undefined || payload.low_stock_alert === null) {
      payload.low_stock_alert =
        payload.low_stock_alert_g ??
        payload.minimum_stock ??
        null;
    }

    if (!payload.condition_status) {
      payload.condition_status = 'available';
    }

    delete payload.material_type;
    delete payload.initial_weight_g;
    delete payload.current_weight_g;
    delete payload.low_stock_alert_g;
    delete payload.current_stock;
    delete payload.minimum_stock;
    delete payload.maximum_stock;
    delete payload.unit_cost;

    return payload;
  }

  private inferCategoryFromLegacyMaterialType(
    materialType?: string | null
  ): InventoryCategory {
    const value = (materialType || '').toLowerCase();

    if (
      value === 'pla' ||
      value === 'pla+' ||
      value === 'petg' ||
      value === 'abs' ||
      value === 'asa' ||
      value === 'tpu'
    ) {
      return 'filament';
    }

    if (
      value === 'resin' ||
      value === 'resina'
    ) {
      return 'resin';
    }

    return 'filament';
  }

  private inferUnitFromCategory(
    category?: string | null
  ): string {
    if (category === 'resin' || category === 'chemical' || category === 'paint') {
      return 'ml';
    }

    if (
      category === 'tool' ||
      category === 'spare_part' ||
      category === 'hardware' ||
      category === 'packaging' ||
      category === 'accessory'
    ) {
      return 'unit';
    }

    return 'g';
  }
}