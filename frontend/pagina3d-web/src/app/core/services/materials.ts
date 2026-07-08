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

export type InventoryMovementType =
  | 'entry'
  | 'consumption'
  | 'adjustment'
  | 'loss'
  | 'damage'
  | 'loan'
  | 'return'
  | 'claim'
  | 'refund'
  | 'transfer'
  | 'reservation'
  | 'release'
  | string;

export interface PaginatedResponse<T> {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results: T[];
}

export type ApiListResponse<T> = T[] | PaginatedResponse<T>;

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

  /** Campos legacy mantenidos para no romper pantallas viejas. */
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
  image?: File | string | null;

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

  useful_life_quantity?: number | string | null;
  useful_life_unit?: string | null;
  used_life_quantity?: number | string | null;

  notes?: string | null;
  active: boolean;

  /** Campos legacy temporales. */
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

  movement_type: InventoryMovementType;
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

export interface CreateMovementPayload {
  inventory: number;
  movement_type: InventoryMovementType;
  quantity: string | number;
  reason?: string | null;
  notes?: string | null;
  idempotency_key?: string | null;
}

export interface InventoryReservation {
  id: number;
  inventory: number;
  inventory_name?: string | null;
  inventory_sku?: string | null;
  inventory_unit?: string | null;
  order?: number | null;
  production_job?: number | null;
  quantity_reserved: string | number;
  quantity_consumed: string | number;
  quantity_released: string | number;
  open_quantity?: string | number;
  status: string;
  reserved_at: string;
  consumed_at?: string | null;
  released_at?: string | null;
  notes?: string | null;
}

export interface InventoryBatch {
  id: number;
  inventory: number;
  inventory_name?: string | null;
  inventory_sku?: string | null;
  inventory_unit?: string | null;
  supplier?: number | null;
  supplier_name?: string | null;
  supplier_catalog_item?: number | null;
  supplier_catalog_item_name?: string | null;
  purchase_date?: string | null;
  quantity: string | number;
  unit_cost: string | number;
  total_cost: string | number;
  lot_code?: string | null;
  invoice_number?: string | null;
  receipt_file?: string | null;
  notes?: string | null;
  created_at: string;
}


