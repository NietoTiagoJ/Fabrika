import {
  ChangeDetectorRef,
  Component,
  NgZone,
  OnInit,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, forkJoin } from 'rxjs';

import {
  MaterialsService,
  Material,
  MaterialCreate,
  InventoryMovement,
  InventoryReservation,
  InventoryBatch,
  CreateMovementPayload,
  Product,
  ProductCreate,
  ProductImage,
  ProductVariant,
  ProductVariantCreate,
  ProductBOM,
  ProductBOMCreate,
  ProductBOMItem,
  ProductBOMItemCreate,
  ServiceCatalog,
  ServiceCatalogCreate,
  Supplier,
  SupplierCreate,
} from '../../core/services/materials';

type InventoryStatusFilter = 'all' | 'available_stock' | 'low_stock' | 'out_of_stock' | 'inactive';
type InventoryView = 'stock' | 'products' | 'variants' | 'boms' | 'services' | 'suppliers' | 'movements';
type InventoryModal = 'item' | 'entry' | 'consumption' | 'adjustment' | 'product' | 'variant' | 'bom' | 'service' | 'supplier' | null;
type InventoryDetailType = 'stock' | 'product' | 'variant' | 'bom' | 'service' | 'supplier' | 'movement' | null;
type ConsumptionGroupBy = 'category' | 'item' | 'brand' | 'color' | 'item_kind';
type BomLineType = 'inventory' | 'service' | 'custom';

interface OptionItem {
  value: string;
  label: string;
}

interface InventoryStateItem {
  key: InventoryStatusFilter;
  label: string;
  count: number;
  percent: number;
  color: string;
}

interface ConsumptionRow {
  key: string;
  label: string;
  quantity: number;
  unit: string;
  percent: number;
  tone: string;
}

interface MovementFormModel {
  inventory: number | null;
  movement_type: 'entry' | 'consumption' | 'adjustment';
  quantity: number;
  reason: string;
  notes: string;
}

interface ProductFormModel extends ProductCreate {}
interface ProductVariantFormModel extends ProductVariantCreate {}
interface ProductBOMFormModel extends ProductBOMCreate {}
interface ServiceFormModel extends ServiceCatalogCreate {}
interface SupplierFormModel extends SupplierCreate {}

interface BomItemFormModel extends ProductBOMItemCreate {}

@Component({
  selector: 'app-materials',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
  ],
  templateUrl: './materials.html',
  styleUrl: './materials.scss',
})
export class Materials implements OnInit {
  materials: Material[] = [];
  products: Product[] = [];
  variants: ProductVariant[] = [];
  boms: ProductBOM[] = [];
  services: ServiceCatalog[] = [];
  suppliers: Supplier[] = [];

  reorderSuggestions: Material[] = [];
  movements: InventoryMovement[] = [];
  selectedReservations: InventoryReservation[] = [];
  selectedBatches: InventoryBatch[] = [];
  selectedBomItems: ProductBOMItem[] = [];

  stats: any = {};

  selectedMaterial: Material | null = null;
  selectedProduct: Product | null = null;
  selectedVariant: ProductVariant | null = null;
  selectedBom: ProductBOM | null = null;
  selectedService: ServiceCatalog | null = null;
  selectedSupplier: Supplier | null = null;
  selectedMovement: InventoryMovement | null = null;

  selectedProductImageIndex = 0;
  productGalleryUploading = false;
  imagePreviewOpen = false;
  previewImageUrl = '';
  previewImageLabel = '';

  selectedDetailType: InventoryDetailType = null;
  detailDrawerOpen = false;
  activeInventoryView: InventoryView = 'stock';

  loading = true;
  saving = false;
  loadingDetail = false;
  updatingSelectedImage = false;
  savingDetail = false;
  savingBomItem = false;

  error = '';
  successMessage = '';

  showNewMenu = false;
  activeModal: InventoryModal = null;

  search = '';
  filterKind = 'all';
  filterCategory = 'all';
  filterStatus: InventoryStatusFilter = 'all';

  consumptionPeriodDays = '30';
  consumptionGroupBy: ConsumptionGroupBy = 'category';
  consumptionKind = 'all';
  consumptionCategory = 'all';
  consumptionBrand = 'all';
  consumptionColor = 'all';

  itemForm: MaterialCreate = this.getEmptyItemForm();
  movementForm: MovementFormModel = this.getEmptyMovementForm('entry');
  productForm: ProductFormModel = this.getEmptyProductForm();
  variantForm: ProductVariantFormModel = this.getEmptyVariantForm();
  bomForm: ProductBOMFormModel = this.getEmptyBomForm();
  serviceForm: ServiceFormModel = this.getEmptyServiceForm();
  supplierForm: SupplierFormModel = this.getEmptySupplierForm();
  bomItemForm: BomItemFormModel = this.getEmptyBomItemForm();
  bomLineType: BomLineType = 'inventory';

  readonly itemKindOptions: OptionItem[] = [
    { value: 'material', label: 'Material' },
    { value: 'consumable', label: 'Consumible' },
    { value: 'tool', label: 'Herramienta' },
    { value: 'spare_part', label: 'Repuesto' },
    { value: 'packaging', label: 'Packaging' },
    { value: 'asset', label: 'Activo físico' },
    { value: 'other', label: 'Otro' },
  ];

  readonly categoryOptions: OptionItem[] = [
    { value: 'filament', label: 'Filamento' },
    { value: 'resin', label: 'Resina' },
    { value: 'packaging', label: 'Packaging' },
    { value: 'accessory', label: 'Accesorio' },
    { value: 'tool', label: 'Herramienta' },
    { value: 'spare_part', label: 'Repuesto' },
    { value: 'consumable', label: 'Consumible' },
    { value: 'paint', label: 'Pintura' },
    { value: 'chemical', label: 'Químico' },
    { value: 'hardware', label: 'Ferretería' },
    { value: 'other', label: 'Otro' },
  ];

  readonly unitOptions: OptionItem[] = [
    { value: 'g', label: 'Gramos' },
    { value: 'kg', label: 'Kilogramos' },
    { value: 'unit', label: 'Unidad' },
    { value: 'ml', label: 'Mililitros' },
    { value: 'l', label: 'Litros' },
    { value: 'm', label: 'Metros' },
    { value: 'cm', label: 'Centímetros' },
    { value: 'hour', label: 'Hora' },
    { value: 'minute', label: 'Minuto' },
  ];

  readonly conditionOptions: OptionItem[] = [
    { value: 'available', label: 'Disponible' },
    { value: 'in_use', label: 'En uso' },
    { value: 'loaned', label: 'Prestado' },
    { value: 'damaged', label: 'Dañado' },
    { value: 'lost', label: 'Perdido' },
    { value: 'repair', label: 'En reparación' },
    { value: 'out_of_service', label: 'Fuera de servicio' },
    { value: 'discarded', label: 'Descartado' },
  ];

  readonly groupByOptions: OptionItem[] = [
    { value: 'category', label: 'Categoría' },
    { value: 'item', label: 'Ítem' },
    { value: 'brand', label: 'Marca' },
    { value: 'color', label: 'Color' },
    { value: 'item_kind', label: 'Tipo' },
  ];


  readonly serviceCategoryOptions: OptionItem[] = [
    { value: 'design', label: 'Diseño' },
    { value: 'modeling', label: 'Modelado' },
    { value: 'scan', label: 'Escaneo' },
    { value: 'postprocess', label: 'Postproceso' },
    { value: 'paint', label: 'Pintura' },
    { value: 'assembly', label: 'Armado' },
    { value: 'repair', label: 'Reparación' },
    { value: 'urgent', label: 'Urgencia' },
    { value: 'packaging', label: 'Packaging especial' },
    { value: 'consulting', label: 'Asesoría' },
    { value: 'other', label: 'Otro' },
  ];

  constructor(
    private materialsService: MaterialsService,
    private zone: NgZone,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadInventory();
  }

  /* =========================
     LOAD
  ========================= */

