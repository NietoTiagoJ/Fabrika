import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
  Printer,
  PrinterFilters,
  PrinterMaintenance,
  PrinterMaintenancePayload,
  PrinterMaintenanceStatus,
  PrinterMaintenanceType,
  PrinterModel,
  PrinterModelFilters,
  PrinterModelPayload,
  PrinterPayload,
  PrintersService,
  PrinterStats,
  PrinterStatus,
  PrinterStatusLog,
  PrinterStatusLogFilters,
  PrinterTechnology,
  PrinterUsageLog,
  PrinterUsagePayload,
} from '../../core/services/printers';

type PrintersTab =
  | 'overview'
  | 'models'
  | 'printers'
  | 'maintenance'
  | 'usage'
  | 'statusLogs';

type DrawerType =
  | 'none'
  | 'printerModel'
  | 'printer'
  | 'maintenance'
  | 'usage'
  | 'statusLog';

type DrawerMode = 'create' | 'edit' | 'detail';

@Component({
  selector: 'app-printers',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './printers.html',
  styleUrl: './printers.scss',
})
export class Printers implements OnInit {
  activeTab: PrintersTab = 'overview';

  printerModels: PrinterModel[] = [];
  printers: Printer[] = [];
  maintenanceLogs: PrinterMaintenance[] = [];
  usageLogs: PrinterUsageLog[] = [];
  statusLogs: PrinterStatusLog[] = [];

  selectedModel: PrinterModel | null = null;
  selectedPrinter: Printer | null = null;
  selectedMaintenance: PrinterMaintenance | null = null;
  selectedUsage: PrinterUsageLog | null = null;
  selectedStatusLog: PrinterStatusLog | null = null;

  selectedPrinterUsage: PrinterUsageLog[] = [];
  selectedPrinterMaintenance: PrinterMaintenance[] = [];
  selectedPrinterStatusLogs: PrinterStatusLog[] = [];

  stats: PrinterStats | null = null;

  loading = true;
  loadingModels = false;
  loadingPrinters = false;
  loadingMaintenance = false;
  loadingUsage = false;
  loadingStatusLogs = false;
  saving = false;

  error = '';
  drawerError = '';

  activeDrawer: DrawerType = 'none';
  drawerMode: DrawerMode = 'detail';

  modelFilters: PrinterModelFilters = {
    active: true,
    technology: '',
    search: '',
  };

  printerFilters: PrinterFilters = {
    active: true,
    status: '',
    printer_model: '',
    technology: '',
    search: '',
  };

  maintenanceFilters = {
    printer: '' as number | '',
    maintenance_type: '' as PrinterMaintenanceType | '',
    status: '' as PrinterMaintenanceStatus | '',
  };

  usageFilters = {
    printer: '' as number | '',
  };

  statusLogFilters: PrinterStatusLogFilters = {
    printer: '',
    new_status: '',
  };

  modelForm: PrinterModelPayload = this.getEmptyModelForm();
  printerForm: PrinterPayload = this.getEmptyPrinterForm();
  maintenanceForm: PrinterMaintenancePayload = this.getEmptyMaintenanceForm();
  usageForm: PrinterUsagePayload = this.getEmptyUsageForm();

  quickHoursForm = {
    hours: 0,
    material_used: 0,
    notes: '',
    set_available_after: true,
  };

  statusChangeForm = {
    status: 'available' as PrinterStatus,
    reason: '',
  };

  readonly technologyOptions: Array<{ value: PrinterTechnology; label: string }> = [
    { value: 'fdm', label: 'FDM / Filamento' },
    { value: 'sla', label: 'SLA / Resina' },
    { value: 'sls', label: 'SLS' },
    { value: 'cnc', label: 'CNC' },
    { value: 'laser', label: 'Láser' },
    { value: 'other', label: 'Otra' },
  ];