export interface Supplier {
  id: number;
  company?: number | null;
  name: string;
  cuit?: string | null;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface SupplierCreate {
  name: string;
  cuit?: string | null;
  contact_name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  active: boolean;
}

export interface ServiceCatalog {
  id: number;
  company?: number | null;
  name: string;
  category: string;
  description?: string | null;
  base_price: string | number;
  hourly_price: string | number;
  internal_cost: string | number;
  estimated_minutes: number;
  visible_in_quotes: boolean;
  visible_in_ecommerce: boolean;
  active: boolean;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ServiceCatalogCreate {
  name: string;
  category: string;
  description?: string | null;
  base_price?: string | number;
  hourly_price?: string | number;
  internal_cost?: string | number;
  estimated_minutes?: number;
  visible_in_quotes?: boolean;
  visible_in_ecommerce?: boolean;
  active: boolean;
  notes?: string | null;
}


export interface ProductImage {
  id: number;
  product: number;
  product_name?: string | null;
  image: string;
  alt_text?: string | null;
  is_main: boolean;
  visible_in_ecommerce: boolean;
  position: number;
  created_at?: string;
}

export interface ProductImageCreate {
  product: number;
  image: File;
  alt_text?: string | null;
  is_main?: boolean;
  visible_in_ecommerce?: boolean;
  position?: number;
}

export interface Product {
  id: number;
  company?: number | null;
  name: string;
  public_name?: string | null;
  display_name?: string | null;
  sku?: string | null;
  slug?: string | null;
  category?: string | null;
  internal_description?: string | null;
  public_description?: string | null;
  main_image?: string | null;
  images?: ProductImage[];
  active: boolean;
  visible_in_ecommerce: boolean;
  ecommerce_status: string;
  ecommerce_featured?: boolean;
  base_sale_price: string | number;
  ecommerce_price?: string | number;
  wholesale_price?: string | number;
  reseller_price?: string | number;
  estimated_cost?: string | number;
  estimated_margin_percent?: string | number;
  production_mode?: string;
  made_to_order?: boolean;
  stock_managed?: boolean;
  current_stock?: string | number;
  reserved_stock?: string | number;
  available_stock?: string | number;
  minimum_stock?: string | number;
  estimated_weight_g?: string | number;
  estimated_print_time_minutes?: number;
  estimated_postprocess_minutes?: number;
  requires_design?: boolean;
  requires_postprocess?: boolean;
  requires_assembly?: boolean;
  requires_painting?: boolean;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ProductCreate {
  name: string;
  public_name?: string | null;
  sku?: string | null;
  slug?: string | null;
  category?: string | null;
  internal_description?: string | null;
  public_description?: string | null;
  main_image?: File | string | null;
  active: boolean;
  visible_in_ecommerce?: boolean;
  ecommerce_status?: string;
  ecommerce_featured?: boolean;
  base_sale_price?: string | number;
  ecommerce_price?: string | number;
  wholesale_price?: string | number;
  reseller_price?: string | number;
  estimated_cost?: string | number;
  production_mode?: string;
  made_to_order?: boolean;
  stock_managed?: boolean;
  minimum_stock?: string | number;
  estimated_weight_g?: string | number;
  estimated_print_time_minutes?: number;
  estimated_postprocess_minutes?: number;
  requires_design?: boolean;
  requires_postprocess?: boolean;
  requires_assembly?: boolean;
  requires_painting?: boolean;
  notes?: string | null;
}

export interface ProductVariant {
  id: number;
  product: number;
  product_name?: string | null;
  name: string;
  sku?: string | null;
  image?: string | null;
  base_sale_price?: string | number;
  ecommerce_price?: string | number;
  wholesale_price?: string | number;
  reseller_price?: string | number;
  estimated_cost?: string | number;
  estimated_weight_g?: string | number;
  estimated_print_time_minutes?: number;
  stock_managed?: boolean;
  current_stock?: string | number;
  reserved_stock?: string | number;
  available_stock?: string | number;
  active: boolean;
  visible_in_ecommerce?: boolean;
  position?: number;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ProductVariantCreate {
  product: number | null;
  name: string;
  sku?: string | null;
  image?: File | string | null;
  base_sale_price?: string | number;
  ecommerce_price?: string | number;
  wholesale_price?: string | number;
  reseller_price?: string | number;
  estimated_cost?: string | number;
  estimated_weight_g?: string | number;
  estimated_print_time_minutes?: number;
  stock_managed?: boolean;
  active: boolean;
  visible_in_ecommerce?: boolean;
  position?: number;
  notes?: string | null;
}

export interface ProductBOM {
  id: number;
  product: number;
  product_name?: string | null;
  variant?: number | null;
  variant_name?: string | null;
  name: string;
  version: string;
  is_default: boolean;
  estimated_print_time_minutes: number;
  estimated_postprocess_minutes: number;
  waste_percent?: string | number;
  active: boolean;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ProductBOMCreate {
  product: number | null;
  variant?: number | null;
  name: string;
  version: string;
  is_default: boolean;
  estimated_print_time_minutes?: number;
  estimated_postprocess_minutes?: number;
  waste_percent?: string | number;
  active: boolean;
  notes?: string | null;
}

export interface ProductBOMItem {
  id: number;
  bom: number;
  bom_name?: string | null;
  product_name?: string | null;
  variant_name?: string | null;
  inventory?: number | null;
  inventory_name?: string | null;
  inventory_sku?: string | null;
  service?: number | null;
  service_name?: string | null;
  custom_name?: string | null;
  quantity: string | number;
  unit: string;
  waste_percent?: string | number;
  estimated_cost?: string | number;
  required: boolean;
  replaceable: boolean;
  notes?: string | null;
}

export interface ProductBOMItemCreate {
  bom: number;
  inventory?: number | null;
  service?: number | null;
  custom_name?: string | null;
  quantity: string | number;
  unit: string;
  waste_percent?: string | number;
  required?: boolean;
  replaceable?: boolean;
  notes?: string | null;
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
    return this.http
      .get<ApiListResponse<Material>>(
        `${this.apiUrl}/inventory/items/`,
        { params: this.buildParams(params) }
      )
      .pipe(map((response) => this.normalizeList<Material>(response)));
  }

  getProductionMaterials(): Observable<Material[]> {
    return this.http
      .get<ApiListResponse<Material>>(
        `${this.apiUrl}/inventory/items/production-materials/`
      )
      .pipe(map((response) => this.normalizeList<Material>(response)));
  }

