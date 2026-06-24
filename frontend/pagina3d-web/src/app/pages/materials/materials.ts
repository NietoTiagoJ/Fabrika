import { Component, OnInit, ChangeDetectorRef, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';

import {
  MaterialsService,
  Material,
  MaterialCreate,
  InventoryMovement
} from '../../core/services/materials';

@Component({
  selector: 'app-materials',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './materials.html',
  styleUrl: './materials.scss'
})
export class Materials implements OnInit {

  materials: Material[] = [];
  filteredMaterials: Material[] = [];

  reorderSuggestions: Material[] = [];
  movements: InventoryMovement[] = [];

  stats: any = {};

  selectedMaterial: Material | null = null;

  loading = true;
  saving = false;
  showForm = false;

  search = '';

  filterCategory = 'all';
  filterStatus = 'all';

  newMaterial: MaterialCreate = {
    name: '',
    material_type: 'pla',
    brand: '',
    color: '',
    initial_weight_g: 1000,
    current_weight_g: 1000,
    purchase_cost: 0,
    low_stock_alert_g: 100,
    active: true
  };

  constructor(
    private materialsService: MaterialsService,
    private zone: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadInventory();
  }

  loadInventory(): void {

    this.loading = true;

    forkJoin({
      materials: this.materialsService.getMaterials(),
      stats: this.materialsService.getStats(),
      reorder: this.materialsService.getReorderSuggestions(),
      movements: this.materialsService.getMovements()
    }).subscribe({

      next: (response) => {

        this.zone.run(() => {

          this.materials = response.materials;
          this.filteredMaterials = [...response.materials];

          this.stats = response.stats;

          this.reorderSuggestions = response.reorder;
          this.movements = response.movements;

          this.selectedMaterial =
            this.materials.length > 0
              ? this.materials[0]
              : null;

          this.loading = false;
          this.cdr.detectChanges();

        });

      },

      error: (error) => {

        console.error(error);

        this.loading = false;

      }

    });

  }

  filterMaterials(): void {

    this.filteredMaterials = this.materials.filter(material => {

      const searchMatch =
        this.search.length === 0 ||
        material.name
          .toLowerCase()
          .includes(this.search.toLowerCase());

      const categoryMatch =
        this.filterCategory === 'all' ||
        material.material_type === this.filterCategory;

      const statusMatch =
        this.filterStatus === 'all' ||
        this.getStockStatus(material) === this.filterStatus;

      return (
        searchMatch &&
        categoryMatch &&
        statusMatch
      );

    });

  }

  selectMaterial(material: Material): void {

    this.selectedMaterial = material;

  }

  getStock(material: Material): number {

    return Number(
      material.current_stock ??
      material.current_weight_g ??
      0
    );

  }

  getMinimumStock(material: Material): number {

    return Number(
      material.minimum_stock ??
      material.low_stock_alert_g ??
      0
    );

  }

  getStockStatus(material: Material): string {

    const stock = this.getStock(material);
    const minimum = this.getMinimumStock(material);

    if (stock <= 0) {
      return 'out';
    }

    if (stock <= minimum) {
      return 'low';
    }

    return 'ok';

  }

  getStockLabel(material: Material): string {

    const status = this.getStockStatus(material);

    if (status === 'out') {
      return 'Sin stock';
    }

    if (status === 'low') {
      return 'Bajo';
    }

    return 'Óptimo';

  }

  getInventoryValue(): number {

    return this.materials.reduce(
      (sum, item) =>
        sum +
        (
          Number(item.current_stock || 0) *
          Number(item.unit_cost || 0)
        ),
      0
    );

  }

  getLowStockCount(): number {

    return this.materials.filter(
      material =>
        this.getStockStatus(material) === 'low'
    ).length;

  }

  getOutOfStockCount(): number {

    return this.materials.filter(
      material =>
        this.getStockStatus(material) === 'out'
    ).length;

  }

  getActiveMaterialsCount(): number {

    return this.materials.filter(
      material => material.active
    ).length;

  }

  getMaterialInitials(material: Material): string {

    return material.name
      .substring(0, 2)
      .toUpperCase();

  }

  createMaterial(): void {

    this.saving = true;

    this.materialsService
      .createMaterial(this.newMaterial)
      .subscribe({

        next: () => {

          this.saving = false;
          this.showForm = false;

          this.loadInventory();

        },

        error: (error) => {

          console.error(error);
          this.saving = false;

        }

      });

  }

  money(value: number | string | null | undefined): string {

    const numberValue = Number(value || 0);

    return numberValue.toLocaleString(
      'es-AR',
      {
        style: 'currency',
        currency: 'ARS'
      }
    );

  }

}