  readonly statusOptions: Array<{ value: PrinterStatus; label: string }> = [
    { value: 'available', label: 'Disponible' },
    { value: 'reserved', label: 'Reservada' },
    { value: 'printing', label: 'Imprimiendo' },
    { value: 'maintenance', label: 'Mantenimiento' },
    { value: 'offline', label: 'Fuera de servicio' },
  ];

  readonly maintenanceTypeOptions: Array<{ value: PrinterMaintenanceType; label: string }> = [
    { value: 'cleaning', label: 'Limpieza' },
    { value: 'calibration', label: 'Calibración' },
    { value: 'repair', label: 'Reparación' },
    { value: 'part_replacement', label: 'Cambio de pieza' },
    { value: 'preventive', label: 'Preventivo' },
    { value: 'corrective', label: 'Correctivo' },
    { value: 'other', label: 'Otro' },
  ];

  readonly maintenanceStatusOptions: Array<{ value: PrinterMaintenanceStatus; label: string }> = [
    { value: 'scheduled', label: 'Programado' },
    { value: 'completed', label: 'Completado' },
    { value: 'cancelled', label: 'Cancelado' },
  ];

  constructor(private printersService: PrintersService) {}

  ngOnInit(): void {
    this.loadAll();
  }

  /* =========================
     LOAD
  ========================= */

  loadAll(): void {
    this.loading = true;
    this.error = '';

    this.loadStats();
    this.loadPrinterModels();
    this.loadPrinters();
    this.loadMaintenanceLogs();
    this.loadUsageLogs();
    this.loadStatusLogs();

    setTimeout(() => {
      this.loading = false;
    }, 250);
  }

  loadStats(): void {
    this.printersService.getPrinterStats().subscribe({
      next: (response) => {
        this.stats = response;
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
      },
    });
  }

  loadPrinterModels(): void {
    this.loadingModels = true;

    this.printersService.getPrinterModels(this.modelFilters).subscribe({
      next: (response) => {
        this.printerModels = response;
        this.loadingModels = false;
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
        this.error = 'No se pudieron cargar los modelos de impresora.';
        this.loadingModels = false;
      },
    });
  }

  loadPrinters(): void {
    this.loadingPrinters = true;

    this.printersService.getPrinters(this.printerFilters).subscribe({
      next: (response) => {
        this.printers = response;
        this.loadingPrinters = false;
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
        this.error = 'No se pudieron cargar las impresoras.';
        this.loadingPrinters = false;
      },
    });
  }

  loadMaintenanceLogs(): void {
    this.loadingMaintenance = true;

    this.printersService.getMaintenanceLogs(this.maintenanceFilters).subscribe({
      next: (response) => {
        this.maintenanceLogs = response;
        this.loadingMaintenance = false;
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
        this.loadingMaintenance = false;
      },
    });
  }

  loadUsageLogs(): void {
    this.loadingUsage = true;

    this.printersService.getUsageLogs(this.usageFilters).subscribe({
      next: (response) => {
        this.usageLogs = response;
        this.loadingUsage = false;
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
        this.loadingUsage = false;
      },
    });
  }

  loadStatusLogs(): void {
    this.loadingStatusLogs = true;

    this.printersService.getStatusLogs(this.statusLogFilters).subscribe({
      next: (response) => {
        this.statusLogs = response;
        this.loadingStatusLogs = false;
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
        this.loadingStatusLogs = false;
      },
    });
  }

  reloadCurrentTab(): void {
    if (this.activeTab === 'models') {
      this.loadPrinterModels();
      return;
    }

    if (this.activeTab === 'printers') {
      this.loadPrinters();
      return;
    }

    if (this.activeTab === 'maintenance') {
      this.loadMaintenanceLogs();
      return;
    }

    if (this.activeTab === 'usage') {
      this.loadUsageLogs();
      return;
    }

    if (this.activeTab === 'statusLogs') {
      this.loadStatusLogs();
      return;
    }

    this.loadAll();
  }

  /* =========================
     TABS
  ========================= */