  /** Fallback defensivo por si production-materials no existe en algún entorno. */
  getProductionMaterialsFallback(): Observable<Material[]> {
    const params = new HttpParams()
      .set('active', 'true')
      .set('condition_status', 'available');

    return this.http
      .get<ApiListResponse<Material>>(
        `${this.apiUrl}/inventory/items/`,
        { params }
      )
      .pipe(
        map((response) => this.normalizeList<Material>(response)),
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
    return this.http
      .get<ApiListResponse<Material>>(
        `${this.apiUrl}/inventory/items/reorder/`
      )
      .pipe(map((response) => this.normalizeList<Material>(response)));
  }

  getMonthlyConsumption(): Observable<any[]> {
    return this.http
      .get<ApiListResponse<any>>(
        `${this.apiUrl}/inventory/items/monthly-consumption/`
      )
      .pipe(map((response) => this.normalizeList<any>(response)));
  }

  getMovements(params?: {
    movement_type?: string;
    inventory?: number | string;
    order?: number | string;
    production_job?: number | string;
    reservation?: number | string;
    ordering?: string;
  }): Observable<InventoryMovement[]> {
    return this.http
      .get<ApiListResponse<InventoryMovement>>(
        `${this.apiUrl}/inventory/movements/`,
        { params: this.buildParams(params) }
      )
      .pipe(map((response) => this.normalizeList<InventoryMovement>(response)));
  }

  createMovement(payload: CreateMovementPayload): Observable<InventoryMovement | { success: boolean; movement: InventoryMovement }> {
    return this.http.post<InventoryMovement | { success: boolean; movement: InventoryMovement }>(
      `${this.apiUrl}/inventory/movements/`,
      payload
    );
  }

  getReservations(params?: {
    inventory?: number | string;
    order?: number | string;
    production_job?: number | string;
    status?: string;
    ordering?: string;
  }): Observable<InventoryReservation[]> {
    return this.http
      .get<ApiListResponse<InventoryReservation>>(
        `${this.apiUrl}/inventory/reservations/`,
        { params: this.buildParams(params) }
      )
      .pipe(map((response) => this.normalizeList<InventoryReservation>(response)));
  }

  getBatches(params?: {
    inventory?: number | string;
    supplier?: number | string;
    supplier_catalog_item?: number | string;
    ordering?: string;
  }): Observable<InventoryBatch[]> {
    return this.http
      .get<ApiListResponse<InventoryBatch>>(
        `${this.apiUrl}/inventory/batches/`,
        { params: this.buildParams(params) }
      )
      .pipe(map((response) => this.normalizeList<InventoryBatch>(response)));
  }

  createMaterial(data: MaterialCreate): Observable<Material> {
    const payload = this.normalizeMaterialPayload(data);

    return this.http.post<Material>(
      `${this.apiUrl}/inventory/items/`,
      this.shouldSendAsFormData(payload) ? this.toFormData(payload) : payload
    );
  }

  updateMaterial(id: number, data: Partial<MaterialCreate>): Observable<Material> {
    const payload = this.normalizeMaterialPayload(data);

    return this.http.patch<Material>(
      `${this.apiUrl}/inventory/items/${id}/`,
      this.shouldSendAsFormData(payload) ? this.toFormData(payload) : payload
    );
  }

  getMaterialHistory(id: number): Observable<InventoryMovement[]> {
    return this.http
      .get<ApiListResponse<InventoryMovement>>(
        `${this.apiUrl}/inventory/items/${id}/history/`
      )
      .pipe(map((response) => this.normalizeList<InventoryMovement>(response)));
  }

  getMaterialReservations(id: number): Observable<InventoryReservation[]> {
    return this.http
      .get<ApiListResponse<InventoryReservation>>(
        `${this.apiUrl}/inventory/items/${id}/reservations/`
      )
      .pipe(map((response) => this.normalizeList<InventoryReservation>(response)));
  }

  getMaterialBatches(id: number): Observable<InventoryBatch[]> {
    return this.http
      .get<ApiListResponse<InventoryBatch>>(
        `${this.apiUrl}/inventory/items/${id}/batches/`
      )
      .pipe(map((response) => this.normalizeList<InventoryBatch>(response)));
  }


  getProducts(params?: Record<string, any>): Observable<Product[]> {
    return this.http
      .get<ApiListResponse<Product>>(
        `${this.apiUrl}/inventory/products/`,
        { params: this.buildParams(params) }
      )
      .pipe(map((response) => this.normalizeList<Product>(response)));
  }

  getProduct(id: number): Observable<Product> {
    return this.http.get<Product>(`${this.apiUrl}/inventory/products/${id}/`);
  }

  createProductImage(data: ProductImageCreate): Observable<ProductImage> {
    const formData = new FormData();
    formData.append('product', String(data.product));
    formData.append('image', data.image);

    if (data.alt_text) {
      formData.append('alt_text', data.alt_text);
    }

    if (data.is_main !== undefined) {
      formData.append('is_main', String(data.is_main));
    }

    if (data.visible_in_ecommerce !== undefined) {
      formData.append('visible_in_ecommerce', String(data.visible_in_ecommerce));
    }

    if (data.position !== undefined && data.position !== null) {
      formData.append('position', String(data.position));
    }

    return this.http.post<ProductImage>(`${this.apiUrl}/inventory/product-images/`, formData);
  }

  updateProductImage(id: number, data: Partial<Omit<ProductImageCreate, 'image'> & { image?: File | null }>): Observable<ProductImage> {
    const formData = new FormData();

    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        formData.append(key, value instanceof File ? value : String(value));
      }
    });

