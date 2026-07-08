import { Component, OnInit, ChangeDetectorRef, NgZone } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { catchError, forkJoin, of } from 'rxjs';

import { FormLayout } from '../../layout/form-layout/form-layout';
import { environment } from '../../../environments/environment';

import {
  ClientsService,
  Client
} from '../../core/services/clients';

import {
  MaterialsService,
  Material
} from '../../core/services/materials';

import {
  PrintersService,
  Printer
} from '../../core/services/printers';

import {
  QuotesService,
  CreateQuotePayload
} from '../../core/services/quotes';

type DocumentType = 'quote' | 'order';

type CommercialLineKind =
  | 'catalog_product'
  | 'printed_model'
  | 'service'
  | 'material_item';

type LineType = 'product' | 'service';
type DiscountType = 'amount' | 'percent';
type PricingMethod = 'margin' | 'multiplier' | 'manual';

interface CommercialItem {
  kind: CommercialLineKind;
  type: LineType;

  name: string;
  visibleDescription: string;
  internalDescription: string;

  sku: string;

  catalogProductId: number | null;
  fileId: number | null;

  materialId: number | null;
  material: string;
  materialCategory: string;
  brand: string;
  color: string;
  colorMode: 'required' | 'optional' | 'none';

  printerId: number | null;

  quantity: number;
  unitPrice: number;

  weightG: number;
  printTimeH: number;
  laborTimeH: number;

  requiresProduction: boolean;
  requiresDesign: boolean;
  requiresPostprocess: boolean;

  clientVisible: boolean;
  internalNotes: string;
}

interface AttachedFile {
  name: string;
  size: number;
  type: string;
  previewUrl?: string;
  file?: File;
}

interface DocumentHistoryItem {
  title: string;
  user: string;
  date: string;
}

interface SellerOption {
  id: number;
  name: string;
}

interface PaginatedResponse<T> {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results: T[];
}

type ApiListResponse<T> = T[] | PaginatedResponse<T>;

interface CatalogProduct {
  id: number;
  name?: string;
  public_name?: string;
  sku?: string;
  base_sale_price?: string | number | null;
  sale_price?: string | number | null;
  ecommerce_price?: string | number | null;
  display_price?: string | number | null;
  estimated_cost?: string | number | null;
  estimated_weight_g?: string | number | null;
  estimated_time_h?: string | number | null;
  estimated_print_time_h?: string | number | null;
  print_time_h?: string | number | null;
  active?: boolean;
  made_to_order?: boolean;
  requires_production?: boolean;
  type?: string;
  product_type?: string;
  item_type?: string;
  visible_in_ecommerce?: boolean;
  main_image?: string | null;
  image?: string | null;
  thumbnail?: string | null;
}

@Component({
  selector: 'app-commercial-create',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    FormLayout
  ],
  templateUrl: './commercial-create.html',
  styleUrl: './commercial-create.scss'
})
export class CommercialCreate implements OnInit {
  clients: Client[] = [];
  dbMaterials: Material[] = [];
  printers: Printer[] = [];

  sellers: SellerOption[] = [
    { id: 1, name: 'Administrador' }
  ];

  loadingData = true;
  saving = false;
  formError = '';
  successMessage = '';

  documentType: DocumentType = 'quote';

  documentNumber = 'Automático';
  currency = 'ARS';

  selectedClientId: number | null = null;
  selectedPrinterId: number | null = null;
  selectedSellerId: number | null = 1;

  clientName = '';
  contactName = '';
  email = '';
  phone = '';

  documentDate = this.getTodayDate();
  validDays = '15';
  deliveryDate = this.getTodayDate();
  paymentCondition = 'cash';
  reference = '';
  seller = 'Administrador';
  project = '';

  priority = 'normal';
  paidAmount = 0;
  depositRequired = 0;

  pricingMethod: PricingMethod = 'multiplier';
  marginPercent = 0;
  multiplierPreset = 'normal';
  costMultiplier = 5;
  manualPrice = 0;

  discountType: DiscountType = 'percent';
  discountValue = 0;
  taxRate = 0;

  notes =
    'Los colores son referenciales.\nEl plazo de entrega puede variar según disponibilidad.\nConsultar por otras terminaciones.';