  setActiveTab(tab: PrintersTab): void {
    this.activeTab = tab;

    if (tab === 'models') {
      this.loadPrinterModels();
    }

    if (tab === 'printers') {
      this.loadPrinters();
    }

    if (tab === 'maintenance') {
      this.loadMaintenanceLogs();
    }

    if (tab === 'usage') {
      this.loadUsageLogs();
    }

    if (tab === 'statusLogs') {
      this.loadStatusLogs();
    }
  }

  isTabActive(tab: PrintersTab): boolean {
    return this.activeTab === tab;
  }

  /* =========================
     DRAWERS
  ========================= */

  openCreateModelDrawer(): void {
    this.drawerMode = 'create';
    this.activeDrawer = 'printerModel';
    this.selectedModel = null;
    this.modelForm = this.getEmptyModelForm();
    this.drawerError = '';
  }

  openEditModelDrawer(model: PrinterModel): void {
    this.drawerMode = 'edit';
    this.activeDrawer = 'printerModel';
    this.selectedModel = model;
    this.modelForm = this.mapModelToForm(model);
    this.drawerError = '';
  }

  openCreatePrinterDrawer(): void {
    this.drawerMode = 'create';
    this.activeDrawer = 'printer';
    this.selectedPrinter = null;
    this.printerForm = this.getEmptyPrinterForm();
    this.drawerError = '';
  }

  openPrinterDrawer(printer: Printer, mode: DrawerMode = 'detail'): void {
    this.drawerMode = mode;
    this.activeDrawer = 'printer';
    this.selectedPrinter = printer;
    this.printerForm = this.mapPrinterToForm(printer);
    this.statusChangeForm.status = printer.status;
    this.statusChangeForm.reason = '';
    this.quickHoursForm = {
      hours: 0,
      material_used: 0,
      notes: '',
      set_available_after: true,
    };
    this.drawerError = '';
    this.loadPrinterHistory(printer.id);
  }

  openCreateMaintenanceDrawer(printer?: Printer): void {
    this.drawerMode = 'create';
    this.activeDrawer = 'maintenance';
    this.selectedMaintenance = null;
    this.maintenanceForm = this.getEmptyMaintenanceForm(printer);
    this.drawerError = '';
  }

  openEditMaintenanceDrawer(item: PrinterMaintenance): void {
    this.drawerMode = 'edit';
    this.activeDrawer = 'maintenance';
    this.selectedMaintenance = item;
    this.maintenanceForm = this.mapMaintenanceToForm(item);
    this.drawerError = '';
  }

  openCreateUsageDrawer(printer?: Printer): void {
    this.drawerMode = 'create';
    this.activeDrawer = 'usage';
    this.selectedUsage = null;
    this.usageForm = this.getEmptyUsageForm(printer);
    this.drawerError = '';
  }

  openEditUsageDrawer(item: PrinterUsageLog): void {
    this.drawerMode = 'edit';
    this.activeDrawer = 'usage';
    this.selectedUsage = item;
    this.usageForm = this.mapUsageToForm(item);
    this.drawerError = '';
  }

  openStatusLogDrawer(log: PrinterStatusLog): void {
    this.drawerMode = 'detail';
    this.activeDrawer = 'statusLog';
    this.selectedStatusLog = log;
    this.drawerError = '';
  }

  closeDrawer(): void {
    this.activeDrawer = 'none';
    this.drawerMode = 'detail';
    this.drawerError = '';
    this.saving = false;
  }

  loadPrinterHistory(id: number): void {
    this.selectedPrinterUsage = [];
    this.selectedPrinterMaintenance = [];
    this.selectedPrinterStatusLogs = [];

    this.printersService.getPrinterHistory(id).subscribe({
      next: (history) => {
        this.selectedPrinterUsage = history.usage_logs || [];
        this.selectedPrinterMaintenance = history.maintenances || [];
        this.selectedPrinterStatusLogs = history.status_logs || [];
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
      },
    });
  }