  loadInventory(): void {
    this.loading = true;
    this.error = '';
    this.cdr.detectChanges();

    forkJoin({
      materials: this.materialsService.getMaterials({ ordering: 'name' }),
      stats: this.materialsService.getStats(),
      reorder: this.materialsService.getReorderSuggestions(),
      movements: this.materialsService.getMovements({ ordering: '-created_at' }),
      products: this.materialsService.getProducts({ ordering: 'name' }),
      variants: this.materialsService.getProductVariants({ ordering: 'product,position,name' }),
      boms: this.materialsService.getProductBoms({ ordering: 'product,-is_default,version' }),
      services: this.materialsService.getServices({ ordering: 'name' }),
      suppliers: this.materialsService.getSuppliers({ ordering: 'name' }),
    }).subscribe({
      next: (response) => {
        this.zone.run(() => {
          this.materials = response.materials || [];
          this.stats = response.stats || {};
          this.reorderSuggestions = response.reorder || [];
          this.movements = response.movements || [];
          this.products = response.products || [];
          this.variants = response.variants || [];
          this.boms = response.boms || [];
          this.services = response.services || [];
          this.suppliers = response.suppliers || [];

          if (this.selectedMaterial) {
            this.selectedMaterial =
              this.materials.find((item) => item.id === this.selectedMaterial?.id) ||
              this.materials[0] ||
              null;
          } else {
            this.selectedMaterial = this.materials[0] || null;
          }

          this.loading = false;
          this.cdr.detectChanges();

          if (this.selectedMaterial) {
            this.loadSelectedDetail(this.selectedMaterial.id);
          }
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudo cargar inventario.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  reload(): void {
    this.loadInventory();
  }

  selectMaterial(material: Material): void {
    this.selectedMaterial = material;
    this.selectedDetailType = 'stock';
    this.detailDrawerOpen = true;
    this.itemForm = this.materialToForm(material);
    this.loadSelectedDetail(material.id);
  }

  selectProduct(product: Product): void {
    this.selectedProduct = product;
    this.selectedProductImageIndex = 0;
    this.selectedDetailType = 'product';
    this.detailDrawerOpen = true;
    this.productForm = this.productToForm(product);
  }

  selectVariant(variant: ProductVariant): void {
    this.selectedVariant = variant;
    this.selectedDetailType = 'variant';
    this.detailDrawerOpen = true;
    this.variantForm = this.variantToForm(variant);
  }

  selectBom(bom: ProductBOM): void {
    this.selectedBom = bom;
    this.selectedDetailType = 'bom';
    this.detailDrawerOpen = true;
    this.bomForm = this.bomToForm(bom);
    this.bomItemForm = this.getEmptyBomItemForm(bom.id);
    this.loadSelectedBomItems(bom.id);
  }

  selectService(service: ServiceCatalog): void {
    this.selectedService = service;
    this.selectedDetailType = 'service';
    this.detailDrawerOpen = true;
    this.serviceForm = this.serviceToForm(service);
  }

  selectSupplier(supplier: Supplier): void {
    this.selectedSupplier = supplier;
    this.selectedDetailType = 'supplier';
    this.detailDrawerOpen = true;
    this.supplierForm = this.supplierToForm(supplier);
  }

  selectMovement(movement: InventoryMovement): void {
    this.selectedMovement = movement;
    this.selectedDetailType = 'movement';
    this.detailDrawerOpen = true;
  }

  closeDetailDrawer(): void {
    this.detailDrawerOpen = false;
    this.closeImagePreview();
    this.selectedDetailType = null;
    this.selectedBomItems = [];
    this.savingDetail = false;
    this.savingBomItem = false;
  }

  setInventoryView(view: InventoryView): void {
    this.activeInventoryView = view;
    this.closeNewMenu();
    this.openMenuCleanup();
  }

  private openMenuCleanup(): void {
    this.error = '';
    this.successMessage = '';
  }

  updateSelectedMaterialImage(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (!this.selectedMaterial || !input.files || input.files.length === 0) {
      return;
    }

    const file = input.files[0];
    const materialId = this.selectedMaterial.id;

    this.updatingSelectedImage = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.updateMaterial(materialId, { image: file }).subscribe({
      next: (updatedMaterial) => {
        this.zone.run(() => {
          this.replaceMaterialInState(updatedMaterial);
          this.updatingSelectedImage = false;
          this.successMessage = 'Foto del ítem actualizada.';
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo actualizar la foto del ítem.';
          this.updatingSelectedImage = false;
          this.cdr.detectChanges();
        });
      },
    });

    input.value = '';
  }

  async onProductGalleryFilesSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;

    if (!this.selectedProduct || !input.files || input.files.length === 0) {
      return;
    }

    await this.uploadProductGalleryImages(this.selectedProduct, Array.from(input.files));
    input.value = '';
  }

  private async uploadProductGalleryImages(product: Product, files: File[]): Promise<void> {
    if (!product || files.length === 0 || this.productGalleryUploading) {
      return;
    }

    this.productGalleryUploading = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    try {
      let position = this.getProductGalleryImages(product).length;

      for (const file of files) {
        await firstValueFrom(this.materialsService.createProductImage({
          product: product.id,
          image: file,
          alt_text: file.name,
          visible_in_ecommerce: true,
          position,
        }));
        position += 1;
      }

      const updatedProduct = await firstValueFrom(this.materialsService.getProduct(product.id));

      this.zone.run(() => {
        this.replaceProductInState(updatedProduct);
        this.selectedProduct = updatedProduct;
        this.selectedProductImageIndex = Math.max(0, this.getProductGalleryImages(updatedProduct).length - files.length);
        this.productGalleryUploading = false;
        this.successMessage = files.length === 1 ? 'Imagen agregada al producto.' : 'Imágenes agregadas al producto.';
        this.cdr.detectChanges();
      });
    } catch (error) {
      this.zone.run(() => {
        console.error(error);
        this.error = this.extractBackendError(error) || 'No se pudieron cargar las imágenes del producto.';
        this.productGalleryUploading = false;
        this.cdr.detectChanges();
      });
    }
  }

  deleteSelectedProductImage(image: ProductImage): void {
    if (!this.selectedProduct || !image?.id || this.productGalleryUploading) {
      return;
    }

    const productId = this.selectedProduct.id;
    this.productGalleryUploading = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.deleteProductImage(image.id).subscribe({
      next: () => {
        this.materialsService.getProduct(productId).subscribe({
          next: (updatedProduct) => {
            this.zone.run(() => {
              this.replaceProductInState(updatedProduct);
              this.selectedProduct = updatedProduct;
              this.selectedProductImageIndex = Math.min(
                this.selectedProductImageIndex,
                Math.max(0, this.getProductGalleryImages(updatedProduct).length - 1),
              );
              this.productGalleryUploading = false;
              this.successMessage = 'Imagen eliminada del producto.';
              this.cdr.detectChanges();
            });
          },
          error: (error) => {
            this.zone.run(() => {
              console.error(error);
              this.productGalleryUploading = false;
              this.error = 'La imagen se eliminó, pero no se pudo refrescar el producto.';
              this.cdr.detectChanges();
            });
          },
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo eliminar la imagen.';
          this.productGalleryUploading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  copyTextToClipboard(value: string | null | undefined, label = 'Texto'): void {
    const text = String(value || '').trim();

    if (!text) {
      this.error = `No hay ${label.toLowerCase()} para copiar.`;
      this.cdr.detectChanges();
      return;
    }

    const fallbackCopy = (): void => {
      if (typeof document === 'undefined') {
        return;
      }

      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', 'true');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    };

    const onSuccess = (): void => {
      this.successMessage = `${label} copiado.`;
      this.error = '';
      this.cdr.detectChanges();
    };

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => this.zone.run(onSuccess))
        .catch(() => {
          fallbackCopy();
          onSuccess();
        });
      return;
    }

    fallbackCopy();
    onSuccess();
  }

  openImagePreview(url: string | null | undefined, label = 'Imagen'): void {
    if (!url) {
      return;
    }

    this.previewImageUrl = String(url);
    this.previewImageLabel = label;
    this.imagePreviewOpen = true;
    this.cdr.detectChanges();
  }

  closeImagePreview(): void {
    this.imagePreviewOpen = false;
    this.previewImageUrl = '';
    this.previewImageLabel = '';
  }

  downloadImage(url: string | null | undefined, filename = 'imagen-producto'): void {
    if (!url || typeof document === 'undefined') {
      return;
    }

    const link = document.createElement('a');
    link.href = String(url);
    link.download = this.safeFileName(filename);
    link.target = '_blank';
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  private replaceMaterialInState(updatedMaterial: Material): void {
    const index = this.materials.findIndex((item) => item.id === updatedMaterial.id);

    if (index >= 0) {
      this.materials[index] = updatedMaterial;
    } else {
      this.materials.unshift(updatedMaterial);
    }

    if (this.selectedMaterial?.id === updatedMaterial.id) {
      this.selectedMaterial = updatedMaterial;
    }
  }

  private loadSelectedDetail(materialId: number): void {
    this.loadingDetail = true;
    this.cdr.detectChanges();

    forkJoin({
      reservations: this.materialsService.getMaterialReservations(materialId),
      batches: this.materialsService.getMaterialBatches(materialId),
    }).subscribe({
      next: (response) => {
        this.zone.run(() => {
          this.selectedReservations = response.reservations || [];
          this.selectedBatches = response.batches || [];
          this.loadingDetail = false;
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.selectedReservations = [];
          this.selectedBatches = [];
          this.loadingDetail = false;
          this.cdr.detectChanges();
        });
      },
    });
  }


  private loadSelectedBomItems(bomId: number): void {
    this.loadingDetail = true;
    this.cdr.detectChanges();

    this.materialsService.getProductBomItems({ bom: bomId }).subscribe({
      next: (items) => {
        this.zone.run(() => {
          this.selectedBomItems = items || [];
          this.loadingDetail = false;
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.selectedBomItems = [];
          this.loadingDetail = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  /* =========================
     FILTERS
  ========================= */

  get filteredMaterials(): Material[] {
    const term = this.normalize(this.search);

    return this.materials.filter((material) => {
      const searchable = [
        material.name,
        material.sku,
        material.brand,
        material.color,
        material.category,
        material.item_kind,
        material.location,
        material.supplier,
        material.supplier_ref_name,
      ]
        .map((value) => this.normalize(value))
        .join(' ');

      const matchesSearch = !term || searchable.includes(term);
      const matchesKind = this.filterKind === 'all' || material.item_kind === this.filterKind;
      const matchesCategory = this.filterCategory === 'all' || material.category === this.filterCategory;
      const matchesStatus = this.filterStatus === 'all' || this.getStockStatus(material) === this.filterStatus;

      return matchesSearch && matchesKind && matchesCategory && matchesStatus;
    });
  }

  clearFilters(): void {
    this.search = '';
    this.filterKind = 'all';
    this.filterCategory = 'all';
    this.filterStatus = 'all';
  }

  get uniqueBrands(): string[] {
    return this.uniqueValues(this.materials.map((item) => item.brand));
  }

  get uniqueColors(): string[] {
    return this.uniqueValues(this.materials.map((item) => item.color));
  }

  private uniqueValues(values: Array<string | null | undefined>): string[] {
    return Array.from(
      new Set(
        values
          .map((value) => String(value || '').trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));
  }

  /* =========================
     ACTIONS / FORMS
  ========================= */

  toggleNewMenu(): void {
    this.showNewMenu = !this.showNewMenu;
  }

  closeNewMenu(): void {
    this.showNewMenu = false;
  }

  openCreateItem(): void {
    this.activeModal = 'item';
    this.showNewMenu = false;
    this.error = '';
    this.successMessage = '';
    this.itemForm = this.getEmptyItemForm();
  }


  openCreateProduct(): void {
    this.activeModal = 'product';
    this.showNewMenu = false;
    this.error = '';
    this.successMessage = '';
    this.productForm = this.getEmptyProductForm();
  }

  openCreateVariant(): void {
    this.activeModal = 'variant';
    this.showNewMenu = false;
    this.error = '';
    this.successMessage = '';
    this.variantForm = this.getEmptyVariantForm();
  }

  openCreateBom(): void {
    this.activeModal = 'bom';
    this.showNewMenu = false;
    this.error = '';
    this.successMessage = '';
    this.bomForm = this.getEmptyBomForm();
  }

  openCreateService(): void {
    this.activeModal = 'service';
    this.showNewMenu = false;
    this.error = '';
    this.successMessage = '';
    this.serviceForm = this.getEmptyServiceForm();
  }

  openCreateSupplier(): void {
    this.activeModal = 'supplier';
    this.showNewMenu = false;
    this.error = '';
    this.successMessage = '';
    this.supplierForm = this.getEmptySupplierForm();
    this.bomLineType = 'inventory';
  }

  openMovementForm(type: 'entry' | 'consumption' | 'adjustment', material: Material | null = this.selectedMaterial): void {
    this.activeModal = type;
    this.showNewMenu = false;
    this.error = '';
    this.successMessage = '';
    this.movementForm = this.getEmptyMovementForm(type);
    this.movementForm.inventory = material?.id || null;
  }

  closeModal(): void {
    if (this.saving) {
      return;
    }

    this.activeModal = null;
    this.itemForm = this.getEmptyItemForm();
    this.movementForm = this.getEmptyMovementForm('entry');
    this.productForm = this.getEmptyProductForm();
    this.variantForm = this.getEmptyVariantForm();
    this.bomForm = this.getEmptyBomForm();
    this.serviceForm = this.getEmptyServiceForm();
    this.supplierForm = this.getEmptySupplierForm();
    this.bomLineType = 'inventory';
  }

  onItemCategoryChange(): void {
    this.itemForm.unit = this.inferUnitFromCategory(this.itemForm.category);
  }

  onItemImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (!input.files || input.files.length === 0) {
      return;
    }

    this.itemForm.image = input.files[0];
  }


  onProductImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (!input.files || input.files.length === 0) {
      return;
    }

    this.productForm.main_image = input.files[0];
  }

  onVariantImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (!input.files || input.files.length === 0) {
      return;
    }

    this.variantForm.image = input.files[0];
  }

  createProduct(): void {
    const validationError = this.validateProductForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.saving = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.createProduct(this.productForm).subscribe({
      next: () => {
        this.zone.run(() => {
          this.saving = false;
          this.activeModal = null;
          this.successMessage = 'Producto creado.';
          this.loadInventory();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo crear el producto.';
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  createVariant(): void {
    const validationError = this.validateVariantForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.saving = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.createProductVariant(this.variantForm).subscribe({
      next: () => {
        this.zone.run(() => {
          this.saving = false;
          this.activeModal = null;
          this.successMessage = 'Variante creada.';
          this.loadInventory();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo crear la variante.';
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  createBom(): void {
    const validationError = this.validateBomForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.saving = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.createProductBom(this.bomForm).subscribe({
      next: () => {
        this.zone.run(() => {
          this.saving = false;
          this.activeModal = null;
          this.successMessage = 'BOM / receta creada.';
          this.loadInventory();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo crear la BOM.';
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  createService(): void {
    const validationError = this.validateServiceForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.saving = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.createService(this.serviceForm).subscribe({
      next: () => {
        this.zone.run(() => {
          this.saving = false;
          this.activeModal = null;
          this.successMessage = 'Servicio creado.';
          this.loadInventory();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo crear el servicio.';
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  createSupplier(): void {
    const validationError = this.validateSupplierForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.saving = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.createSupplier(this.supplierForm).subscribe({
      next: () => {
        this.zone.run(() => {
          this.saving = false;
          this.activeModal = null;
          this.successMessage = 'Proveedor creado.';
          this.loadInventory();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo crear el proveedor.';
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }


  saveSelectedMaterial(): void {
    if (!this.selectedMaterial || this.savingDetail) {
      return;
    }

    const validationError = this.validateItemForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.savingDetail = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.updateMaterial(this.selectedMaterial.id, this.itemForm).subscribe({
      next: (updated) => {
        this.zone.run(() => {
          this.replaceMaterialInState(updated);
          this.successMessage = 'Ítem actualizado.';
          this.savingDetail = false;
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo actualizar el ítem.';
          this.savingDetail = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  saveSelectedProduct(): void {
    if (!this.selectedProduct || this.savingDetail) {
      return;
    }

    const validationError = this.validateProductForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.savingDetail = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.updateProduct(this.selectedProduct.id, this.productForm).subscribe({
      next: (updated) => {
        this.zone.run(() => {
          this.replaceProductInState(updated);
          this.selectedProduct = updated;
          this.successMessage = 'Producto actualizado.';
          this.savingDetail = false;
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo actualizar el producto.';
          this.savingDetail = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  saveSelectedVariant(): void {
    if (!this.selectedVariant || this.savingDetail) {
      return;
    }

    const validationError = this.validateVariantForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.savingDetail = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.updateProductVariant(this.selectedVariant.id, this.variantForm).subscribe({
      next: (updated) => {
        this.zone.run(() => {
          this.replaceVariantInState(updated);
          this.selectedVariant = updated;
          this.successMessage = 'Variante actualizada.';
          this.savingDetail = false;
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo actualizar la variante.';
          this.savingDetail = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  saveSelectedBom(): void {
    if (!this.selectedBom || this.savingDetail) {
      return;
    }

    const validationError = this.validateBomForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.savingDetail = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.updateProductBom(this.selectedBom.id, this.bomForm).subscribe({
      next: (updated) => {
        this.zone.run(() => {
          this.replaceBomInState(updated);
          this.selectedBom = updated;
          this.successMessage = 'BOM / receta actualizada.';
          this.savingDetail = false;
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo actualizar la BOM.';
          this.savingDetail = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  saveSelectedService(): void {
    if (!this.selectedService || this.savingDetail) {
      return;
    }

    const validationError = this.validateServiceForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.savingDetail = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.updateService(this.selectedService.id, this.serviceForm).subscribe({
      next: (updated) => {
        this.zone.run(() => {
          this.replaceServiceInState(updated);
          this.selectedService = updated;
          this.successMessage = 'Servicio actualizado.';
          this.savingDetail = false;
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo actualizar el servicio.';
          this.savingDetail = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  saveSelectedSupplier(): void {
    if (!this.selectedSupplier || this.savingDetail) {
      return;
    }

    const validationError = this.validateSupplierForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.savingDetail = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.updateSupplier(this.selectedSupplier.id, this.supplierForm).subscribe({
      next: (updated) => {
        this.zone.run(() => {
          this.replaceSupplierInState(updated);
          this.selectedSupplier = updated;
          this.successMessage = 'Proveedor actualizado.';
          this.savingDetail = false;
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo actualizar el proveedor.';
          this.savingDetail = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  setBomLineType(type: BomLineType): void {
    this.bomLineType = type;

    if (type !== 'inventory') {
      this.bomItemForm.inventory = null;
    }

    if (type !== 'service') {
      this.bomItemForm.service = null;
    }

    if (type !== 'custom') {
      this.bomItemForm.custom_name = '';
    }
  }

  getBomItemTypeLabel(item: ProductBOMItem): string {
    if (item.inventory) {
      return 'Material / insumo';
    }

    if (item.service) {
      return 'Proceso / servicio';
    }

    return 'Manual';
  }

  createBomItem(): void {
    if (!this.selectedBom || this.savingBomItem) {
      return;
    }

    const validationError = this.validateBomItemForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.savingBomItem = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    const payload = this.normalizeBomItemPayload(this.bomItemForm);

    this.materialsService.createProductBomItem(payload).subscribe({
      next: () => {
        this.zone.run(() => {
          this.successMessage = 'Línea agregada a la BOM.';
          this.bomItemForm = this.getEmptyBomItemForm(this.selectedBom?.id || null);
          this.bomLineType = 'inventory';
          this.savingBomItem = false;

          if (this.selectedBom) {
            this.loadSelectedBomItems(this.selectedBom.id);
          }
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo agregar la línea a la BOM.';
          this.savingBomItem = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  deleteBomItem(item: ProductBOMItem): void {
    if (!item?.id || this.savingBomItem) {
      return;
    }

    this.savingBomItem = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.deleteProductBomItem(item.id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.successMessage = 'Línea eliminada de la BOM.';
          this.savingBomItem = false;
          if (this.selectedBom) {
            this.loadSelectedBomItems(this.selectedBom.id);
          }
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo eliminar la línea de la BOM.';
          this.savingBomItem = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  createMaterial(): void {
    const validationError = this.validateItemForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    this.saving = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.createMaterial(this.itemForm).subscribe({
      next: () => {
        this.zone.run(() => {
          this.saving = false;
          this.activeModal = null;
          this.successMessage = 'Ítem de inventario creado.';
          this.loadInventory();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo crear el ítem.';
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  saveMovement(): void {
    const validationError = this.validateMovementForm();

    if (validationError) {
      this.error = validationError;
      this.cdr.detectChanges();
      return;
    }

    const selectedInventory = this.materials.find((item) => item.id === Number(this.movementForm.inventory));
    const payload: CreateMovementPayload = {
      inventory: Number(this.movementForm.inventory),
      movement_type: this.movementForm.movement_type,
      quantity: this.toNumber(this.movementForm.quantity),
      reason: this.movementForm.reason,
      notes: this.movementForm.notes,
      idempotency_key: `inventory-${this.movementForm.inventory}-${this.movementForm.movement_type}-${Date.now()}`,
    };

    this.saving = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    this.materialsService.createMovement(payload).subscribe({
      next: () => {
        this.zone.run(() => {
          this.saving = false;
          this.activeModal = null;
          this.successMessage = this.getMovementSuccessMessage(payload.movement_type, selectedInventory);
          this.loadInventory();
        });
      },
      error: (error) => {
        this.zone.run(() => {
          console.error(error);
          this.error = this.extractBackendError(error) || 'No se pudo registrar el movimiento.';
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  private validateItemForm(): string {
    if (!this.itemForm.name?.trim()) {
      return 'Cargá el nombre del ítem.';
    }

    if (!this.itemForm.item_kind) {
      return 'Seleccioná el tipo de ítem.';
    }

    if (!this.itemForm.category) {
      return 'Seleccioná la categoría.';
    }

    if (!this.itemForm.unit) {
      return 'Seleccioná la unidad.';
    }

    if (this.toNumber(this.itemForm.initial_quantity) < 0 || this.toNumber(this.itemForm.current_quantity) < 0) {
      return 'Las cantidades no pueden ser negativas.';
    }

    return '';
  }

  private validateMovementForm(): string {
    if (!this.movementForm.inventory) {
      return 'Seleccioná un ítem de inventario.';
    }

    if (this.toNumber(this.movementForm.quantity) <= 0) {
      return this.movementForm.movement_type === 'adjustment'
        ? 'El nuevo stock debe ser mayor o igual a cero.'
        : 'La cantidad debe ser mayor a cero.';
    }

    return '';
  }


  private validateProductForm(): string {
    if (!this.productForm.name?.trim()) {
      return 'Cargá el nombre del producto.';
    }

    if (this.toNumber(this.productForm.base_sale_price) < 0) {
      return 'El precio base no puede ser negativo.';
    }

    return '';
  }

  private validateVariantForm(): string {
    if (!this.variantForm.product) {
      return 'Seleccioná el producto de la variante.';
    }

    if (!this.variantForm.name?.trim()) {
      return 'Cargá el nombre de la variante.';
    }

    return '';
  }

  private validateBomForm(): string {
    if (!this.bomForm.product) {
      return 'Seleccioná el producto de la BOM.';
    }

    if (!this.bomForm.name?.trim()) {
      return 'Cargá el nombre de la receta.';
    }

    return '';
  }


  private validateBomItemForm(): string {
    if (!this.selectedBom?.id && !this.bomItemForm.bom) {
      return 'No se encontró la BOM seleccionada.';
    }

    const hasInventory = Boolean(this.bomItemForm.inventory);
    const hasService = Boolean(this.bomItemForm.service);
    const hasCustom = Boolean(this.bomItemForm.custom_name?.trim());

    if (!hasInventory && !hasService && !hasCustom) {
      return 'Agregá un material, un servicio o un nombre manual para la línea.';
    }

    if ((hasInventory && hasService) || (hasInventory && hasCustom) || (hasService && hasCustom)) {
      return 'La línea de BOM debe tener solo material, solo servicio o solo nombre manual.';
    }

    if (this.toNumber(this.bomItemForm.quantity) <= 0) {
      return 'La cantidad de la línea debe ser mayor a cero.';
    }

    return '';
  }

  private normalizeBomItemPayload(draft: BomItemFormModel): ProductBOMItemCreate {
    const payload: ProductBOMItemCreate = {
      bom: Number(this.selectedBom?.id || draft.bom),
      inventory: draft.inventory ? Number(draft.inventory) : null,
      service: draft.service ? Number(draft.service) : null,
      custom_name: draft.custom_name?.trim() || '',
      quantity: this.toNumber(draft.quantity),
      unit: draft.unit || 'unit',
      waste_percent: this.toNumber(draft.waste_percent),
      required: draft.required !== false,
      replaceable: draft.replaceable || false,
      notes: draft.notes || '',
    };

    if (!payload.inventory) {
      payload.inventory = null;
    }

    if (!payload.service) {
      payload.service = null;
    }

    return payload;
  }

  private validateServiceForm(): string {
    if (!this.serviceForm.name?.trim()) {
      return 'Cargá el nombre del servicio.';
    }

    if (!this.serviceForm.category) {
      return 'Seleccioná la categoría del servicio.';
    }

    return '';
  }

  private validateSupplierForm(): string {
    if (!this.supplierForm.name?.trim()) {
      return 'Cargá el nombre del proveedor.';
    }

    return '';
  }

  private getMovementSuccessMessage(type: string, material?: Material): string {
    const name = material?.name || 'inventario';

    if (type === 'entry') {
      return `Ingreso registrado para ${name}.`;
    }

    if (type === 'consumption') {
      return `Consumo registrado para ${name}.`;
    }

    return `Stock ajustado para ${name}.`;
  }

  private getEmptyItemForm(): MaterialCreate {
    return {
      sku: '',
      serial_number: '',
      name: '',
      description: '',
      image: null,
      item_kind: 'material',
      category: 'filament',
      unit: 'g',
      brand: '',
      color: '',
      supplier: '',
      purchase_date: null,
      location: '',
      initial_quantity: 0,
      current_quantity: 0,
      low_stock_alert: 0,
      minimum_purchase_quantity: 0,
      reorder_quantity: 0,
      purchase_cost: 0,
      replacement_cost: 0,
      condition_status: 'available',
      claim_status: 'none',
      useful_life_quantity: 0,
      useful_life_unit: '',
      used_life_quantity: 0,
      notes: '',
      active: true,
    };
  }

  private getEmptyMovementForm(type: 'entry' | 'consumption' | 'adjustment'): MovementFormModel {
    return {
      inventory: this.selectedMaterial?.id || null,
      movement_type: type,
      quantity: 0,
      reason: type === 'entry'
        ? 'Ingreso manual'
        : type === 'consumption'
          ? 'Consumo manual'
          : 'Ajuste manual de stock',
      notes: '',
    };
  }


  private getEmptyProductForm(): ProductFormModel {
    return {
      name: '',
      public_name: '',
      sku: '',
      slug: '',
      category: '',
      internal_description: '',
      public_description: '',
      main_image: null,
      active: true,
      visible_in_ecommerce: false,
      ecommerce_status: 'draft',
      ecommerce_featured: false,
      base_sale_price: 0,
      ecommerce_price: 0,
      wholesale_price: 0,
      reseller_price: 0,
      estimated_cost: 0,
      production_mode: 'made_to_order',
      made_to_order: true,
      stock_managed: true,
      minimum_stock: 0,
      estimated_weight_g: 0,
      estimated_print_time_minutes: 0,
      estimated_postprocess_minutes: 0,
      requires_design: false,
      requires_postprocess: false,
      requires_assembly: false,
      requires_painting: false,
      notes: '',
    };
  }

  private getEmptyVariantForm(): ProductVariantFormModel {
    return {
      product: this.products[0]?.id || null,
      name: '',
      sku: '',
      image: null,
      base_sale_price: 0,
      ecommerce_price: 0,
      wholesale_price: 0,
      reseller_price: 0,
      estimated_cost: 0,
      estimated_weight_g: 0,
      estimated_print_time_minutes: 0,
      stock_managed: true,
      active: true,
      visible_in_ecommerce: false,
      position: 0,
      notes: '',
    };
  }

  private getEmptyBomForm(): ProductBOMFormModel {
    return {
      product: this.products[0]?.id || null,
      variant: null,
      name: 'Receta principal',
      version: '1.0',
      is_default: true,
      estimated_print_time_minutes: 0,
      estimated_postprocess_minutes: 0,
      waste_percent: 0,
      active: true,
      notes: '',
    };
  }

  private getEmptyServiceForm(): ServiceFormModel {
    return {
      name: '',
      category: 'other',
      description: '',
      base_price: 0,
      hourly_price: 0,
      internal_cost: 0,
      estimated_minutes: 0,
      visible_in_quotes: true,
      visible_in_ecommerce: false,
      active: true,
      notes: '',
    };
  }

  private getEmptySupplierForm(): SupplierFormModel {
    return {
      name: '',
      cuit: '',
      contact_name: '',
      phone: '',
      email: '',
      address: '',
      notes: '',
      active: true,
    };
  }


  private getEmptyBomItemForm(bomId?: number | null): BomItemFormModel {
    const resolvedBomId = bomId ?? this.selectedBom?.id ?? null;

    return {
      bom: Number(resolvedBomId || 0),
      inventory: null,
      service: null,
      custom_name: '',
      quantity: 1,
      unit: 'g',
      waste_percent: 0,
      required: true,
      replaceable: false,
      notes: '',
    };
  }

  private materialToForm(material: Material): MaterialCreate {
    return {
      sku: material.sku || '',
      serial_number: material.serial_number || '',
      name: material.name || '',
      description: material.description || '',
      image: null,
      item_kind: material.item_kind || 'material',
      category: material.category || 'filament',
      unit: material.unit || 'g',
      brand: material.brand || '',
      color: material.color || '',
      supplier: material.supplier || '',
      supplier_ref: material.supplier_ref || null,
      purchase_date: material.purchase_date || null,
      location: material.location || '',
      initial_quantity: material.initial_quantity ?? 0,
      current_quantity: material.current_quantity ?? 0,
      low_stock_alert: material.low_stock_alert ?? 0,
      minimum_purchase_quantity: material.minimum_purchase_quantity ?? 0,
      reorder_quantity: material.reorder_quantity ?? 0,
      purchase_cost: material.purchase_cost ?? 0,
      replacement_cost: material.replacement_cost ?? 0,
      condition_status: material.condition_status || 'available',
      claim_status: material.claim_status || 'none',
      useful_life_quantity: material.useful_life_quantity ?? 0,
      useful_life_unit: material.useful_life_unit || '',
      used_life_quantity: material.used_life_quantity ?? 0,
      notes: material.notes || '',
      active: material.active !== false,
    };
  }

  private productToForm(product: Product): ProductFormModel {
    return {
      name: product.name || '',
      public_name: product.public_name || '',
      sku: product.sku || '',
      slug: product.slug || '',
      category: product.category || '',
      internal_description: product.internal_description || '',
      public_description: product.public_description || '',
      main_image: null,
      active: product.active !== false,
      visible_in_ecommerce: product.visible_in_ecommerce || false,
      ecommerce_status: product.ecommerce_status || 'draft',
      ecommerce_featured: product.ecommerce_featured || false,
      base_sale_price: product.base_sale_price || 0,
      ecommerce_price: product.ecommerce_price || 0,
      wholesale_price: product.wholesale_price || 0,
      reseller_price: product.reseller_price || 0,
      estimated_cost: product.estimated_cost || 0,
      production_mode: product.production_mode || 'made_to_order',
      made_to_order: product.made_to_order !== false,
      stock_managed: product.stock_managed !== false,
      minimum_stock: product.minimum_stock || 0,
      estimated_weight_g: product.estimated_weight_g || 0,
      estimated_print_time_minutes: product.estimated_print_time_minutes || 0,
      estimated_postprocess_minutes: product.estimated_postprocess_minutes || 0,
      requires_design: product.requires_design || false,
      requires_postprocess: product.requires_postprocess || false,
      requires_assembly: product.requires_assembly || false,
      requires_painting: product.requires_painting || false,
      notes: product.notes || '',
    };
  }

  private variantToForm(variant: ProductVariant): ProductVariantFormModel {
    return {
      product: variant.product || null,
      name: variant.name || '',
      sku: variant.sku || '',
      image: null,
      base_sale_price: variant.base_sale_price || 0,
      ecommerce_price: variant.ecommerce_price || 0,
      wholesale_price: variant.wholesale_price || 0,
      reseller_price: variant.reseller_price || 0,
      estimated_cost: variant.estimated_cost || 0,
      estimated_weight_g: variant.estimated_weight_g || 0,
      estimated_print_time_minutes: variant.estimated_print_time_minutes || 0,
      stock_managed: variant.stock_managed !== false,
      active: variant.active !== false,
      visible_in_ecommerce: variant.visible_in_ecommerce || false,
      position: variant.position || 0,
      notes: variant.notes || '',
    };
  }

  private bomToForm(bom: ProductBOM): ProductBOMFormModel {
    return {
      product: bom.product || null,
      variant: bom.variant || null,
      name: bom.name || 'Receta principal',
      version: bom.version || '1.0',
      is_default: bom.is_default || false,
      estimated_print_time_minutes: bom.estimated_print_time_minutes || 0,
      estimated_postprocess_minutes: bom.estimated_postprocess_minutes || 0,
      waste_percent: bom.waste_percent || 0,
      active: bom.active !== false,
      notes: bom.notes || '',
    };
  }

  private serviceToForm(service: ServiceCatalog): ServiceFormModel {
    return {
      name: service.name || '',
      category: service.category || 'other',
      description: service.description || '',
      base_price: service.base_price || 0,
      hourly_price: service.hourly_price || 0,
      internal_cost: service.internal_cost || 0,
      estimated_minutes: service.estimated_minutes || 0,
      visible_in_quotes: service.visible_in_quotes !== false,
      visible_in_ecommerce: service.visible_in_ecommerce || false,
      active: service.active !== false,
      notes: service.notes || '',
    };
  }

  private supplierToForm(supplier: Supplier): SupplierFormModel {
    return {
      name: supplier.name || '',
      cuit: supplier.cuit || '',
      contact_name: supplier.contact_name || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || '',
      notes: supplier.notes || '',
      active: supplier.active !== false,
    };
  }

  private replaceProductInState(updated: Product): void {
    const index = this.products.findIndex((item) => item.id === updated.id);
    if (index >= 0) {
      this.products[index] = updated;
    } else {
      this.products.unshift(updated);
    }
  }

  private replaceVariantInState(updated: ProductVariant): void {
    const index = this.variants.findIndex((item) => item.id === updated.id);
    if (index >= 0) {
      this.variants[index] = updated;
    } else {
      this.variants.unshift(updated);
    }
  }

  private replaceBomInState(updated: ProductBOM): void {
    const index = this.boms.findIndex((item) => item.id === updated.id);
    if (index >= 0) {
      this.boms[index] = updated;
    } else {
      this.boms.unshift(updated);
    }
  }

  private replaceServiceInState(updated: ServiceCatalog): void {
    const index = this.services.findIndex((item) => item.id === updated.id);
    if (index >= 0) {
      this.services[index] = updated;
    } else {
      this.services.unshift(updated);
    }
  }

  private replaceSupplierInState(updated: Supplier): void {
    const index = this.suppliers.findIndex((item) => item.id === updated.id);
    if (index >= 0) {
      this.suppliers[index] = updated;
    } else {
      this.suppliers.unshift(updated);
    }
  }

  /* =========================
     KPIS
  ========================= */

  getTotalItemsCount(): number {
    return this.toNumber(this.stats.total_items) || this.materials.length;
  }

  getInventoryValue(): number {
    const explicit = this.toNumber(this.stats.inventory_value);

    if (explicit > 0) {
      return explicit;
    }

    return this.materials.reduce(
      (sum, item) => sum + this.getInventoryItemValue(item),
      0,
    );
  }

  getInventoryItemValue(material: Material): number {
    const explicit = this.toNumber(material.inventory_value);

    if (explicit > 0) {
      return explicit;
    }

    return this.getCurrentQuantity(material) * this.getUnitCost(material);
  }

  getPhysicalStockValue(): number {
    return this.materials
      .filter((item) => ['material', 'consumable', 'spare_part', 'packaging'].includes(item.item_kind))
      .reduce((sum, item) => sum + this.getInventoryItemValue(item), 0);
  }

  getAssetsStockValue(): number {
    return this.materials
      .filter((item) => ['tool', 'asset'].includes(item.item_kind))
      .reduce((sum, item) => sum + this.getInventoryItemValue(item), 0);
  }

  getCriticalCount(): number {
    return this.materials.filter((item) =>
      ['low_stock', 'out_of_stock'].includes(this.getStockStatus(item)) ||
      item.needs_replacement ||
      Boolean(item.claim_status && item.claim_status !== 'none')
    ).length;
  }

  getLowStockCount(): number {
    return this.materials.filter((item) => this.getStockStatus(item) === 'low_stock').length;
  }

  getOutOfStockCount(): number {
    return this.materials.filter((item) => this.getStockStatus(item) === 'out_of_stock').length;
  }

  getActiveMaterialsCount(): number {
    return this.materials.filter((material) => material.active).length;
  }

  getReservedItemsCount(): number {
    const explicit = this.toNumber(this.stats.reserved_items);

    if (explicit > 0) {
      return explicit;
    }

    return this.materials.filter((item) => this.getReservedQuantity(item) > 0).length;
  }

  getReservedQuantityTotal(): number {
    return this.materials.reduce((sum, item) => sum + this.getReservedQuantity(item), 0);
  }

  getMovementsThisMonth(): number {
    return this.toNumber(this.stats.movements_this_month) || this.movements.filter((movement) => this.isCurrentMonth(movement.created_at)).length;
  }

  getEntryMovementsThisMonth(): number {
    return this.movements.filter((movement) => movement.movement_type === 'entry' && this.isCurrentMonth(movement.created_at)).length;
  }

  getConsumptionMovementsThisMonth(): number {
    return this.movements.filter((movement) => movement.movement_type === 'consumption' && this.isCurrentMonth(movement.created_at)).length;
  }

  getInventoryStateItems(): InventoryStateItem[] {
    const total = Math.max(this.materials.length, 1);
    const available = this.materials.filter((item) => this.getStockStatus(item) === 'available_stock').length;
    const low = this.getLowStockCount();
    const out = this.getOutOfStockCount();
    const inactive = this.materials.filter((item) => this.getStockStatus(item) === 'inactive').length;

    return [
      { key: 'available_stock', label: 'Stock disponible', count: available, percent: Math.round((available / total) * 100), color: '#16a34a' },
      { key: 'low_stock', label: 'Bajo stock', count: low, percent: Math.round((low / total) * 100), color: '#f59e0b' },
      { key: 'out_of_stock', label: 'Sin stock', count: out, percent: Math.round((out / total) * 100), color: '#dc2626' },
      { key: 'inactive', label: 'Inactivos', count: inactive, percent: Math.round((inactive / total) * 100), color: '#94a3b8' },
    ];
  }

  getInventoryDonutBackground(): string {
    const items = this.getInventoryStateItems();
    let cursor = 0;
    const stops: string[] = [];

    items.forEach((item) => {
      const start = cursor;
      const end = cursor + item.percent;

      if (item.count > 0) {
        stops.push(`${item.color} ${start}% ${end}%`);
      }

      cursor = end;
    });

    if (!stops.length) {
      return 'conic-gradient(#e2e8f0 0 100%)';
    }

    if (cursor < 100) {
      stops.push(`#e2e8f0 ${cursor}% 100%`);
    }

    return `conic-gradient(${stops.join(', ')})`;
  }

  /* =========================
     STOCK HELPERS
  ========================= */

  getCurrentQuantity(material: Material): number {
    return this.toNumber(
      material.current_quantity ??
      material.current_stock ??
      material.current_weight_g ??
      0
    );
  }

  getReservedQuantity(material: Material): number {
    return this.toNumber(material.reserved_quantity);
  }

  getAvailableQuantity(material: Material): number {
    const explicit = material.available_quantity;

    if (explicit !== undefined && explicit !== null) {
      return this.toNumber(explicit);
    }

    return Math.max(0, this.getCurrentQuantity(material) - this.getReservedQuantity(material));
  }

  getMinimumStock(material: Material): number {
    return this.toNumber(
      material.low_stock_alert ??
      material.minimum_stock ??
      material.low_stock_alert_g ??
      0
    );
  }

  getUnitCost(material: Material): number {
    return this.toNumber(
      material.cost_per_unit ??
      material.unit_cost ??
      material.cost_per_gram ??
      0
    );
  }

  getStockStatus(material: Material): InventoryStatusFilter {
    if (!material.active) {
      return 'inactive';
    }

    if (material.stock_status) {
      return material.stock_status as InventoryStatusFilter;
    }

    const available = this.getAvailableQuantity(material);
    const minimum = this.getMinimumStock(material);

    if (available <= 0) {
      return 'out_of_stock';
    }

    if (minimum > 0 && available <= minimum) {
      return 'low_stock';
    }

    return 'available_stock';
  }

  getStockLabel(material: Material): string {
    const status = this.getStockStatus(material);

    const labels: Record<string, string> = {
      available_stock: 'Óptimo',
      low_stock: 'Bajo',
      out_of_stock: 'Sin stock',
      inactive: 'Inactivo',
    };

    return material.stock_status_label || labels[status] || status;
  }

  getStockClass(material: Material): string {
    const status = this.getStockStatus(material);

    if (status === 'available_stock') {
      return 'ok';
    }

    if (status === 'low_stock') {
      return 'low';
    }

    if (status === 'out_of_stock') {
      return 'out';
    }

    return 'inactive';
  }

  getQuantityLabel(value: string | number | null | undefined, unit?: string | null): string {
    const formatted = new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: 2,
    }).format(this.toNumber(value));

    return `${formatted} ${unit || ''}`.trim();
  }

  getMaterialInitials(material: Material): string {
    return material.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'IN';
  }

  getItemKindLabel(value: string | null | undefined): string {
    return this.itemKindOptions.find((item) => item.value === value)?.label || value || '-';
  }

  getCategoryLabel(value: string | null | undefined): string {
    return this.categoryOptions.find((item) => item.value === value)?.label || value || '-';
  }

  getConditionLabel(value: string | null | undefined): string {
    return this.conditionOptions.find((item) => item.value === value)?.label || value || '-';
  }

  getColorSwatch(value: string | null | undefined): string {
    const color = this.normalize(value);

    const colorMap: Record<string, string> = {
      negro: '#111827',
      black: '#111827',
      blanco: '#ffffff',
      white: '#ffffff',
      rojo: '#dc2626',
      red: '#dc2626',
      azul: '#2563eb',
      blue: '#2563eb',
      verde: '#16a34a',
      green: '#16a34a',
      gris: '#94a3b8',
      gray: '#94a3b8',
      grey: '#94a3b8',
      amarillo: '#f59e0b',
      yellow: '#f59e0b',
      naranja: '#f97316',
      orange: '#f97316',
      violeta: '#7c3aed',
      purple: '#7c3aed',
      transparente: '#f8fafc',
      transparent: '#f8fafc',
    };

    return colorMap[color] || '#94a3b8';
  }

  isLightColor(value: string | null | undefined): boolean {
    const normalized = this.normalize(value);
    return ['blanco', 'white', 'transparente', 'transparent'].includes(normalized);
  }

  /* =========================
     SIDE DATA
  ========================= */

  getRecentEntries(limit = 5): InventoryMovement[] {
    return this.movements
      .filter((movement) => movement.movement_type === 'entry')
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .slice(0, limit);
  }

  getSelectedMovements(limit = 6): InventoryMovement[] {
    if (!this.selectedMaterial) {
      return [];
    }

    return this.movements
      .filter((movement) => movement.inventory === this.selectedMaterial?.id)
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .slice(0, limit);
  }

  getOpenSelectedReservations(): InventoryReservation[] {
    return this.selectedReservations.filter((reservation) => ['active', 'partially_consumed'].includes(reservation.status));
  }

  getSuggestedReorderQuantity(material: Material): number {
    const explicit = this.toNumber(material.reorder_quantity);

    if (explicit > 0) {
      return explicit;
    }

    const minimumPurchase = this.toNumber(material.minimum_purchase_quantity);

    if (minimumPurchase > 0) {
      return minimumPurchase;
    }

    const minimum = this.getMinimumStock(material);

    if (minimum > 0) {
      return minimum * 2;
    }

    return 0;
  }

  /* =========================
     CONSUMPTION ANALYSIS
  ========================= */

  getFilteredConsumptionMovements(): InventoryMovement[] {
    const days = this.toNumber(this.consumptionPeriodDays) || 30;
    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    return this.movements.filter((movement) => {
      if (movement.movement_type !== 'consumption') {
        return false;
      }

      const date = new Date(movement.created_at);

      if (Number.isNaN(date.getTime()) || date < since) {
        return false;
      }

      const material = this.getMaterialById(movement.inventory);

      if (!material) {
        return false;
      }

      const matchesKind = this.consumptionKind === 'all' || material.item_kind === this.consumptionKind;
      const matchesCategory = this.consumptionCategory === 'all' || material.category === this.consumptionCategory;
      const matchesBrand = this.consumptionBrand === 'all' || material.brand === this.consumptionBrand;
      const matchesColor = this.consumptionColor === 'all' || material.color === this.consumptionColor;

      return matchesKind && matchesCategory && matchesBrand && matchesColor;
    });
  }

  getConsumptionRows(): ConsumptionRow[] {
    const movements = this.getFilteredConsumptionMovements();
    const groups = new Map<string, { label: string; quantity: number; units: Set<string> }>();

    movements.forEach((movement) => {
      const material = this.getMaterialById(movement.inventory);

      if (!material) {
        return;
      }

      const key = this.getConsumptionGroupKey(material);
      const label = this.getConsumptionGroupLabel(material);
      const unit = material.unit || movement.inventory_unit || '';

      const current = groups.get(key) || {
        label,
        quantity: 0,
        units: new Set<string>(),
      };

      current.quantity += this.toNumber(movement.quantity);

      if (unit) {
        current.units.add(unit);
      }

      groups.set(key, current);
    });

    const total = Array.from(groups.values()).reduce((sum, row) => sum + row.quantity, 0) || 1;
    const tones = ['purple', 'blue', 'orange', 'green', 'slate'];

    return Array.from(groups.entries())
      .map(([key, value], index) => ({
        key,
        label: value.label,
        quantity: value.quantity,
        unit: value.units.size === 1 ? Array.from(value.units)[0] : 'mix',
        percent: Math.round((value.quantity / total) * 100),
        tone: tones[index % tones.length],
      }))
      .sort((a, b) => b.quantity - a.quantity);
  }

  getConsumptionTotal(): number {
    return this.getConsumptionRows().reduce((sum, row) => sum + row.quantity, 0);
  }

  getConsumptionBarWidth(row: ConsumptionRow): string {
    const max = Math.max(...this.getConsumptionRows().map((item) => item.quantity), 1);
    return `${Math.max(4, (row.quantity / max) * 100)}%`;
  }

  private getConsumptionGroupKey(material: Material): string {
    if (this.consumptionGroupBy === 'item') {
      return `item-${material.id}`;
    }

    return String((material as any)[this.consumptionGroupBy] || 'Sin dato');
  }

  private getConsumptionGroupLabel(material: Material): string {
    if (this.consumptionGroupBy === 'item') {
      return material.name;
    }

    if (this.consumptionGroupBy === 'category') {
      return this.getCategoryLabel(material.category);
    }

    if (this.consumptionGroupBy === 'item_kind') {
      return this.getItemKindLabel(material.item_kind);
    }

    return String((material as any)[this.consumptionGroupBy] || 'Sin dato');
  }

  private getMaterialById(id: number | string | null | undefined): Material | null {
    return this.materials.find((item) => item.id === Number(id)) || null;
  }

  getProductName(productId: number | string | null | undefined): string {
    return this.products.find((product) => product.id === Number(productId))?.display_name ||
      this.products.find((product) => product.id === Number(productId))?.name ||
      '-';
  }

  getProductVariantsForForm(productId: number | null | undefined): ProductVariant[] {
    if (!productId) {
      return [];
    }

    return this.variants.filter((variant) => variant.product === Number(productId));
  }

  getVariantsForProduct(productId: number | string | null | undefined): ProductVariant[] {
    if (!productId) {
      return [];
    }

    return this.variants.filter((variant) => variant.product === Number(productId));
  }

  getBomsForProduct(productId: number | string | null | undefined): ProductBOM[] {
    if (!productId) {
      return [];
    }

    return this.boms.filter((bom) => bom.product === Number(productId));
  }

  getActiveProductsCount(): number {
    return this.products.filter((product) => product.active).length;
  }

  getActiveServicesCount(): number {
    return this.services.filter((service) => service.active).length;
  }

  getActiveSuppliersCount(): number {
    return this.suppliers.filter((supplier) => supplier.active).length;
  }

  getProductImage(product: Product): string | null {
    const active = this.getActiveProductGalleryImage(product);

    return active?.url || product.main_image || null;
  }

  getProductGalleryImages(product: Product | null = this.selectedProduct): Array<{ url: string; label: string; source: 'main' | 'gallery'; image?: ProductImage }> {
    if (!product) {
      return [];
    }

    const result: Array<{ url: string; label: string; source: 'main' | 'gallery'; image?: ProductImage }> = [];

    if (product.main_image) {
      result.push({
        url: String(product.main_image),
        label: 'Foto principal',
        source: 'main',
      });
    }

    const gallery = [...(product.images || [])]
      .filter((image) => Boolean(image.image))
      .sort((a, b) => (a.position || 0) - (b.position || 0));

    gallery.forEach((image, index) => {
      const duplicateMain = product.main_image && String(product.main_image) === String(image.image);

      if (duplicateMain) {
        return;
      }

      result.push({
        url: String(image.image),
        label: image.alt_text || `Imagen ${index + 1}`,
        source: 'gallery',
        image,
      });
    });

    return result;
  }

  getActiveProductGalleryImage(product: Product | null = this.selectedProduct): { url: string; label: string; source: 'main' | 'gallery'; image?: ProductImage } | null {
    const images = this.getProductGalleryImages(product);

    if (!images.length) {
      return null;
    }

    const safeIndex = Math.min(Math.max(this.selectedProductImageIndex, 0), images.length - 1);

    return images[safeIndex];
  }

  selectProductGalleryImage(index: number): void {
    this.selectedProductImageIndex = index;
  }

  previousProductImage(): void {
    const total = this.getProductGalleryImages().length;

    if (!total) {
      return;
    }

    this.selectedProductImageIndex = (this.selectedProductImageIndex - 1 + total) % total;
  }

  nextProductImage(): void {
    const total = this.getProductGalleryImages().length;

    if (!total) {
      return;
    }

    this.selectedProductImageIndex = (this.selectedProductImageIndex + 1) % total;
  }

  private safeFileName(value: string): string {
    return String(value || 'imagen')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'imagen';
  }

  getProductInitials(product: Product): string {
    const source = product.display_name || product.public_name || product.name || 'PR';

    return source
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'PR';
  }

  getServiceCategoryLabel(value: string | null | undefined): string {
    return this.serviceCategoryOptions.find((option) => option.value === value)?.label || value || '-';
  }

  getProductModeLabel(value: string | null | undefined): string {
    const labels: Record<string, string> = {
      made_to_order: 'Bajo pedido',
      stock_product: 'Con stock',
      custom_product: 'Personalizado',
      external_product: 'Comprado / revendido',
      digital_file: 'Archivo digital',
    };

    return labels[value || ''] || value || '-';
  }

  getBomVariantName(bom: ProductBOM): string {
    if (bom.variant_name) {
      return bom.variant_name;
    }

    if (bom.variant) {
      return this.variants.find((variant) => variant.id === Number(bom.variant))?.name || `Variante #${bom.variant}`;
    }

    return 'Sin variante';
  }

  getMovementRows(limit = 50): InventoryMovement[] {
    return [...this.movements]
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .slice(0, limit);
  }

  getModalTitle(): string {
    const titles: Record<string, string> = {
      item: 'Nuevo ítem de inventario',
      entry: 'Registrar ingreso',
      consumption: 'Registrar consumo',
      adjustment: 'Ajustar stock',
      product: 'Nuevo producto',
      variant: 'Nueva variante',
      bom: 'Nueva BOM / receta',
      service: 'Nuevo servicio',
      supplier: 'Nuevo proveedor',
    };

    return this.activeModal ? titles[this.activeModal] || 'Inventario' : 'Inventario';
  }

  /* =========================
     FORMATTERS
  ========================= */

  formatDate(value: string | Date | null | undefined): string {
    if (!value) {
      return '-';
    }

    const date = value instanceof Date ? value : new Date(value);

    if (Number.isNaN(date.getTime())) {
      return '-';
    }

    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }

  money(value: number | string | null | undefined): string {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(this.toNumber(value));
  }

  number(value: number | string | null | undefined, digits = 0): string {
    return new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: digits,
    }).format(this.toNumber(value));
  }


  percent(value: number | string | null | undefined): string {
    return `${new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: 1,
    }).format(this.toNumber(value))}%`;
  }

  getMovementToneClass(type: string): string {
    if (['entry', 'return', 'refund'].includes(type)) {
      return 'movement-positive';
    }

    if (['consumption', 'loss', 'damage', 'loan'].includes(type)) {
      return 'movement-negative';
    }

    if (type === 'adjustment') {
      return 'movement-adjustment';
    }

    return 'movement-neutral';
  }

  getMovementTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      entry: 'Ingreso',
      consumption: 'Consumo',
      adjustment: 'Ajuste',
      loss: 'Merma',
      damage: 'Daño',
      loan: 'Préstamo',
      return: 'Devolución',
      claim: 'Reclamo',
      refund: 'Reembolso',
      transfer: 'Transferencia',
      reservation: 'Reserva',
      release: 'Liberación',
    };

    return labels[type] || type;
  }

  getMovementSign(type: string): string {
    if (['entry', 'return', 'refund'].includes(type)) {
      return '+';
    }

    if (['consumption', 'loss', 'damage', 'loan'].includes(type)) {
      return '-';
    }

    return '';
  }

  private normalize(value: string | number | null | undefined): string {
    return (value ?? '')
      .toString()
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  private toNumber(value: string | number | null | undefined): number {
    const numberValue = Number(value || 0);
    return Number.isFinite(numberValue) ? numberValue : 0;
  }

  private isCurrentMonth(value: string | Date | null | undefined): boolean {
    if (!value) {
      return false;
    }

    const date = value instanceof Date ? value : new Date(value);
    const now = new Date();

    if (Number.isNaN(date.getTime())) {
      return false;
    }

    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }

  private inferUnitFromCategory(category?: string | null): string {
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

  private extractBackendError(error: any): string {
    if (!error?.error) {
      return '';
    }

    if (typeof error.error === 'string') {
      return error.error;
    }

    if (error.error.detail) {
      return String(error.error.detail);
    }

    const messages: string[] = [];

    Object.keys(error.error).forEach((key) => {
      const value = error.error[key];

      if (Array.isArray(value)) {
        messages.push(`${key}: ${value.join(', ')}`);
      } else if (typeof value === 'string') {
        messages.push(`${key}: ${value}`);
      } else if (value !== null && value !== undefined) {
        messages.push(`${key}: ${JSON.stringify(value)}`);
      }
    });

    return messages.join(' | ');
  }

  /* =========================
     TRACK BY
  ========================= */

  trackMaterial(index: number, material: Material): number {
    return material.id;
  }

  trackMovement(index: number, movement: InventoryMovement): number {
    return movement.id;
  }

  trackReservation(index: number, reservation: InventoryReservation): number {
    return reservation.id;
  }

  trackBatch(index: number, batch: InventoryBatch): number {
    return batch.id;
  }

  trackProduct(index: number, product: Product): number {
    return product.id;
  }

  trackVariant(index: number, variant: ProductVariant): number {
    return variant.id;
  }

  trackBom(index: number, bom: ProductBOM): number {
    return bom.id;
  }

  trackService(index: number, service: ServiceCatalog): number {
    return service.id;
  }

  trackSupplier(index: number, supplier: Supplier): number {
    return supplier.id;
  }

  trackOption(index: number, option: OptionItem): string {
    return option.value;
  }

  trackState(index: number, state: InventoryStateItem): string {
    return state.key;
  }

  trackConsumption(index: number, row: ConsumptionRow): string {
    return row.key;
  }
}