    return this.http.patch<ProductImage>(`${this.apiUrl}/inventory/product-images/${id}/`, formData);
  }

  deleteProductImage(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/inventory/product-images/${id}/`);
  }

  createProduct(data: ProductCreate): Observable<Product> {
    const payload = this.cleanPayload(data);

    return this.http.post<Product>(
      `${this.apiUrl}/inventory/products/`,
      this.shouldSendAsFormData(payload) ? this.toFormData(payload) : payload
    );
  }


  updateProduct(id: number, data: Partial<ProductCreate>): Observable<Product> {
    const payload = this.cleanPayload(data);

    return this.http.patch<Product>(
      `${this.apiUrl}/inventory/products/${id}/`,
      this.shouldSendAsFormData(payload) ? this.toFormData(payload) : payload
    );
  }

  getProductVariants(params?: Record<string, any>): Observable<ProductVariant[]> {
    return this.http
      .get<ApiListResponse<ProductVariant>>(
        `${this.apiUrl}/inventory/product-variants/`,
        { params: this.buildParams(params) }
      )
      .pipe(map((response) => this.normalizeList<ProductVariant>(response)));
  }

  createProductVariant(data: ProductVariantCreate): Observable<ProductVariant> {
    const payload = this.cleanPayload(data);

    return this.http.post<ProductVariant>(
      `${this.apiUrl}/inventory/product-variants/`,
      this.shouldSendAsFormData(payload) ? this.toFormData(payload) : payload
    );
  }


  updateProductVariant(id: number, data: Partial<ProductVariantCreate>): Observable<ProductVariant> {
    const payload = this.cleanPayload(data);

    return this.http.patch<ProductVariant>(
      `${this.apiUrl}/inventory/product-variants/${id}/`,
      this.shouldSendAsFormData(payload) ? this.toFormData(payload) : payload
    );
  }

  getProductBoms(params?: Record<string, any>): Observable<ProductBOM[]> {
    return this.http
      .get<ApiListResponse<ProductBOM>>(
        `${this.apiUrl}/inventory/product-boms/`,
        { params: this.buildParams(params) }
      )
      .pipe(map((response) => this.normalizeList<ProductBOM>(response)));
  }

  createProductBom(data: ProductBOMCreate): Observable<ProductBOM> {
    return this.http.post<ProductBOM>(
      `${this.apiUrl}/inventory/product-boms/`,
      this.cleanPayload(data)
    );
  }


  updateProductBom(id: number, data: Partial<ProductBOMCreate>): Observable<ProductBOM> {
    return this.http.patch<ProductBOM>(
      `${this.apiUrl}/inventory/product-boms/${id}/`,
      this.cleanPayload(data)
    );
  }

  getProductBomItems(params?: Record<string, any>): Observable<ProductBOMItem[]> {
    return this.http
      .get<ApiListResponse<ProductBOMItem>>(
        `${this.apiUrl}/inventory/product-bom-items/`,
        { params: this.buildParams(params) }
      )
      .pipe(map((response) => this.normalizeList<ProductBOMItem>(response)));
  }

  createProductBomItem(data: ProductBOMItemCreate): Observable<ProductBOMItem> {
    return this.http.post<ProductBOMItem>(
      `${this.apiUrl}/inventory/product-bom-items/`,
      this.cleanPayload(data)
    );
  }

  updateProductBomItem(id: number, data: Partial<ProductBOMItemCreate>): Observable<ProductBOMItem> {
    return this.http.patch<ProductBOMItem>(
      `${this.apiUrl}/inventory/product-bom-items/${id}/`,
      this.cleanPayload(data)
    );
  }

  deleteProductBomItem(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/inventory/product-bom-items/${id}/`
    );
  }