  get drawerTitle(): string {
    if (this.activeDrawer === 'printerModel') {
      return this.drawerMode === 'create' ? 'Nuevo modelo de máquina' : 'Modelo de máquina';
    }

    if (this.activeDrawer === 'printer') {
      if (this.drawerMode === 'create') {
        return 'Nueva impresora física';
      }
      return this.selectedPrinter?.name || 'Impresora';
    }

    if (this.activeDrawer === 'maintenance') {
      return this.drawerMode === 'create' ? 'Nuevo mantenimiento' : 'Mantenimiento';
    }

    if (this.activeDrawer === 'usage') {
      return this.drawerMode === 'create' ? 'Nuevo registro de uso' : 'Registro de uso';
    }

    if (this.activeDrawer === 'statusLog') {
      return 'Cambio de estado';
    }

    return '';
  }

  get drawerSubtitle(): string {
    if (this.activeDrawer === 'printerModel') {
      return 'Perfil técnico/económico usado para presupuestos, BOM y estimaciones.';
    }

    if (this.activeDrawer === 'printer') {
      return 'Máquina física real usada para producción, estado y mantenimiento.';
    }

    if (this.activeDrawer === 'maintenance') {
      return 'Historial simple para saber qué se hizo, cuándo y con qué costo.';
    }

    if (this.activeDrawer === 'usage') {
      return 'Horas reales impresas, material usado y relación futura con producción.';
    }

    if (this.activeDrawer === 'statusLog') {
      return 'Trazabilidad de cambios operativos de la máquina.';
    }

    return '';
  }

  /* =========================
     SAVE
  ========================= */

  saveModel(): void {
    const error = this.validateModelForm();
    if (error) {
      this.drawerError = error;
      return;
    }

    this.saving = true;
    this.drawerError = '';

    const request = this.drawerMode === 'edit' && this.selectedModel
      ? this.printersService.updatePrinterModel(this.selectedModel.id, this.modelForm)
      : this.printersService.createPrinterModel(this.modelForm);

    request.subscribe({
      next: () => {
        this.afterSave();
      },
      error: (error: HttpErrorResponse) => {
        this.handleDrawerError(error, 'No se pudo guardar el modelo.');
      },
    });
  }

  savePrinter(): void {
    const error = this.validatePrinterForm();
    if (error) {
      this.drawerError = error;
      return;
    }

    this.saving = true;
    this.drawerError = '';

    const request = this.drawerMode === 'edit' && this.selectedPrinter
      ? this.printersService.updatePrinter(this.selectedPrinter.id, this.printerForm)
      : this.printersService.createPrinter(this.printerForm);

    request.subscribe({
      next: () => {
        this.afterSave();
      },
      error: (error: HttpErrorResponse) => {
        this.handleDrawerError(error, 'No se pudo guardar la impresora.');
      },
    });
  }

  saveMaintenance(): void {
    const error = this.validateMaintenanceForm();
    if (error) {
      this.drawerError = error;
      return;
    }

    this.saving = true;
    this.drawerError = '';

    const payload = {
      ...this.maintenanceForm,
      printer: Number(this.maintenanceForm.printer),
    };

    const request = this.drawerMode === 'edit' && this.selectedMaintenance
      ? this.printersService.updateMaintenance(this.selectedMaintenance.id, payload)
      : this.printersService.createMaintenance(payload);

    request.subscribe({
      next: () => {
        this.afterSave();
      },
      error: (error: HttpErrorResponse) => {
        this.handleDrawerError(error, 'No se pudo guardar el mantenimiento.');
      },
    });
  }

  saveUsage(): void {
    const error = this.validateUsageForm();
    if (error) {
      this.drawerError = error;
      return;
    }

    this.saving = true;
    this.drawerError = '';

    const payload = {
      ...this.usageForm,
      printer: Number(this.usageForm.printer),
    };

    const request = this.drawerMode === 'edit' && this.selectedUsage
      ? this.printersService.updateUsageLog(this.selectedUsage.id, payload)
      : this.printersService.createUsageLog(payload);

    request.subscribe({
      next: () => {
        this.afterSave();
      },
      error: (error: HttpErrorResponse) => {
        this.handleDrawerError(error, 'No se pudo guardar el uso.');
      },
    });
  }