  internalNotes = '';

  fallbackMaterials = [
    'PLA',
    'PETG',
    'ABS',
    'ASA',
    'TPU',
    'Resina',
    'Madera',
    'MDF',
    'Acrílico',
    'Metal',
    'Electrónica',
    'Otro'
  ];

  fallbackColors = [
    'Negro',
    'Blanco',
    'Gris',
    'Rojo',
    'Azul',
    'Verde',
    'Amarillo',
    'Naranja',
    'Rosa',
    'Violeta',
    'Marrón',
    'Transparente',
    'Natural',
    'Dorado',
    'Plateado',
    'Cobre',
    'Multicolor',
    'No aplica'
  ];

  colors = this.fallbackColors;

  catalogProducts: CatalogProduct[] = [];

  serviceOptions = [
    'Diseño 3D personalizado',
    'Reparación de archivo',
    'Postprocesado',
    'Pintura',
    'Asesoramiento',
    'Escaneo / relevamiento',
    'Otro servicio'
  ];

  items: CommercialItem[] = [
    this.createPrintedModelItem()
  ];

  attachedFiles: AttachedFile[] = [];

  documentHistory: DocumentHistoryItem[] = [
    {
      title: 'Documento iniciado',
      user: 'Por Administrador',
      date: this.getNowLabel()
    }
  ];

  constructor(
    private clientsService: ClientsService,
    private materialsService: MaterialsService,
    private printersService: PrintersService,
    private quotesService: QuotesService,
    private http: HttpClient,
    private route: ActivatedRoute,
    private location: Location,
    private zone: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const type = this.route.snapshot.queryParamMap.get('type');

    if (type === 'order') {
      this.setDocumentType('order');
    } else {
      this.setDocumentType('quote');
    }

    this.loadInitialData();
  }

  goBack(): void {
    this.location.back();
  }