  getServices(params?: Record<string, any>): Observable<ServiceCatalog[]> {
    return this.http
      .get<ApiListResponse<ServiceCatalog>>(
        `${this.apiUrl}/inventory/services/`,
        { params: this.buildParams(params) }
      )
      .pipe(map((response) => this.normalizeList<ServiceCatalog>(response)));
  }

  createService(data: ServiceCatalogCreate): Observable<ServiceCatalog> {
    return this.http.post<ServiceCatalog>(
      `${this.apiUrl}/inventory/services/`,
      this.cleanPayload(data)
    );
  }


  updateService(id: number, data: Partial<ServiceCatalogCreate>): Observable<ServiceCatalog> {
    return this.http.patch<ServiceCatalog>(
      `${this.apiUrl}/inventory/services/${id}/`,
      this.cleanPayload(data)
    );
  }

  getSuppliers(params?: Record<string, any>): Observable<Supplier[]> {
    return this.http
      .get<ApiListResponse<Supplier>>(
        `${this.apiUrl}/inventory/suppliers/`,
        { params: this.buildParams(params) }
      )
      .pipe(map((response) => this.normalizeList<Supplier>(response)));
  }

  createSupplier(data: SupplierCreate): Observable<Supplier> {
    return this.http.post<Supplier>(
      `${this.apiUrl}/inventory/suppliers/`,
      this.cleanPayload(data)
    );
  }


  updateSupplier(id: number, data: Partial<SupplierCreate>): Observable<Supplier> {
    return this.http.patch<Supplier>(
      `${this.apiUrl}/inventory/suppliers/${id}/`,
      this.cleanPayload(data)
    );
  }

  private cleanPayload(data: any): any {
    const payload: any = {};

    Object.entries(data || {}).forEach(([key, value]) => {
      if (value === undefined || value === '') {
        return;
      }

      payload[key] = value;
    });

    return payload;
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

  private normalizeList<T>(value: ApiListResponse<T> | T[] | { results?: T[] } | null | undefined): T[] {
    if (Array.isArray(value)) {
      return value;
    }

    if (value?.results && Array.isArray(value.results)) {
      return value.results;
    }

    return [];
  }

  private normalizeMaterialPayload(data: Partial<MaterialCreate>): Partial<MaterialCreate> {
    const payload: Partial<MaterialCreate> = {
      ...data,
    };

    /** Compatibilidad temporal con el formulario viejo. */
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

    if (payload.initial_quantity === undefined || payload.initial_quantity === null || payload.initial_quantity === '') {
      payload.initial_quantity =
        payload.initial_weight_g ??
        payload.current_weight_g ??
        payload.current_stock ??
        null;
    }

    if (payload.current_quantity === undefined || payload.current_quantity === null || payload.current_quantity === '') {
      payload.current_quantity =
        payload.current_weight_g ??
        payload.current_stock ??
        payload.initial_quantity ??
        null;
    }

    if (payload.low_stock_alert === undefined || payload.low_stock_alert === null || payload.low_stock_alert === '') {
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

  private shouldSendAsFormData(payload: Partial<MaterialCreate>): boolean {
    return Object.values(payload).some((value) => this.isFileValue(value));
  }

  private isFileValue(value: unknown): value is File {
    return typeof File !== 'undefined' && value instanceof File;
  }

  private toFormData(payload: Partial<MaterialCreate>): FormData {
    const formData = new FormData();

    Object.entries(payload).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') {
        return;
      }

      if (this.isFileValue(value)) {
        formData.append(key, value);
        return;
      }

      formData.append(key, String(value));
    });

    return formData;
  }
}