  private afterSave(): void {
    this.saving = false;
    this.closeDrawer();
    this.loadAll();
  }

  /* =========================
     PRINTER QUICK ACTIONS
  ========================= */

  changeSelectedPrinterStatus(): void {
    if (!this.selectedPrinter) {
      return;
    }

    this.saving = true;
    this.drawerError = '';

    this.printersService.changePrinterStatus(
      this.selectedPrinter.id,
      this.statusChangeForm.status,
      this.statusChangeForm.reason,
    ).subscribe({
      next: (printer) => {
        this.selectedPrinter = printer;
        this.printerForm = this.mapPrinterToForm(printer);
        this.saving = false;
        this.loadAll();
        this.loadPrinterHistory(printer.id);
      },
      error: (error: HttpErrorResponse) => {
        this.handleDrawerError(error, 'No se pudo cambiar el estado.');
      },
    });
  }

  markPrinterAvailable(printer: Printer): void {
    this.printersService.markAvailable(printer.id).subscribe({
      next: () => this.loadAll(),
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  markPrinterMaintenance(printer: Printer): void {
    this.printersService.markMaintenance(printer.id).subscribe({
      next: () => this.loadAll(),
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  markPrinterOffline(printer: Printer): void {
    this.printersService.markOffline(printer.id).subscribe({
      next: () => this.loadAll(),
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  registerQuickHours(): void {
    if (!this.selectedPrinter) {
      return;
    }

    if (Number(this.quickHoursForm.hours) <= 0) {
      this.drawerError = 'Las horas tienen que ser mayores a cero.';
      return;
    }

    this.saving = true;
    this.drawerError = '';

    this.printersService.registerHours(this.selectedPrinter.id, {
      hours: this.quickHoursForm.hours,
      material_used: this.quickHoursForm.material_used,
      notes: this.quickHoursForm.notes,
      set_available_after: this.quickHoursForm.set_available_after,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.quickHoursForm = {
          hours: 0,
          material_used: 0,
          notes: '',
          set_available_after: true,
        };
        this.loadAll();
        if (this.selectedPrinter) {
          this.loadPrinterHistory(this.selectedPrinter.id);
        }
      },
      error: (error: HttpErrorResponse) => {
        this.handleDrawerError(error, 'No se pudieron registrar las horas.');
      },
    });
  }

  deactivatePrinter(printer: Printer): void {
    const ok = window.confirm(`¿Desactivar la impresora ${printer.name}?`);
    if (!ok) {
      return;
    }

    this.printersService.updatePrinter(printer.id, { active: false }).subscribe({
      next: () => this.loadAll(),
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  reactivatePrinter(printer: Printer): void {
    this.printersService.updatePrinter(printer.id, { active: true }).subscribe({
      next: () => this.loadAll(),
      error: (error: HttpErrorResponse) => console.error(error),
    });
  }

  /* =========================
     FORM MAPPING
  ========================= */

  private getEmptyModelForm(): PrinterModelPayload {
    return {
      brand: '',
      name: '',
      technology: 'fdm',
      build_volume_x_mm: 0,
      build_volume_y_mm: 0,
      build_volume_z_mm: 0,
      nozzle_diameter_mm: 0.4,
      filament_diameter_mm: 1.75,
      max_nozzle_temp_c: 0,
      max_bed_temp_c: 0,
      closed_chamber: false,
      multi_material: false,
      default_power_consumption_w: 0,
      default_machine_cost_per_hour: 0,
      default_maintenance_cost_per_hour: 0,
      default_daily_capacity_hours: 24,
      default_maintenance_interval_hours: 500,
      notes: '',
      active: true,
    };
  }

  private getEmptyPrinterForm(): PrinterPayload {
    return {
      printer_model: null,
      model: '',
      internal_code: '',
      name: '',
      serial_number: '',
      status: 'available',
      location: '',
      daily_capacity_hours: 24,
      maintenance_interval_hours: 500,
      power_consumption_w: 0,
      machine_cost_per_hour: 0,
      maintenance_cost_per_hour: 0,
      total_print_hours: 0,
      last_maintenance_hours: 0,
      notes: '',
      active: true,
    };
  }

  private getEmptyMaintenanceForm(printer?: Printer): PrinterMaintenancePayload {
    return {
      printer: printer?.id ?? null,
      maintenance_type: 'preventive',
      status: 'completed',
      date: this.today(),
      print_hours_at_maintenance: printer?.total_print_hours ?? 0,
      cost: 0,
      performed_by: '',
      description: '',
      parts_replaced: '',
      next_maintenance_hours: printer ? Number(printer.total_print_hours || 0) + Number(printer.maintenance_interval_hours || 0) : null,
      next_maintenance_date: null,
    };
  }

  private getEmptyUsageForm(printer?: Printer): PrinterUsagePayload {
    return {
      printer: printer?.id ?? null,
      production_queue: null,
      production_job: null,
      started_at: null,
      ended_at: null,
      hours: 0,
      material_used: 0,
      notes: '',
    };
  }

  private mapModelToForm(model: PrinterModel): PrinterModelPayload {
    return {
      brand: model.brand || '',
      name: model.name || '',
      technology: model.technology,
      build_volume_x_mm: model.build_volume_x_mm || 0,
      build_volume_y_mm: model.build_volume_y_mm || 0,
      build_volume_z_mm: model.build_volume_z_mm || 0,
      nozzle_diameter_mm: model.nozzle_diameter_mm || 0.4,
      filament_diameter_mm: model.filament_diameter_mm || 1.75,
      max_nozzle_temp_c: model.max_nozzle_temp_c || 0,
      max_bed_temp_c: model.max_bed_temp_c || 0,
      closed_chamber: !!model.closed_chamber,
      multi_material: !!model.multi_material,
      default_power_consumption_w: model.default_power_consumption_w || 0,
      default_machine_cost_per_hour: model.default_machine_cost_per_hour || 0,
      default_maintenance_cost_per_hour: model.default_maintenance_cost_per_hour || 0,
      default_daily_capacity_hours: model.default_daily_capacity_hours || 24,
      default_maintenance_interval_hours: model.default_maintenance_interval_hours || 500,
      notes: model.notes || '',
      active: !!model.active,
    };
  }

  private mapPrinterToForm(printer: Printer): PrinterPayload {
    return {
      printer_model: printer.printer_model,
      model: printer.model || '',
      internal_code: printer.internal_code || '',
      name: printer.name || '',
      serial_number: printer.serial_number || '',
      status: printer.status,
      location: printer.location || '',
      daily_capacity_hours: printer.daily_capacity_hours || 24,
      maintenance_interval_hours: printer.maintenance_interval_hours || 500,
      power_consumption_w: printer.power_consumption_w || 0,
      machine_cost_per_hour: printer.machine_cost_per_hour || 0,
      maintenance_cost_per_hour: printer.maintenance_cost_per_hour || 0,
      total_print_hours: printer.total_print_hours || 0,
      last_maintenance_hours: printer.last_maintenance_hours || 0,
      notes: printer.notes || '',
      active: !!printer.active,
    };
  }

  private mapMaintenanceToForm(item: PrinterMaintenance): PrinterMaintenancePayload {
    return {
      printer: item.printer,
      maintenance_type: item.maintenance_type,
      status: item.status,
      date: item.date,
      print_hours_at_maintenance: item.print_hours_at_maintenance || 0,
      cost: item.cost || 0,
      performed_by: item.performed_by || '',
      description: item.description || '',
      parts_replaced: item.parts_replaced || '',
      next_maintenance_hours: item.next_maintenance_hours || null,
      next_maintenance_date: item.next_maintenance_date || null,
    };
  }

  private mapUsageToForm(item: PrinterUsageLog): PrinterUsagePayload {
    return {
      printer: item.printer,
      production_queue: item.production_queue ?? null,
      production_job: item.production_job ?? null,
      started_at: this.toDatetimeLocal(item.started_at),
      ended_at: this.toDatetimeLocal(item.ended_at),
      hours: item.hours || 0,
      material_used: item.material_used || 0,
      notes: item.notes || '',
    };
  }

  applyModelDefaults(): void {
    const model = this.printerModels.find((item) => item.id === Number(this.printerForm.printer_model));
    if (!model) {
      return;
    }

    this.printerForm.model = model.display_name || `${model.brand} ${model.name}`.trim();
    this.printerForm.daily_capacity_hours = model.default_daily_capacity_hours || 24;
    this.printerForm.maintenance_interval_hours = model.default_maintenance_interval_hours || 500;
    this.printerForm.power_consumption_w = model.default_power_consumption_w || 0;
    this.printerForm.machine_cost_per_hour = model.default_machine_cost_per_hour || 0;
    this.printerForm.maintenance_cost_per_hour = model.default_maintenance_cost_per_hour || 0;
  }

  /* =========================
     VALIDATION
  ========================= */

  private validateModelForm(): string {
    if (!this.modelForm.name.trim()) {
      return 'Cargá el nombre del modelo.';
    }
    return '';
  }

  private validatePrinterForm(): string {
    if (!this.printerForm.name.trim()) {
      return 'Cargá el nombre de la impresora física.';
    }

    if (!this.printerForm.printer_model && !this.printerForm.model.trim()) {
      return 'Seleccioná un modelo de máquina o cargá un modelo legacy.';
    }

    if (Number(this.printerForm.last_maintenance_hours) > Number(this.printerForm.total_print_hours)) {
      return 'Las horas del último mantenimiento no pueden superar las horas totales.';
    }

    return '';
  }

  private validateMaintenanceForm(): string {
    if (!this.maintenanceForm.printer) {
      return 'Seleccioná una impresora.';
    }

    if (!this.maintenanceForm.date) {
      return 'Seleccioná una fecha.';
    }

    return '';
  }

  private validateUsageForm(): string {
    if (!this.usageForm.printer) {
      return 'Seleccioná una impresora.';
    }

    if (Number(this.usageForm.hours) <= 0) {
      return 'Las horas tienen que ser mayores a cero.';
    }

    return '';
  }

  private handleDrawerError(error: HttpErrorResponse, fallback: string): void {
    console.error(error);
    this.drawerError = this.getApiErrorMessage(error, fallback);
    this.saving = false;
  }

  private getApiErrorMessage(error: HttpErrorResponse, fallback: string): string {
    if (typeof error.error === 'string') {
      return error.error;
    }

    if (error.error?.detail) {
      return String(error.error.detail);
    }

    if (error.error?.non_field_errors) {
      return String(error.error.non_field_errors);
    }

    if (error.error && typeof error.error === 'object') {
      const key = Object.keys(error.error)[0];
      if (key) {
        return `${key}: ${String(error.error[key])}`;
      }
    }

    return fallback;
  }

  /* =========================
     GETTERS
  ========================= */

  get activePrinters(): Printer[] {
    return this.printers.filter((printer) => printer.active);
  }

  get availablePrinters(): Printer[] {
    return this.activePrinters.filter((printer) => printer.status === 'available');
  }

  get printingPrinters(): Printer[] {
    return this.activePrinters.filter((printer) => printer.status === 'printing');
  }

  get maintenanceDuePrinters(): Printer[] {
    return this.activePrinters.filter((printer) => !!printer.needs_maintenance);
  }

  get recentUsageLogs(): PrinterUsageLog[] {
    return this.usageLogs.slice(0, 6);
  }

  get recentStatusLogs(): PrinterStatusLog[] {
    return this.statusLogs.slice(0, 6);
  }

  get totalDailyCapacity(): number {
    if (this.stats) {
      return Number(this.stats.total_daily_capacity_hours || 0);
    }

    return this.activePrinters.reduce((acc, printer) => acc + Number(printer.daily_capacity_hours || 0), 0);
  }

  get averageCostPerHour(): number {
    if (this.stats) {
      return Number(this.stats.average_cost_per_hour || 0);
    }

    if (this.activePrinters.length === 0) {
      return 0;
    }

    const total = this.activePrinters.reduce((acc, printer) => acc + Number(printer.total_cost_per_hour || 0), 0);
    return total / this.activePrinters.length;
  }

  get totalPrintHours(): number {
    if (this.stats) {
      return Number(this.stats.total_print_hours || 0);
    }

    return this.activePrinters.reduce((acc, printer) => acc + Number(printer.total_print_hours || 0), 0);
  }

  get statusCounts(): Record<PrinterStatus, number> {
    return {
      available: this.activePrinters.filter((printer) => printer.status === 'available').length,
      reserved: this.activePrinters.filter((printer) => printer.status === 'reserved').length,
      printing: this.activePrinters.filter((printer) => printer.status === 'printing').length,
      maintenance: this.activePrinters.filter((printer) => printer.status === 'maintenance').length,
      offline: this.activePrinters.filter((printer) => printer.status === 'offline').length,
    };
  }

  /* =========================
     LABELS / FORMATTERS
  ========================= */

  getTechnologyLabel(value: string | null | undefined): string {
    return this.technologyOptions.find((item) => item.value === value)?.label || value || '-';
  }

  getStatusLabel(value: string | null | undefined): string {
    return this.statusOptions.find((item) => item.value === value)?.label || value || '-';
  }

  getMaintenanceTypeLabel(value: string | null | undefined): string {
    return this.maintenanceTypeOptions.find((item) => item.value === value)?.label || value || '-';
  }

  getMaintenanceStatusLabel(value: string | null | undefined): string {
    return this.maintenanceStatusOptions.find((item) => item.value === value)?.label || value || '-';
  }

  getPrinterName(id: number | null | undefined): string {
    if (!id) {
      return '-';
    }
    return this.printers.find((printer) => printer.id === Number(id))?.name || `#${id}`;
  }

  getModelName(id: number | null | undefined): string {
    if (!id) {
      return '-';
    }
    return this.printerModels.find((model) => model.id === Number(id))?.display_name || `#${id}`;
  }

  getStatusClass(status: PrinterStatus | string): string {
    return `status-${status}`;
  }

  getMaintenanceProgress(printer: Printer): number {
    return Math.min(100, Math.max(0, Number(printer.maintenance_progress_percent || 0)));
  }

  formatMoney(value: number | string | null | undefined): string {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(Number(value || 0));
  }

  formatNumber(value: number | string | null | undefined, digits = 1): string {
    return new Intl.NumberFormat('es-AR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: digits,
    }).format(Number(value || 0));
  }

  formatDate(value: string | null | undefined): string {
    if (!value) {
      return '-';
    }

    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(`${value}T00:00:00`));
  }

  formatDateTime(value: string | null | undefined): string {
    if (!value) {
      return '-';
    }

    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));
  }

  private today(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private toDatetimeLocal(value: string | null | undefined): string | null {
    if (!value) {
      return null;
    }

    const date = new Date(value);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  /* =========================
     TRACK BY
  ========================= */

  trackModel(index: number, item: PrinterModel): number {
    return item.id;
  }

  trackPrinter(index: number, item: Printer): number {
    return item.id;
  }

  trackMaintenance(index: number, item: PrinterMaintenance): number {
    return item.id;
  }

  trackUsage(index: number, item: PrinterUsageLog): number {
    return item.id;
  }

  trackStatusLog(index: number, item: PrinterStatusLog): number {
    return item.id;
  }
}