  loadInitialData(): void {
    this.loadingData = true;
    this.formError = '';

    forkJoin({
      clients: this.clientsService.getClients(),
      materials: this.materialsService.getMaterials(),
      printers: this.printersService.getPrinters(),
      catalogProducts: this.loadCatalogProducts()
    }).subscribe({
      next: ({ clients, materials, printers, catalogProducts }) => {
        this.zone.run(() => {
          this.clients = clients;
          this.dbMaterials = materials.filter((material: any) => material.active);
          this.printers = printers.filter((printer: any) => printer.active);
          this.catalogProducts = this.normalizeList<CatalogProduct>(catalogProducts).filter((product: CatalogProduct) => product.active !== false);

          if (this.clients.length > 0 && !this.selectedClientId) {
            this.selectedClientId = this.clients[0].id;
            this.onClientChange();
          }

          if (this.printers.length > 0 && !this.selectedPrinterId) {
            this.selectedPrinterId = this.printers[0].id;
          }

          this.items.forEach(item => {
            if (!item.printerId) {
              item.printerId = this.selectedPrinterId;
            }
          });

          this.loadingData = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: unknown) => {
        this.zone.run(() => {
          console.error('Error cargando datos comerciales:', error);
          this.formError = 'No se pudieron cargar los datos iniciales.';
          this.loadingData = false;
          this.cdr.detectChanges();
        });
      }
    });
  }

  private loadCatalogProducts() {
    return this.http.get<ApiListResponse<CatalogProduct>>(
      `${environment.apiUrl}/inventory/products/`
    ).pipe(
      catchError((error: unknown) => {
        console.error('Error cargando productos de catálogo:', error);
        return of([] as CatalogProduct[]);
      })
    );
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

  setDocumentType(type: DocumentType): void {
    this.documentType = type;

    this.documentNumber = 'Automático';
    this.reference = '';

    if (type === 'quote') {
      this.paidAmount = 0;
    }
  }

  onClientChange(): void {
    const client = this.clients.find(item => item.id === Number(this.selectedClientId));

    if (!client) return;

    this.clientName = this.getClientName(client);
    this.contactName = this.getClientName(client);
    this.email = this.getClientEmail(client);
    this.phone = this.getClientPhone(client);

    const defaultSaleType = (client as any).default_sale_type;
    const priceListType = (client as any).price_list_type;

    if (defaultSaleType) {
      this.paymentCondition = defaultSaleType;
    }

    if (priceListType === 'reseller') {
      this.pricingMethod = 'multiplier';
      this.multiplierPreset = 'wholesale';
      this.costMultiplier = 3;
    }
  }

  onSellerChange(): void {
    const selected = this.sellers.find(seller => seller.id === Number(this.selectedSellerId));
    this.seller = selected?.name || '';
  }

  getClientName(client: Client): string {
    const businessName = (client as any).business_name;
    const firstName = (client as any).first_name || '';
    const lastName = (client as any).last_name || '';

    return businessName || `${firstName} ${lastName}`.trim() || 'Cliente sin nombre';
  }

  getClientEmail(client: Client): string {
    return String((client as any).email || '');
  }

  getClientPhone(client: Client): string {
    return String((client as any).phone || (client as any).telephone || '');
  }

  addCatalogProduct(): void {
    this.items.push(this.createCatalogProductItem());
  }

  addPrintedModel(): void {
    this.items.push(this.createPrintedModelItem());
  }

  addMaterialItem(): void {
    this.items.push(this.createMaterialItem());
  }

  addService(): void {
    this.items.push(this.createServiceItem());
  }

  addProduct(): void {
    this.addPrintedModel();
  }

  addItem(): void {
    this.addPrintedModel();
  }

  removeItem(index: number): void {
    this.items.splice(index, 1);
  }

  onItemKindChange(item: CommercialItem): void {
    if (item.kind === 'service') {
      item.type = 'service';
      item.materialId = null;
      item.material = 'Servicio';
      item.materialCategory = 'service';
      item.brand = '';
      item.color = 'No aplica';
      item.colorMode = 'none';
      item.printerId = null;
      item.weightG = 0;
      item.printTimeH = 0;
      item.requiresProduction = false;
      return;
    }

    item.type = 'product';

    if (item.kind === 'printed_model') {
      item.requiresProduction = true;
      item.printerId = item.printerId || this.selectedPrinterId;
      item.colorMode = 'required';
    }

    if (item.kind === 'catalog_product') {
      item.requiresProduction = false;
      item.colorMode = 'optional';
    }

    if (item.kind === 'material_item') {
      item.requiresProduction = false;
      item.colorMode = 'optional';
    }
  }

  onCatalogProductChange(item: CommercialItem): void {
    const product = this.getCatalogProductById(item.catalogProductId);

    if (!product) return;

    item.name = this.getCatalogProductName(product);
    item.sku = this.getCatalogProductSku(product);
    item.unitPrice = this.getCatalogProductPrice(product);
    item.weightG = this.getCatalogProductWeight(product);
    item.printTimeH = this.getCatalogProductPrintTime(product);
    item.requiresProduction = this.catalogProductRequiresProduction(product);

    if (item.requiresProduction) {
      item.printerId = item.printerId || this.selectedPrinterId;
      item.colorMode = 'optional';
    }
  }

  getCatalogProductOptions(): CatalogProduct[] {
    return this.catalogProducts.filter((product: CatalogProduct) => product.active !== false);
  }

  getCatalogProductById(id: number | null): CatalogProduct | null {
    if (!id) return null;

    return this.catalogProducts.find((product: CatalogProduct) => product.id === Number(id)) || null;
  }

  getCatalogProductName(product: CatalogProduct | null): string {
    if (!product) return 'Producto de catálogo';

    return String(product.public_name || product.name || 'Producto de catálogo');
  }

  getCatalogProductSku(product: CatalogProduct | null): string {
    if (!product) return '';

    return String(product.sku || '');
  }

  getCatalogProductPrice(product: CatalogProduct | null): number {
    if (!product) return 0;

    return this.firstPositiveNumber([
      product.display_price,
      product.base_sale_price,
      product.sale_price,
      product.ecommerce_price
    ]);
  }

  getCatalogProductWeight(product: CatalogProduct | null): number {
    if (!product) return 0;

    return this.firstPositiveNumber([
      product.estimated_weight_g
    ]);
  }

  getCatalogProductPrintTime(product: CatalogProduct | null): number {
    if (!product) return 0;

    return this.firstPositiveNumber([
      product.estimated_time_h,
      product.estimated_print_time_h,
      product.print_time_h
    ]);
  }

  catalogProductRequiresProduction(product: CatalogProduct | null): boolean {
    if (!product) return false;

    const rawType = String(product.item_type || product.product_type || product.type || '').toLowerCase();

    return !!product.made_to_order ||
      !!product.requires_production ||
      rawType.includes('printed') ||
      rawType.includes('print') ||
      rawType.includes('impreso');
  }

  getCatalogProductImage(product: CatalogProduct | null): string {
    if (!product) return '';

    return String(product.main_image || product.image || product.thumbnail || '');
  }

  getSelectedCatalogProduct(item: CommercialItem): CatalogProduct | null {
    return this.getCatalogProductById(item.catalogProductId);
  }

  getCatalogProductSecondaryLabel(product: CatalogProduct | null): string {
    if (!product) return '';

    const parts = [
      this.getCatalogProductSku(product),
      this.catalogProductRequiresProduction(product) ? 'requiere producción' : 'producto terminado',
      this.getCatalogProductPrice(product) > 0 ? this.money(this.getCatalogProductPrice(product)) : ''
    ].filter(Boolean);

    return parts.join(' · ');
  }

  onItemMaterialChange(item: CommercialItem): void {
    const material = this.getMaterialById(item.materialId);

    if (!material) {
      item.material = '';
      item.materialCategory = '';
      item.brand = '';
      item.color = 'No aplica';
      item.colorMode = 'none';
      return;
    }

    item.material = this.getMaterialPublicName(material);
    item.materialCategory = this.getMaterialCategory(material);
    item.brand = this.getMaterialBrand(material);

    item.colorMode = this.materialSupportsColor(material)
      ? 'required'
      : 'none';

    if (item.colorMode === 'none') {
      item.color = 'No aplica';
    } else {
      const availableColors = this.getColorsForMaterial(item);

      if (!availableColors.includes(item.color)) {
        item.color = availableColors[0] || 'No aplica';
      }
    }
  }

  getMaterialOptions(): string[] {
    const fromDb = this.dbMaterials
      .map((material: any) => {
        const name = material.name || '';
        const type = material.material_type || material.category || '';
        const color = material.color || '';

        return `${name} ${type} ${color}`.trim();
      })
      .filter(Boolean);

    return Array.from(
      new Set([
        ...fromDb,
        ...this.fallbackMaterials
      ])
    );
  }

  getProductMaterialOptions(): Material[] {
    return this.dbMaterials.filter((material: any) => {
      const category = this.getMaterialCategory(material);
      const itemKind = material.item_kind || '';

      return (
        itemKind === 'consumable' &&
        [
          'filament',
          'resin',
          'material',
          'packaging',
          'other'
        ].includes(category)
      );
    });
  }

  getPrintedModelMaterialOptions(): Material[] {
    return this.dbMaterials.filter((material: any) => {
      const category = this.getMaterialCategory(material);
      const itemKind = material.item_kind || '';

      return (
        itemKind === 'consumable' &&
        ['filament', 'resin'].includes(category)
      );
    });
  }

  getMaterialOptionsForItem(item: CommercialItem): Material[] {
    if (item.kind === 'printed_model') {
      return this.getPrintedModelMaterialOptions();
    }

    if (item.kind === 'material_item') {
      return this.getProductMaterialOptions();
    }

    return [];
  }

  getBrandsForMaterial(item: CommercialItem): string[] {
    if (!item.materialId) return [];

    const selected = this.getMaterialById(item.materialId);
    if (!selected) return [];

    const selectedPublicName = this.getMaterialPublicName(selected);
    const selectedCategory = this.getMaterialCategory(selected);

    return Array.from(
      new Set(
        this.dbMaterials
          .filter((material: any) =>
            this.getMaterialPublicName(material) === selectedPublicName &&
            this.getMaterialCategory(material) === selectedCategory
          )
          .map((material: any) => this.getMaterialBrand(material))
          .filter(Boolean)
      )
    );
  }

  getColorsForMaterial(item: CommercialItem): string[] {
    if (!item.materialId) return this.fallbackColors;

    const selected = this.getMaterialById(item.materialId);
    if (!selected || !this.materialSupportsColor(selected)) {
      return ['No aplica'];
    }

    const selectedPublicName = this.getMaterialPublicName(selected);
    const selectedCategory = this.getMaterialCategory(selected);
    const selectedBrand = item.brand;

    const colors = this.dbMaterials
      .filter((material: any) => {
        const sameMaterial =
          this.getMaterialPublicName(material) === selectedPublicName &&
          this.getMaterialCategory(material) === selectedCategory;

        const sameBrand =
          !selectedBrand ||
          this.getMaterialBrand(material) === selectedBrand;

        return sameMaterial && sameBrand;
      })
      .map((material: any) => String(material.color || '').trim())
      .filter(Boolean);

    return Array.from(new Set([...colors, ...this.fallbackColors]));
  }

  materialSupportsColor(material: Material): boolean {
    const category = this.getMaterialCategory(material);

    return ['filament', 'resin'].includes(category);
  }

  getMaterialById(id: number | null): Material | null {
    if (!id) return null;

    return this.dbMaterials.find((material: any) => material.id === Number(id)) || null;
  }

  getMaterialPublicName(material: Material): string {
    const rawName = String((material as any).name || '').trim();

    if (!rawName) return 'Material';

    return rawName;
  }

  getMaterialBrand(material: Material): string {
    return String((material as any).brand || '').trim();
  }

  getMaterialCategory(material: Material): string {
    return String((material as any).category || (material as any).material_type || '').trim();
  }

  getMaterialUnit(material: Material | null): string {
    if (!material) return '';

    return String((material as any).unit || 'g');
  }

  getMaterialCostPerUnit(material: Material | null): number {
    if (!material) return 0;

    return this.toNumber((material as any).cost_per_unit);
  }

  getLineMaterialCost(item: CommercialItem): number {
    if (item.kind !== 'printed_model' && item.kind !== 'material_item') {
      return 0;
    }

    const material = this.getMaterialById(item.materialId);

    if (!material) return 0;

    if (item.kind === 'printed_model') {
      return item.weightG * this.getMaterialCostPerUnit(material) * item.quantity;
    }

    return item.quantity * this.getMaterialCostPerUnit(material);
  }

  getLineProductionCost(item: CommercialItem): number {
    if (item.kind !== 'printed_model') return 0;

    const printer = this.printers.find(
      printerItem => printerItem.id === Number(item.printerId || this.selectedPrinterId)
    ) as any;

    if (!printer) return 0;

    const machineCost = this.toNumber(printer.machine_cost_per_hour) * item.printTimeH * item.quantity;
    const maintenanceCost = this.toNumber(printer.maintenance_cost_per_hour) * item.printTimeH * item.quantity;

    return machineCost + maintenanceCost;
  }

  getLineEstimatedCost(item: CommercialItem): number {
    if (item.kind === 'service') {
      return 0;
    }

    if (item.kind === 'catalog_product') {
      const product = this.getCatalogProductById(item.catalogProductId);
      return this.toNumber(product?.estimated_cost) * Number(item.quantity || 0);
    }

    return this.getLineMaterialCost(item) + this.getLineProductionCost(item);
  }

  getLineTotal(item: CommercialItem): number {
    return Number(item.quantity || 0) * Number(item.unitPrice || 0);
  }

  getSubtotal(): number {
    return this.items.reduce(
      (sum, item) => sum + this.getLineTotal(item),
      0
    );
  }

  getEstimatedCost(): number {
    return this.items.reduce(
      (sum, item) => sum + this.getLineEstimatedCost(item),
      0
    );
  }

  getDiscountAmount(): number {
    const subtotal = this.getSubtotal();

    if (this.discountType === 'percent') {
      return Math.round(subtotal * Number(this.discountValue || 0) / 100);
    }

    return Number(this.discountValue || 0);
  }

  getTaxAmount(): number {
    return Math.round(
      (this.getSubtotal() - this.getDiscountAmount()) * Number(this.taxRate || 0) / 100
    );
  }

  getTotal(): number {
    return this.getSubtotal() - this.getDiscountAmount() + this.getTaxAmount();
  }

  getExpectedProfit(): number {
    return this.getTotal() - this.getEstimatedCost();
  }

  getRealMarginPercent(): number {
    const total = this.getTotal();

    if (total <= 0) return 0;

    return (this.getExpectedProfit() / total) * 100;
  }

  getPendingAmount(): number {
    return Math.max(0, this.getTotal() - Number(this.paidAmount || 0));
  }

  applyPricingMethod(): void {
    const estimatedCost = this.getEstimatedCost();

    if (this.pricingMethod === 'margin') {
      const price = estimatedCost * (1 + this.toNumber(this.marginPercent) / 100);
      this.applyTotalToFirstLine(price);
    }

    if (this.pricingMethod === 'multiplier') {
      const price = estimatedCost * this.toNumber(this.costMultiplier);
      this.applyTotalToFirstLine(price);
    }

    if (this.pricingMethod === 'manual') {
      this.applyTotalToFirstLine(this.manualPrice);
    }
  }

  applyTotalToFirstLine(total: number): void {
    if (!this.items.length) return;

    const item = this.items[0];
    const quantity = Number(item.quantity || 1);

    item.unitPrice = quantity > 0
      ? Math.round(total / quantity)
      : Math.round(total);
  }

  onMultiplierPresetChange(): void {
    const values: Record<string, number> = {
      normal: 5,
      wholesale: 3,
      keychain: 2,
      custom: this.costMultiplier || 1
    };

    this.costMultiplier = values[this.multiplierPreset] || 1;
    this.applyPricingMethod();
  }

  validateBeforeSave(): string {
    if (!this.selectedClientId) {
      return 'Seleccioná un cliente.';
    }

    if (!this.items.length) {
      return 'Agregá al menos un producto o servicio.';
    }

    for (const [index, item] of this.items.entries()) {
      const line = index + 1;

      if (!item.name.trim()) {
        return `La línea ${line} necesita un nombre.`;
      }

      if (Number(item.quantity || 0) <= 0) {
        return `La línea ${line} debe tener cantidad mayor a cero.`;
      }

      if (item.kind === 'catalog_product' && !item.catalogProductId) {
        return `La línea ${line} necesita seleccionar un producto del catálogo.`;
      }

      if (item.kind === 'printed_model') {
        if (!item.materialId) {
          return `La línea ${line} necesita material.`;
        }

        if (!item.printerId && !this.selectedPrinterId) {
          return `La línea ${line} necesita impresora.`;
        }

        if (Number(item.weightG || 0) <= 0) {
          return `La línea ${line} necesita peso en gramos.`;
        }

        if (Number(item.printTimeH || 0) <= 0) {
          return `La línea ${line} necesita tiempo de impresión.`;
        }
      }

      if (item.kind === 'material_item' && !item.materialId) {
        return `La línea ${line} necesita material.`;
      }

      if (Number(item.unitPrice || 0) < 0) {
        return `La línea ${line} no puede tener precio negativo.`;
      }
    }

    return '';
  }

  saveDocument(): void {
    this.formError = '';
    this.successMessage = '';

    const validationError = this.validateBeforeSave();

    if (validationError) {
      this.formError = validationError;
      this.cdr.detectChanges();
      return;
    }

    const payload = this.buildQuotePayload();

    this.saving = true;
    this.cdr.detectChanges();

    const request = this.documentType === 'quote'
      ? this.quotesService.createQuote(payload)
      : this.quotesService.createConfirmedOrder(payload);

    request.subscribe({
      next: () => {
        this.zone.run(() => {
          this.saving = false;
          this.successMessage = this.documentType === 'quote'
            ? 'Presupuesto creado correctamente.'
            : 'Pedido confirmado creado correctamente.';

          this.location.back();
          this.cdr.detectChanges();
        });
      },
      error: (error: any) => {
        this.zone.run(() => {
          console.error(error);
          this.saving = false;
          this.formError =
            this.extractBackendError(error) ||
            'No se pudo guardar el documento. Revisá los datos cargados.';

          this.cdr.detectChanges();
        });
      }
    });
  }

  buildQuotePayload(): CreateQuotePayload {
    const primaryItem =
      this.items.find(item => item.kind === 'printed_model') ||
      this.items.find(item => item.kind === 'material_item') ||
      this.items[0];

    const materialId = primaryItem?.materialId || null;
    const printerId = primaryItem?.printerId || this.selectedPrinterId || null;

    return {
      client: Number(this.selectedClientId),
      file: primaryItem?.fileId || null,
      material: materialId,
      printer: printerId,
      packaging: null,

      quantity: Number(primaryItem?.quantity || 1),
      weight_g: Number(primaryItem?.weightG || 0),
      print_time_h: Number(primaryItem?.printTimeH || 0),
      labor_time_h: Number(primaryItem?.laborTimeH || 0),

      pricing_method: this.getBackendPricingMethod(),
      margin_percent: Number(this.marginPercent || 0),
      cost_multiplier: Number(this.costMultiplier || 1),
      multiplier_preset: this.multiplierPreset,
      manual_price: this.getTotal(),

      packaging_cost: 0,
      extra_cost: 0,
      deposit_required: Number(this.depositRequired || 0),

      notes: this.getClientVisibleNotes(),
      internal_notes: this.getInternalNotes()
    };
  }

  getBackendPricingMethod(): PricingMethod {
    if (this.pricingMethod === 'manual') return 'manual';
    if (this.pricingMethod === 'margin') return 'margin';

    return 'manual';
  }

  getClientVisibleNotes(): string {
    const visibleLines = this.items
      .filter(item => item.clientVisible)
      .map(item => {
        const materialText =
          item.kind === 'printed_model' && item.material
            ? ` - ${item.material}${item.color && item.color !== 'No aplica' ? ` ${item.color}` : ''}`
            : '';

        return `${item.name}${materialText}`;
      })
      .join('\n');

    return [
      this.notes,
      '',
      'Detalle:',
      visibleLines
    ].join('\n').trim();
  }

  getInternalNotes(): string {
    const internalLines = this.items
      .map(item => {
        return [
          `Línea: ${item.name}`,
          `Tipo: ${item.kind}`,
          `Producto catálogo ID: ${item.catalogProductId || '-'}`,
          `Material: ${item.material}`,
          `Marca interna: ${item.brand || '-'}`,
          `Color: ${item.color || '-'}`,
          `Peso: ${item.weightG}g`,
          `Tiempo: ${item.printTimeH}h`,
          `Notas: ${item.internalNotes || '-'}`
        ].join(' | ');
      })
      .join('\n');

    return [
      this.internalNotes,
      '',
      internalLines
    ].join('\n').trim();
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (!input.files) return;

    this.addFiles(input.files);
  }

  onFileDrop(event: DragEvent): void {
    event.preventDefault();

    if (!event.dataTransfer?.files) return;

    this.addFiles(event.dataTransfer.files);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  addFiles(files: FileList): void {
    Array.from(files).forEach(file => {
      const fileName = file.name.toLowerCase();

      const isAllowed =
        file.type === 'application/pdf' ||
        file.type.startsWith('image/') ||
        fileName.endsWith('.stl') ||
        fileName.endsWith('.3mf') ||
        fileName.endsWith('.obj') ||
        fileName.endsWith('.step') ||
        fileName.endsWith('.zip') ||
        fileName.endsWith('.rar');

      if (!isAllowed) return;

      this.attachedFiles.push({
        name: file.name,
        size: file.size,
        type: file.type || this.getExtension(file.name),
        previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
        file
      });
    });
  }

  removeFile(index: number): void {
    const file = this.attachedFiles[index];

    if (file?.previewUrl) {
      URL.revokeObjectURL(file.previewUrl);
    }

    this.attachedFiles.splice(index, 1);
  }

  getExtension(fileName: string): string {
    return fileName.split('.').pop()?.toUpperCase() || 'Archivo';
  }

  formatFileSize(size: number): string {
    if (size < 1024 * 1024) {
      return `${Math.round(size / 1024)} KB`;
    }

    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  getMainButtonLabel(): string {
    if (this.saving) return 'Guardando...';

    return this.documentType === 'quote'
      ? 'Guardar presupuesto'
      : 'Guardar pedido';
  }

  getInfoText(): string {
    return this.documentType === 'quote'
      ? `Este presupuesto tiene una validez de ${this.validDays} días.`
      : 'Este pedido se creará como presupuesto aprobado y se convertirá automáticamente en pedido.';
  }

  money(value: number): string {
    return Number(value || 0).toLocaleString('es-AR', {
      style: 'currency',
      currency: this.currency,
      minimumFractionDigits: 0
    });
  }

  private createCatalogProductItem(): CommercialItem {
    return {
      kind: 'catalog_product',
      type: 'product',
      name: 'Producto de catálogo',
      visibleDescription: '',
      internalDescription: '',
      sku: 'CAT-NUEVO',
      catalogProductId: null,
      fileId: null,
      materialId: null,
      material: '',
      materialCategory: '',
      brand: '',
      color: 'No aplica',
      colorMode: 'optional',
      printerId: null,
      quantity: 1,
      unitPrice: 0,
      weightG: 0,
      printTimeH: 0,
      laborTimeH: 0,
      requiresProduction: false,
      requiresDesign: false,
      requiresPostprocess: false,
      clientVisible: true,
      internalNotes: ''
    };
  }

  private createPrintedModelItem(): CommercialItem {
    return {
      kind: 'printed_model',
      type: 'product',
      name: 'Modelo impreso',
      visibleDescription: '',
      internalDescription: '',
      sku: 'PRINT-NUEVO',
      catalogProductId: null,
      fileId: null,
      materialId: null,
      material: 'PLA',
      materialCategory: 'filament',
      brand: '',
      color: 'Negro',
      colorMode: 'required',
      printerId: this.selectedPrinterId,
      quantity: 1,
      unitPrice: 0,
      weightG: 0,
      printTimeH: 0,
      laborTimeH: 0,
      requiresProduction: true,
      requiresDesign: false,
      requiresPostprocess: false,
      clientVisible: true,
      internalNotes: ''
    };
  }

  private createServiceItem(): CommercialItem {
    return {
      kind: 'service',
      type: 'service',
      name: 'Diseño 3D personalizado',
      visibleDescription: '',
      internalDescription: '',
      sku: 'SERV-NUEVO',
      catalogProductId: null,
      fileId: null,
      materialId: null,
      material: 'Servicio',
      materialCategory: 'service',
      brand: '',
      color: 'No aplica',
      colorMode: 'none',
      printerId: null,
      quantity: 1,
      unitPrice: 0,
      weightG: 0,
      printTimeH: 0,
      laborTimeH: 0,
      requiresProduction: false,
      requiresDesign: true,
      requiresPostprocess: false,
      clientVisible: true,
      internalNotes: ''
    };
  }

  private createMaterialItem(): CommercialItem {
    return {
      kind: 'material_item',
      type: 'product',
      name: 'Material / insumo',
      visibleDescription: '',
      internalDescription: '',
      sku: 'MAT-NUEVO',
      catalogProductId: null,
      fileId: null,
      materialId: null,
      material: '',
      materialCategory: '',
      brand: '',
      color: 'No aplica',
      colorMode: 'optional',
      printerId: null,
      quantity: 1,
      unitPrice: 0,
      weightG: 0,
      printTimeH: 0,
      laborTimeH: 0,
      requiresProduction: false,
      requiresDesign: false,
      requiresPostprocess: false,
      clientVisible: true,
      internalNotes: ''
    };
  }

  private firstPositiveNumber(values: Array<string | number | null | undefined>): number {
    for (const value of values) {
      const numberValue = this.toNumber(value);

      if (numberValue > 0) {
        return numberValue;
      }
    }

    return 0;
  }

  private extractBackendError(error: any): string {
    if (!error?.error) return '';

    if (typeof error.error === 'string') {
      return error.error;
    }

    const messages: string[] = [];

    Object.keys(error.error).forEach((key: string) => {
      const value = error.error[key];

      if (Array.isArray(value)) {
        messages.push(`${key}: ${value.join(', ')}`);
      } else if (typeof value === 'string') {
        messages.push(`${key}: ${value}`);
      }
    });

    return messages.join(' | ');
  }

  private toNumber(value: string | number | null | undefined): number {
    const numberValue = Number(value || 0);
    return Number.isFinite(numberValue) ? numberValue : 0;
  }

  private getTodayDate(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private getNowLabel(): string {
    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date());
  }
}