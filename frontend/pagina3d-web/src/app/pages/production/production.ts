import {
  ChangeDetectorRef,
  Component,
  NgZone,
  OnInit,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin, Observable } from 'rxjs';

import {
  ProductionService,
  ProductionJob,
  ProductionQueue,
  ProductionReservation,
  ProductionFailure,
  ProductionEvent,
  ProductionConsumption,
  QualityCheck,
  ApiListResponse,
  ProductionMaterialAvailability,
  ProductionMaterialAvailabilityItem,
  SaveQueuePlanningResponse,
} from '../../core/services/production';

import {
  PrintersService,
  Printer,
} from '../../core/services/printers';

import {
  MaterialsService,
  Material,
} from '../../core/services/materials';

type ProductionStatusFilter =
  | 'all'
  | 'active'
  | 'queue'
  | 'printing'
  | 'postprocessing'
  | 'ready'
  | 'blocked'
  | 'paused'
  | 'failed'
  | 'finished'
  | 'cancelled'
  | 'without_printer';

type ProductionPriorityFilter =
  | 'all'
  | 'low'
  | 'normal'
  | 'high'
  | 'urgent';

type ProductionTypeFilter =
  | 'all'
  | 'print'
  | 'postprocess'
  | 'paint'
  | 'assembly'
  | 'quality'
  | 'other';

type ProductionHealth =
  | 'neutral'
  | 'success'
  | 'warning'
  | 'danger'
  | 'purple'
  | 'blue';

interface ProductionKpi {
  label: string;
  value: string;
  helper: string;
  tone: ProductionHealth;
}

interface ProductionTab {
  key: ProductionStatusFilter;
  label: string;
  count: number;
}

interface PrinterLoad {
  printer: Printer;
  activeJobs: number;
  queuedJobs: number;
  status: string;
  loadPercent: number;
}

interface ProductionAlert {
  title: string;
  description: string;
  tone: ProductionHealth;
  target: string;
}

interface BottleneckItem {
  label: string;
  value: number;
  helper: string;
  tone: ProductionHealth;
}

interface ProductionStep {
  key: string;
  label: string;
  description: string;
  date?: string;
  status: 'done' | 'current' | 'pending' | 'failed';
}

@Component({
  selector: 'app-production',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
  ],
  templateUrl: './production.html',
  styleUrl: './production.scss',
})
export class Production implements OnInit {
  jobs: ProductionJob[] = [];
  queues: ProductionQueue[] = [];
  reservations: ProductionReservation[] = [];
  consumptions: ProductionConsumption[] = [];
  failures: ProductionFailure[] = [];
  qualityChecks: QualityCheck[] = [];
  events: ProductionEvent[] = [];
  printers: Printer[] = [];
  materials: Material[] = [];

  selectedMaterialAvailability: ProductionMaterialAvailability | null = null;
  materialAvailabilityLoading = false;
  loading = true;
  saving = false;
  error = '';
  successMessage = '';

  selectedJob: ProductionJob | null = null;
  detailPanelOpen = false;
  planningForm = {
    printerId: null as number | null,
    estimatedMinutes: 0,
    notes: '',
    materialId: null as number | null,
    reservedQuantity: 1,
  };

  searchTerm = '';
  statusFilter: ProductionStatusFilter = 'all';
  priorityFilter: ProductionPriorityFilter = 'all';
  typeFilter: ProductionTypeFilter = 'all';
  printerFilter = 'all';

  constructor(
    private productionService: ProductionService,
    private printersService: PrintersService,
    private materialsService: MaterialsService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private zone: NgZone,
  ) {}

  ngOnInit(): void {
    this.loadProduction();
  }

  /* =========================
     LOAD
  ========================= */

  loadProduction(): void {
    this.loading = true;
    this.error = '';
    this.successMessage = '';

    forkJoin({
      jobs: this.productionService.getJobs(),
      queues: this.productionService.getQueues(),
      reservations: this.productionService.getReservations(),
      consumptions: this.productionService.getConsumptions(),
      failures: this.productionService.getFailures(),
      qualityChecks: this.productionService.getQualityChecks(),
      events: this.productionService.getEvents(),
      printers: this.printersService.getPrinters(),
      materials: this.materialsService.getProductionMaterials(),
    }).subscribe({
      next: (response) => {
        this.zone.run(() => {
          this.queues = this.normalizeList<ProductionQueue>(response.queues);
          this.reservations = this.normalizeList<ProductionReservation>(response.reservations);
          this.consumptions = this.normalizeList<ProductionConsumption>(response.consumptions);
          this.failures = this.normalizeList<ProductionFailure>(response.failures);
          this.qualityChecks = this.normalizeList<QualityCheck>(response.qualityChecks);
          this.events = this.normalizeList<ProductionEvent>(response.events);
          this.printers = this.normalizeList<Printer>(response.printers as any);
          this.materials = this.normalizeList<Material>(response.materials as any).filter((material: Material) => this.isProductionConsumable(material));

          const rawJobs = this.normalizeList<ProductionJob>(response.jobs);
          this.jobs = this.buildJobs(rawJobs, this.queues);

          this.selectedJob =
            this.selectedJob
              ? this.jobs.find((job: ProductionJob) => job.id === this.selectedJob?.id) || this.jobs[0] || null
              : this.jobs[0] || null;

          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: unknown) => {
        this.zone.run(() => {
          console.error('Error cargando producción:', error);
          this.error = 'No se pudo cargar producción.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  reload(): void {
    this.loadProduction();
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

  private buildJobs(rawJobs: ProductionJob[], queues: ProductionQueue[]): ProductionJob[] {
    const jobsById = new Map<number, ProductionJob>();

    for (const job of rawJobs) {
      jobsById.set(job.id, this.enrichJob(job, this.findQueueForJob(job, queues)));
    }

    for (const queue of queues) {
      const queueJobs = Array.isArray(queue.jobs) ? queue.jobs : [];

      for (const job of queueJobs) {
        if (!jobsById.has(job.id)) {
          jobsById.set(job.id, this.enrichJob(job, queue));
        } else {
          jobsById.set(job.id, this.enrichJob(jobsById.get(job.id) as ProductionJob, queue));
        }
      }
    }

    return Array
      .from(jobsById.values())
      .sort((a: ProductionJob, b: ProductionJob) => {
        const priorityOrder: Record<string, number> = {
          urgent: 0,
          high: 1,
          normal: 2,
          low: 3,
        };

        const pa = priorityOrder[this.getJobPriority(a)] ?? 9;
        const pb = priorityOrder[this.getJobPriority(b)] ?? 9;

        if (pa !== pb) {
          return pa - pb;
        }

        return String(a.scheduled_start_at || a.created_at || '').localeCompare(
          String(b.scheduled_start_at || b.created_at || ''),
        );
      });
  }

  private enrichJob(job: ProductionJob, queue: ProductionQueue | null): ProductionJob {
    if (!queue) {
      return job;
    }

    return {
      ...job,
      _queue: queue,
      _queue_code: queue.code,
      _order_number: queue.order_number,
      _client_name: queue.client_name,
      _product_name: queue.product_name,
      _product_sku: queue.product_sku,
      _bom_name: queue.bom_name,
      _origin_type: queue.origin_type,
      material_reservations: job.material_reservations?.length
        ? job.material_reservations
        : this.reservations.filter((reservation: ProductionReservation) => reservation.job === job.id),
      failures: job.failures?.length
        ? job.failures
        : this.failures.filter((failure: ProductionFailure) => failure.job === job.id),
      events: job.events?.length
        ? job.events
        : this.events.filter((event: ProductionEvent) => event.job === job.id),
      consumptions: job.consumptions?.length
        ? job.consumptions
        : this.consumptions.filter((consumption: ProductionConsumption) => consumption.job === job.id),
    };
  }

  private findQueueForJob(job: ProductionJob, queues: ProductionQueue[] = this.queues): ProductionQueue | null {
    return queues.find((queue: ProductionQueue) => queue.id === job.queue) || null;
  }

  private applyPlanningResponse(response: SaveQueuePlanningResponse): void {
    const queue = response.queue;
    const selectedJobId = this.selectedJob?.id ?? null;

    this.replaceQueueInState(queue);
    this.selectedMaterialAvailability = response.material_availability;
    this.materialAvailabilityLoading = false;

    this.jobs = this.buildJobs(this.jobs, this.queues);

    if (selectedJobId) {
      this.selectedJob =
        this.jobs.find((job: ProductionJob) => job.id === selectedJobId) ||
        this.selectedJob;
    }

    if (this.selectedJob) {
      this.syncPlanningForm(this.selectedJob);
    }

    this.cdr.detectChanges();
  }

  private refreshSelectedQueueState(
    queueId: number,
    callback?: () => void,
  ): void {
    forkJoin({
      queue: this.productionService.getQueue(queueId),
      availability: this.productionService.getQueueMaterialAvailability(queueId),
    }).subscribe({
      next: ({ queue, availability }) => {
        this.zone.run(() => {
          const selectedJobId = this.selectedJob?.id ?? null;

          this.replaceQueueInState(queue);
          this.selectedMaterialAvailability = availability;
          this.materialAvailabilityLoading = false;
          this.jobs = this.buildJobs(this.jobs, this.queues);

          if (selectedJobId) {
            this.selectedJob = this.jobs.find((job: ProductionJob) => job.id === selectedJobId) || this.selectedJob;
          }

          if (this.selectedJob) {
            this.syncPlanningForm(this.selectedJob);
          }

          this.cdr.detectChanges();

          if (callback) {
            callback();
          }
        });
      },
      error: () => {
        this.zone.run(() => {
          this.materialAvailabilityLoading = false;
          this.refreshSelectedMaterialAvailability(true);
          this.cdr.detectChanges();

          if (callback) {
            callback();
          }
        });
      },
    });
  }

  private replaceQueueInState(queue: ProductionQueue): void {
    const queueIndex = this.queues.findIndex((item: ProductionQueue) => item.id === queue.id);

    if (queueIndex >= 0) {
      this.queues[queueIndex] = queue;
    } else {
      this.queues.unshift(queue);
    }

    const queueJobIds = new Set<number>(
      (queue.jobs || []).map((job: ProductionJob) => job.id),
    );

    this.reservations = [
      ...this.reservations.filter((reservation: ProductionReservation) => {
        return reservation.queue !== queue.id && !queueJobIds.has(reservation.job);
      }),
      ...(queue.material_reservations || []),
    ];

    this.consumptions = [
      ...this.consumptions.filter((consumption: ProductionConsumption) => {
        return consumption.queue !== queue.id && !queueJobIds.has(consumption.job || 0);
      }),
      ...(queue.consumptions || []),
    ];

    this.failures = [
      ...this.failures.filter((failure: ProductionFailure) => {
        return failure.queue !== queue.id && !queueJobIds.has(failure.job || 0);
      }),
      ...(queue.failures || []),
    ];

    this.qualityChecks = [
      ...this.qualityChecks.filter((check: QualityCheck) => check.queue !== queue.id),
      ...(queue.quality_checks || []),
    ];

    this.events = [
      ...this.events.filter((event: ProductionEvent) => {
        return event.queue !== queue.id && !queueJobIds.has(event.job || 0);
      }),
      ...(queue.events || []),
    ];
  }

  /* =========================
     NAVIGATION
  ========================= */

  openOrders(): void {
    this.router.navigate(['/orders']);
  }

  openMaterials(): void {
    this.router.navigate(['/materials']);
  }

  openCalendar(): void {
    this.router.navigate(['/calendar']);
  }

  openReports(): void {
    this.router.navigate(['/reports']);
  }

  /* =========================
     FILTERS
  ========================= */

  get filteredJobs(): ProductionJob[] {
    const search = this.normalize(this.searchTerm);

    return this.jobs.filter((job: ProductionJob) => {
      const searchable = [
        this.getProductionCode(job),
        this.getJobName(job),
        this.getJobDescription(job),
        this.getJobClientName(job),
        this.getJobOrderNumber(job),
        this.getJobProductName(job),
        this.getJobBomName(job),
        this.getJobPrinterName(job),
        this.getJobMaterialSummary(job),
        this.getStatusLabel(job.status),
        this.getPriorityLabel(this.getJobPriority(job)),
        this.getJobTypeLabel(this.getJobType(job)),
      ]
        .map((value) => this.normalize(value))
        .join(' ');

      const matchesSearch = !search || searchable.includes(search);
      const matchesStatus = this.matchesStatusFilter(job);

      const matchesPriority =
        this.priorityFilter === 'all' ||
        this.getJobPriority(job) === this.priorityFilter;

      const matchesType =
        this.typeFilter === 'all' ||
        this.getNormalizedJobType(job) === this.typeFilter;

      const matchesPrinter =
        this.printerFilter === 'all' ||
        String(job.printer || '') === this.printerFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesType &&
        matchesPrinter
      );
    });
  }

  private matchesStatusFilter(job: ProductionJob): boolean {
    if (this.statusFilter === 'all') {
      return true;
    }

    if (this.statusFilter === 'active') {
      return this.isActiveJob(job);
    }

    if (this.statusFilter === 'queue') {
      return this.isQueuedJob(job);
    }

    if (this.statusFilter === 'printing') {
      return this.isPrintingJob(job);
    }

    if (this.statusFilter === 'postprocessing') {
      return this.getNormalizedJobType(job) === 'postprocess' &&
        !['finished', 'cancelled', 'failed'].includes(job.status);
    }

    if (this.statusFilter === 'ready') {
      return job.status === 'finished';
    }

    if (this.statusFilter === 'without_printer') {
      return this.getNormalizedJobType(job) === 'print' &&
        !job.printer &&
        !['finished', 'cancelled', 'failed'].includes(job.status);
    }

    return job.status === this.statusFilter;
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.statusFilter = 'all';
    this.priorityFilter = 'all';
    this.typeFilter = 'all';
    this.printerFilter = 'all';
  }

  setStatusFilter(status: ProductionStatusFilter): void {
    this.statusFilter = status;
  }

  selectJob(job: ProductionJob): void {
    this.selectedJob = job;
    this.syncPlanningForm(job);
    this.detailPanelOpen = true;
    this.refreshSelectedMaterialAvailability(false);
  }

  private isProductionConsumable(material: Material): boolean {
    if (!material || material.active === false) {
      return false;
    }

    const itemKind = (material.item_kind || '').toLowerCase();
    const materialType = (material.material_type || '').toLowerCase();
    const category = (material.category || '').toLowerCase();
    const name = (material.name || '').toLowerCase();
    const excludedKeywords = ['tool', 'tools', 'machine', 'machines', 'asset', 'assets', 'spare', 'spares', 'pinza', 'pinzas'];

    if (itemKind && !['consumable', 'material'].includes(itemKind)) {
      return false;
    }

    if (excludedKeywords.some((keyword) => name.includes(keyword) || category.includes(keyword) || materialType.includes(keyword))) {
      return false;
    }

    if (materialType && !['filament', 'resina', 'plastic', 'pla', 'petg', 'abs', 'tpu', 'nylon', 'polycarbonate', 'material'].includes(materialType)) {
      return false;
    }

    if (category && !['material', 'consumable', 'filament', 'resina', 'plastic'].includes(category)) {
      return false;
    }

    return true;
  }

  openDetailPanel(job?: ProductionJob): void {
    if (job) {
      this.selectedJob = job;
    }

    if (!this.selectedJob) {
      return;
    }

    this.syncPlanningForm(this.selectedJob);
    this.detailPanelOpen = true;
    this.refreshSelectedMaterialAvailability(false);
  }

  closeDetailPanel(): void {
    this.detailPanelOpen = false;
  }

  private refreshSelectedMaterialAvailability(showError = false): void {
    const queue = this.getSelectedQueue(this.selectedJob);

    this.loadMaterialAvailabilityForQueue(queue, showError);
  }

  private loadMaterialAvailabilityForQueue(
    queue: ProductionQueue | null,
    showError = false,
  ): void {
    if (!queue?.id) {
      this.selectedMaterialAvailability = null;
      this.materialAvailabilityLoading = false;
      return;
    }

    const queueId = queue.id;

    this.materialAvailabilityLoading = true;

    this.productionService.getQueueMaterialAvailability(queueId).subscribe({
      next: (availability: ProductionMaterialAvailability) => {
        this.zone.run(() => {
          const currentQueue = this.getSelectedQueue(this.selectedJob);

          if (currentQueue?.id === queueId) {
            this.selectedMaterialAvailability = availability;
          }

          this.materialAvailabilityLoading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: any) => {
        this.zone.run(() => {
          const currentQueue = this.getSelectedQueue(this.selectedJob);

          if (currentQueue?.id === queueId) {
            this.selectedMaterialAvailability = null;
          }

          if (showError) {
            this.error =
              error?.error?.detail ||
              'No se pudo consultar la disponibilidad de materiales.';
          }

          this.materialAvailabilityLoading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  getSelectedMaterialAvailability(): ProductionMaterialAvailability | null {
    return this.selectedMaterialAvailability;
  }

  hasSelectedMaterialShortage(): boolean {
    const availability = this.getSelectedMaterialAvailability();

    return !!availability && !availability.can_confirm;
  }

  getMaterialAvailabilitySummary(): string {
    if (this.isPlanningAvailabilityMode()) {
      return this.getPlanningMaterialAvailabilitySummary();
    }

    const availability = this.getSelectedMaterialAvailability();

    if (!availability) {
      return 'Sin datos de disponibilidad.';
    }

    if (!availability.has_materials) {
      return availability.detail || 'No hay materiales asignados.';
    }

    if (availability.can_confirm) {
      return 'Material suficiente para continuar.';
    }

    return 'Material insuficiente para continuar.';
  }

  getMaterialAvailabilityClass(item: ProductionMaterialAvailabilityItem): string {
    return item.enough ? 'material-ok' : 'material-missing';
  }

  getMaterialAvailabilityStatusLabel(item: ProductionMaterialAvailabilityItem): string {
    return item.enough ? 'Alcanza' : 'Falta material';
  }

  getMaterialAvailabilityDetail(item: ProductionMaterialAvailabilityItem): string {
    const required = this.number(item.required_quantity);
    const available = this.number(item.available_quantity);
    const missing = this.number(item.missing_quantity);
    const unit = item.unit || 'u.';

    if (item.enough) {
      return `Requiere ${required} ${unit} · Disponible ${available} ${unit}`;
    }

    return `Requiere ${required} ${unit} · Disponible ${available} ${unit} · Faltan ${missing} ${unit}`;
  }  


  onPlanningMaterialChanged(): void {
    const queue = this.getSelectedQueue(this.selectedJob);

    if (queue?.status === 'pending') {
      this.selectedMaterialAvailability = null;
    }

    this.cdr.detectChanges();
  }

  onPlanningQuantityChanged(): void {
    const queue = this.getSelectedQueue(this.selectedJob);

    if (queue?.status === 'pending') {
      this.selectedMaterialAvailability = null;
    }

    this.cdr.detectChanges();
  }

  getSelectedPlanningMaterial(): Material | null {
    if (!this.planningForm.materialId) {
      return null;
    }

    return this.materials.find((material: Material) => material.id === this.planningForm.materialId) || null;
  }

  isPlanningAvailabilityMode(): boolean {
    const queue = this.getSelectedQueue(this.selectedJob);

    return queue?.status === 'pending' && !!this.getSelectedPlanningMaterial();
  }

  getMaterialUnit(material: Material | null | undefined): string {
    if (!material) {
      return 'u.';
    }

    return String(
      (material as any).unit ||
      (material as any).unit_name ||
      (material as any).measure_unit ||
      'g',
    );
  }

  getMaterialAvailableQuantity(material: Material | null | undefined): number {
    if (!material) {
      return 0;
    }

    const materialAny = material as any;

    const explicitAvailable = this.toNumber(
      materialAny.available_quantity ??
      materialAny.available_stock ??
      materialAny.stock_available_quantity ??
      materialAny.available,
    );

    if (explicitAvailable > 0) {
      return explicitAvailable;
    }

    const currentQuantity = this.toNumber(
      materialAny.current_quantity ??
      materialAny.stock ??
      materialAny.quantity ??
      materialAny.current_stock,
    );

    const reservedQuantity = this.toNumber(
      materialAny.reserved_quantity ??
      materialAny.stock_reserved ??
      materialAny.reserved_stock,
    );

    return Math.max(0, currentQuantity - reservedQuantity);
  }

  getMaterialCurrentQuantity(material: Material | null | undefined): number {
    if (!material) {
      return 0;
    }

    const materialAny = material as any;

    return this.toNumber(
      materialAny.current_quantity ??
      materialAny.stock ??
      materialAny.quantity ??
      materialAny.current_stock ??
      this.getMaterialAvailableQuantity(material),
    );
  }

  getMaterialReservedQuantity(material: Material | null | undefined): number {
    if (!material) {
      return 0;
    }

    const materialAny = material as any;

    return this.toNumber(
      materialAny.reserved_quantity ??
      materialAny.stock_reserved ??
      materialAny.reserved_stock,
    );
  }

  getPlanningRequiredQuantity(): number {
    return this.toNumber(this.planningForm.reservedQuantity || 0);
  }

  canMaterialCoverPlanning(material: Material | null | undefined): boolean {
    if (!material) {
      return false;
    }

    const requiredQuantity = this.getPlanningRequiredQuantity();

    if (requiredQuantity <= 0) {
      return false;
    }

    return this.getMaterialAvailableQuantity(material) >= requiredQuantity;
  }

  getMaterialAvailabilityDot(material: Material): string {
    return this.canMaterialCoverPlanning(material) ? '🟢' : '🔴';
  }

  getMaterialOptionLabel(material: Material): string {
    const available = this.number(this.getMaterialAvailableQuantity(material));
    const unit = this.getMaterialUnit(material);
    const sku = (material as any).sku ? ` · ${(material as any).sku}` : '';

    return `${this.getMaterialAvailabilityDot(material)} ${material.name}${sku} · disp. ${available} ${unit}`;
  }

  getPlanningMaterialAvailabilityClass(material: Material | null): string {
    return this.canMaterialCoverPlanning(material) ? 'material-ok' : 'material-missing';
  }

  getPlanningMaterialAvailabilityStatusLabel(material: Material | null): string {
    if (!material) {
      return 'Sin material';
    }

    return this.canMaterialCoverPlanning(material) ? 'Alcanza' : 'No alcanza';
  }

  getPlanningMaterialAvailabilitySummary(): string {
    const material = this.getSelectedPlanningMaterial();

    if (!material) {
      return 'Seleccioná un material para consultar disponibilidad.';
    }

    const required = this.getPlanningRequiredQuantity();
    const available = this.getMaterialAvailableQuantity(material);
    const unit = this.getMaterialUnit(material);

    if (required <= 0) {
      return 'Ingresá una cantidad reservada mayor a cero.';
    }

    if (available >= required) {
      return `Este material alcanza: requiere ${this.number(required)} ${unit} y hay ${this.number(available)} ${unit} disponibles.`;
    }

    return `No alcanza: requiere ${this.number(required)} ${unit}, hay ${this.number(available)} ${unit} disponibles y faltan ${this.number(required - available)} ${unit}.`;
  }

  getPlanningMaterialAvailabilityDetail(material: Material | null): string {
    if (!material) {
      return 'Sin material seleccionado.';
    }

    const required = this.getPlanningRequiredQuantity();
    const available = this.getMaterialAvailableQuantity(material);
    const current = this.getMaterialCurrentQuantity(material);
    const reserved = this.getMaterialReservedQuantity(material);
    const unit = this.getMaterialUnit(material);

    return `Requiere ${this.number(required)} ${unit} · Disponible ${this.number(available)} ${unit} · Stock ${this.number(current)} ${unit} · Reservado ${this.number(reserved)} ${unit}`;
  }

  getSelectedPlanningMaterialAvailabilityStatusLabel(): string {
    return this.getPlanningMaterialAvailabilityStatusLabel(this.getSelectedPlanningMaterial());
  }
  private syncPlanningForm(job: ProductionJob | null): void {
    const existingReservation = job ? this.getJobReservations(job)[0] || null : null;

    this.planningForm = {
      printerId: job?.printer ?? null,
      estimatedMinutes: this.toNumber(job?.estimated_minutes || job?.estimated_print_minutes),
      notes: job?.notes || '',
      materialId: existingReservation?.inventory ?? null,
      reservedQuantity: this.toNumber(existingReservation?.reserved_quantity || 1),
    };
  }

  savePlanningDraft(): void {
    this.persistPlanningDraft(false);
  }

  confirmPlanning(): void {
    this.persistPlanningDraft(true);
  }

  private persistPlanningDraft(confirmAfterSave: boolean): void {
    if (!this.selectedJob || this.saving) {
      return;
    }

    const selectedQueue = this.getSelectedQueue(this.selectedJob);

    if (!selectedQueue?.id) {
      this.error = 'No se encontró la producción asociada.';
      this.cdr.detectChanges();
      return;
    }

    if (selectedQueue.status !== 'pending') {
      this.error = 'Solo se puede editar o confirmar planificación desde una producción pendiente.';
      this.cdr.detectChanges();
      return;
    }

    if (!this.planningForm.printerId) {
      this.error = confirmAfterSave
        ? 'Asigná una impresora antes de confirmar la planificación.'
        : 'Asigná una impresora antes de guardar la planificación.';
      this.cdr.detectChanges();
      return;
    }

    if (!this.planningForm.materialId) {
      this.error = confirmAfterSave
        ? 'Seleccioná un material antes de confirmar la planificación.'
        : 'Seleccioná un material antes de guardar la planificación.';
      this.cdr.detectChanges();
      return;
    }

    if (this.toNumber(this.planningForm.reservedQuantity) <= 0) {
      this.error = 'La cantidad reservada debe ser mayor a cero.';
      this.cdr.detectChanges();
      return;
    }

    if (this.toNumber(this.planningForm.estimatedMinutes) <= 0) {
      this.error = 'Cargá un tiempo estimado mayor a cero.';
      this.cdr.detectChanges();
      return;
    }

    const selectedMaterial = this.getSelectedPlanningMaterial();

    if (!selectedMaterial) {
      this.error = 'El material seleccionado no está disponible en la lista.';
      this.cdr.detectChanges();
      return;
    }

    if (!this.canMaterialCoverPlanning(selectedMaterial)) {
      this.error = this.getPlanningMaterialAvailabilitySummary();
      this.cdr.detectChanges();
      return;
    }

    this.saving = true;
    this.error = '';
    this.successMessage = '';
    this.materialAvailabilityLoading = true;

    this.productionService.saveQueuePlanning(selectedQueue.id, {
      job_id: this.selectedJob.id,
      printer: this.planningForm.printerId,
      inventory: this.planningForm.materialId,
      estimated_minutes: this.toNumber(this.planningForm.estimatedMinutes),
      reserved_quantity: this.toNumber(this.planningForm.reservedQuantity),
      notes: this.planningForm.notes,
      confirm: confirmAfterSave,
    }).subscribe({
      next: (response: SaveQueuePlanningResponse) => {
        this.zone.run(() => {
          this.successMessage = confirmAfterSave
            ? 'Planificación confirmada.'
            : 'Planificación guardada.';

          this.saving = false;
          this.applyPlanningResponse(response);
        });
      },
      error: (error: any) => {
        this.zone.run(() => {
          const blockers = Array.isArray(error?.error?.blockers)
            ? ` (${error.error.blockers.join(', ')})`
            : '';

          const detail =
            error?.error?.detail ||
            'No se pudo guardar la planificación.';

          const availability = error?.error?.material_availability || null;

          if (availability) {
            this.selectedMaterialAvailability = availability;
          }

          this.error = `${detail}${blockers}`;
          this.saving = false;
          this.materialAvailabilityLoading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  /* =========================
     QUICK ACTIONS
  ========================= */

  startSelectedJob(): void {
    if (!this.selectedJob || this.saving) {
      return;
    }

    this.saving = true;

    this.productionService.startJob(this.selectedJob.id).subscribe({
      next: () => {
        this.successMessage = 'Trabajo iniciado.';
        this.saving = false;
        this.loadProduction();
      },
      error: () => {
        this.error = 'No se pudo iniciar el trabajo.';
        this.saving = false;
        this.cdr.detectChanges();
      },
    });
  }

  pauseSelectedJob(): void {
    if (!this.selectedJob || this.saving) {
      return;
    }

    this.saving = true;

    this.productionService.pauseJob(this.selectedJob.id).subscribe({
      next: () => {
        this.successMessage = 'Trabajo pausado.';
        this.saving = false;
        this.loadProduction();
      },
      error: () => {
        this.error = 'No se pudo pausar el trabajo.';
        this.saving = false;
        this.cdr.detectChanges();
      },
    });
  }

  finishSelectedJob(): void {
    if (!this.selectedJob || this.saving) {
      return;
    }

    this.saving = true;

    this.productionService.finishJob(this.selectedJob.id, {
      actual_work_minutes: this.toNumber(this.selectedJob.actual_work_minutes),
    }).subscribe({
      next: () => {
        this.successMessage = 'Trabajo finalizado.';
        this.saving = false;
        this.loadProduction();
      },
      error: () => {
        this.error = 'No se pudo finalizar el trabajo.';
        this.saving = false;
        this.cdr.detectChanges();
      },
    });
  }


  private isOpenReservation(reservation: ProductionReservation): boolean {
    if (!reservation) {
      return false;
    }

    if (reservation.inventory_movement) {
      return false;
    }

    return ['active', 'partially_consumed'].includes(reservation.status) &&
      this.getReservationRemainingQuantity(reservation) > 0;
  }

  private getReservationRemainingQuantity(reservation: ProductionReservation): number {
    const explicitRemaining = this.toNumber(reservation.remaining_reserved_quantity);

    if (explicitRemaining > 0) {
      return explicitRemaining;
    }

    const reserved = this.toNumber(reservation.reserved_quantity);
    const consumed = this.toNumber(reservation.consumed_quantity);
    const released = this.toNumber(reservation.released_quantity);

    return Math.max(0, reserved - consumed - released);
  }

  getSelectedQueueOpenReservations(job: ProductionJob | null = this.selectedJob): ProductionReservation[] {
    if (!job) {
      return [];
    }

    const queue = this.getSelectedQueue(job);
    const queueReservations = queue?.material_reservations || [];
    const jobReservations = this.getJobReservations(job);

    const unique = new Map<number, ProductionReservation>();

    for (const reservation of [...queueReservations, ...jobReservations]) {
      if (!reservation?.id) {
        continue;
      }

      unique.set(reservation.id, reservation);
    }

    return Array.from(unique.values()).filter((reservation: ProductionReservation) => {
      return this.isOpenReservation(reservation) &&
        this.getReservationRemainingQuantity(reservation) > 0;
    });
  }

  hasSelectedOpenMaterialReservations(job: ProductionJob | null = this.selectedJob): boolean {
    return this.getSelectedQueueOpenReservations(job).length > 0;
  }

  consumeSelectedReservedMaterials(): void {
    if (!this.selectedJob || this.saving) {
      return;
    }

    const queue = this.getSelectedQueue(this.selectedJob);

    if (!queue?.id) {
      this.error = 'No se encontró la producción asociada.';
      this.cdr.detectChanges();
      return;
    }

    const openReservations = this.getSelectedQueueOpenReservations(this.selectedJob);

    if (openReservations.length === 0) {
      this.error = 'No hay materiales reservados pendientes de consumo.';
      this.cdr.detectChanges();
      return;
    }

    const confirmed = confirm(
      '¿Consumir el material reservado? Esto va a descontar el plástico del inventario y dejar las reservas cerradas.',
    );

    if (!confirmed) {
      return;
    }

    const requests = openReservations.map((reservation: ProductionReservation) => {
      const remainingQuantity = this.getReservationRemainingQuantity(reservation);

      return this.productionService.closeJobMaterials(reservation.job, {
        reservation_id: reservation.id,
        consumed_quantity: remainingQuantity,
        released_quantity: 0,
        waste_quantity: 0,
        notes: 'Consumo registrado desde producción.',
      });
    });

    this.saving = true;
    this.error = '';
    this.successMessage = '';

    forkJoin(requests).subscribe({
      next: () => {
        this.zone.run(() => {
          this.successMessage = 'Materiales consumidos correctamente.';
          this.saving = false;
          this.materialAvailabilityLoading = true;
          this.refreshSelectedQueueState(queue.id);
        });
      },
      error: (error: any) => {
        this.zone.run(() => {
          const detail =
            error?.error?.detail ||
            'No se pudieron consumir los materiales reservados.';

          const queue = this.getSelectedQueue(this.selectedJob);

          if (detail.includes('movimiento de inventario')) {
            this.successMessage = 'El material ya estaba consumido. Refrescando producción.';
            this.error = '';

            if (queue?.id) {
              this.refreshSelectedQueueState(queue.id);
            } else {
              this.loadProduction();
            }

            this.saving = false;
            this.cdr.detectChanges();
            return;
          }

          this.error = detail;
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  canReturnToPlanning(job: ProductionJob | null = this.selectedJob): boolean {
    const queue = this.getSelectedQueue(job);

    if (!queue) {
      return false;
    }

    return ['planned', 'materials_reserved'].includes(queue.status);
  }

  returnSelectedToPlanning(): void {
    if (!this.selectedJob || this.saving) {
      return;
    }

    const queue = this.getSelectedQueue(this.selectedJob);

    if (!queue?.id) {
      this.error = 'No se encontró la producción seleccionada.';
      this.cdr.detectChanges();
      return;
    }

    if (!this.canReturnToPlanning(this.selectedJob)) {
      this.error = 'Esta producción no puede volver a planificación desde su estado actual.';
      this.cdr.detectChanges();
      return;
    }

    const confirmReturn = confirm(
      '¿Volver esta producción a planificación? No consume material. Sirve para corregir impresora, material, cantidad o tiempo.',
    );

    if (!confirmReturn) {
      return;
    }

    this.saving = true;
    this.error = '';
    this.successMessage = '';

    this.productionService.updateQueue(queue.id, {
      status: 'pending',
    } as any).subscribe({
      next: () => {
        this.zone.run(() => {
          this.successMessage = 'La producción volvió a planificación.';
          this.saving = false;
          this.materialAvailabilityLoading = true;
          this.refreshSelectedQueueState(queue.id);
        });
      },
      error: (error: any) => {
        this.zone.run(() => {
          this.error =
            error?.error?.detail ||
            'No se pudo volver la producción a planificación.';

          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  canCloseSelectedProduction(job: ProductionJob | null = this.selectedJob): boolean {
    if (!job) {
      return false;
    }

    const queue = this.getSelectedQueue(job);

    if (!queue?.id) {
      return false;
    }

    if (['finished', 'cancelled', 'failed'].includes(queue.status)) {
      return false;
    }

    if (!this.isQueueQualityApproved(queue, job)) {
      return false;
    }

    if (this.hasSelectedOpenMaterialReservations(job)) {
      return false;
    }

    return true;
  }

  getSelectedQueueAction(queue: ProductionQueue | null): { action: string; label: string; enabled: boolean } {
    if (!queue) {
      return { action: '', label: 'Sin acción', enabled: false };
    }

    const nextAction = (queue as any).next_action || null;
    const nextLabel = (queue as any).next_action_label || '';

    const availability = this.getSelectedMaterialAvailability();

    const enabled = (() => {
      if (nextAction === 'mark-planned') {
        return false;
      }

      if (nextAction === 'confirm-materials') {
        if (!availability) {
          return false;
        }

        if (!availability.can_confirm) {
          return false;
        }

        return (queue as any).can_confirm_materials ?? true;
      }

      if (nextAction === 'start') {
        if (!availability) {
          return false;
        }

        if (!availability.can_confirm) {
          return false;
        }

        return (queue as any).can_start_production ?? true;
      }

      if (nextAction === 'close') {
        return this.isQueueQualityApproved(queue, this.selectedJob) &&
          !this.hasSelectedOpenMaterialReservations(this.selectedJob);
      }

      return true;
    })();

    if (nextAction && nextLabel) {
      return { action: nextAction, label: nextLabel, enabled };
    }

    return { action: '', label: 'Sin acción', enabled: false };
  }

  runSelectedQueueAction(): void {
    const queue = this.getSelectedQueue(this.selectedJob);
    const queueAction = this.getSelectedQueueAction(queue);

    if (!queue || this.saving || !queueAction.action) {
      return;
    }

    if (queueAction.action === 'close') {
      this.closeSelectedProduction(false);
      return;
    }

    this.runQueueAction(queue, queueAction.action);
  }

  runQueueAction(queue: ProductionQueue | null, action: string, forceClose = false): void {
    if (!queue || this.saving) {
      return;
    }

    this.saving = true;
    this.error = '';
    this.successMessage = '';

    const availability = this.getSelectedMaterialAvailability();

    if (
      ['confirm-materials', 'start'].includes(action) &&
      availability &&
      !availability.can_confirm
    ) {
      this.error = this.getMaterialAvailabilitySummary();
      this.saving = false;
      this.cdr.detectChanges();
      return;
    }

    let request$: Observable<unknown>;

    if (action === 'mark-planned') {
      this.saving = false;
      this.persistPlanningDraft(true);
      return;
    } else if (action === 'confirm-materials') {
      request$ = this.productionService.confirmQueueMaterials(queue.id);
    } else if (action === 'start') {
      request$ = this.productionService.startQueue(queue.id);
    } else if (action === 'finish-print-job' || action === 'finish-print') {
      request$ = this.productionService.finishQueuePrint(queue.id);
    } else if (action === 'send-to-quality') {
      request$ = this.productionService.sendQueueToQuality(queue.id);
    } else if (action === 'approve-quality') {
      request$ = this.productionService.approveQueueQuality(queue.id);
    } else if (action === 'close') {
      request$ = this.productionService.closeQueue(queue.id, {
        quantity_completed: this.toNumber(queue.quantity_planned || 1),
        quantity_failed: 0,
        force_close: forceClose,
      });
    } else {
      this.error = `Acción de producción no soportada: ${action}`;
      this.saving = false;
      this.cdr.detectChanges();
      return;
    }

    request$.subscribe({
      next: () => {
        this.zone.run(() => {
          this.successMessage = 'Acción de producción actualizada.';
          this.saving = false;
          this.materialAvailabilityLoading = true;
          this.refreshSelectedQueueState(queue.id);
        });
      },
      error: (error: any) => {
        this.zone.run(() => {
                    const availability = error?.error?.material_availability || null;

          if (availability) {
            this.selectedMaterialAvailability = availability;
          }

          const detail =
            error?.error?.detail ||
            this.getMaterialAvailabilitySummary() ||
            'No se pudo actualizar la producción.';

          this.error = detail;
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  closeSelectedProduction(forceClose = false): void {
    if (!this.selectedJob || this.saving) {
      return;
    }

    const queue = this.getSelectedQueue(this.selectedJob);

    if (!queue?.id) {
      this.error = 'No se encontró la producción asociada al trabajo seleccionado.';
      this.cdr.detectChanges();
      return;
    }

    if (['finished', 'cancelled', 'failed'].includes(queue.status)) {
      this.error = 'Esta producción ya está cerrada o cancelada.';
      this.cdr.detectChanges();
      return;
    }

    const actionInfo = this.getSelectedQueueAction(queue);

    if (actionInfo.action !== 'close' && !forceClose) {
      this.runQueueAction(queue, actionInfo.action, false);
      return;
    }

    if (!this.isQueueQualityApproved(queue, this.selectedJob) && !forceClose) {
      this.error = 'La calidad aprobada es obligatoria antes de cerrar la producción.';
      this.cdr.detectChanges();
      return;
    }

    if (this.hasSelectedOpenMaterialReservations(this.selectedJob) && !forceClose) {
      this.error = 'Primero consumí los materiales reservados antes de cerrar la producción.';
      this.cdr.detectChanges();
      return;
    }

    const quantityPlanned = this.toNumber(queue.quantity_planned || this.selectedJob.quantity || 1);
    const quantityCompleted = quantityPlanned > 0 ? quantityPlanned : 1;

    const message = forceClose
      ? '¿Forzar el cierre de esta producción? Usalo solo si querés cerrar aunque existan reservas abiertas.'
      : '¿Cerrar esta producción y dejar el pedido listo para entrega?';

    if (!confirm(message)) {
      return;
    }

    this.saving = true;
    this.error = '';
    this.successMessage = '';

    this.productionService.closeQueue(queue.id, {
      quantity_completed: quantityCompleted,
      quantity_failed: 0,
      force_close: forceClose,
    }).subscribe({
      next: () => {
        this.zone.run(() => {
          this.successMessage = forceClose
            ? 'Producción cerrada de forma forzada. Revisá materiales si quedaron pendientes.'
            : 'Producción cerrada. El pedido quedó listo si no tiene más producción pendiente.';

          this.saving = false;
          this.materialAvailabilityLoading = true;
          this.refreshSelectedQueueState(queue.id);
        });
      },
      error: (error: any) => {
        this.zone.run(() => {
          const detail =
            error?.error?.detail ||
            error?.error?.message ||
            'No se pudo cerrar la producción.';

          this.error = detail;
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  /* =========================
     KPI / TABS
  ========================= */

  get kpis(): ProductionKpi[] {
    return [
      {
        label: 'Trabajos activos',
        value: String(this.getActivePrintsCount()),
        helper: `${this.getBlockedCount()} bloqueados · ${this.getPausedCount()} pausados`,
        tone: this.getBlockedCount() > 0 ? 'danger' : 'blue',
      },
      {
        label: 'En cola',
        value: String(this.getQueuedCount()),
        helper: `${this.getJobsWithoutPrinterCount()} sin impresora`,
        tone: this.getQueuedCount() > 0 ? 'warning' : 'neutral',
      },
      {
        label: 'Terminados',
        value: String(this.getReadyTodayCount()),
        helper: 'Finalizados o listos para cerrar',
        tone: 'success',
      },
      {
        label: 'Fallas',
        value: String(this.getOpenFailuresCount()),
        helper: `Pérdida estimada ${this.money(this.getFailureLossTotal())}`,
        tone: this.getOpenFailuresCount() > 0 ? 'danger' : 'success',
      },
      {
        label: 'Capacidad usada',
        value: `${this.getCapacitySoldPercent()}%`,
        helper: `${this.number(this.getCommittedHours())} h comprometidas`,
        tone: this.getCapacitySoldPercent() >= 85 ? 'warning' : 'purple',
      },
    ];
  }

  get tabItems(): ProductionTab[] {
    return [
      {
        key: 'all',
        label: 'Todos',
        count: this.jobs.length,
      },
      {
        key: 'active',
        label: 'Activos',
        count: this.getActivePrintsCount(),
      },
      {
        key: 'queue',
        label: 'En cola',
        count: this.getQueuedCount(),
      },
      {
        key: 'printing',
        label: 'Imprimiendo',
        count: this.getPrintingCount(),
      },
      {
        key: 'postprocessing',
        label: 'Postproceso',
        count: this.getPostprocessingCount(),
      },
      {
        key: 'ready',
        label: 'Terminados',
        count: this.getReadyTodayCount(),
      },
      {
        key: 'blocked',
        label: 'Bloqueados',
        count: this.getBlockedCount(),
      },
      {
        key: 'paused',
        label: 'Pausados',
        count: this.getPausedCount(),
      },
    ];
  }

  getActivePrintsCount(): number {
    return this.jobs.filter((job: ProductionJob) => this.isActiveJob(job)).length;
  }

  getQueuedCount(): number {
    return this.jobs.filter((job: ProductionJob) => this.isQueuedJob(job)).length;
  }

  getPrintingCount(): number {
    return this.jobs.filter((job: ProductionJob) => this.isPrintingJob(job)).length;
  }

  getPostprocessingCount(): number {
    return this.jobs.filter((job: ProductionJob) => {
      return this.getNormalizedJobType(job) === 'postprocess' &&
        !['finished', 'cancelled', 'failed'].includes(job.status);
    }).length;
  }

  getReadyTodayCount(): number {
    return this.jobs.filter(
      (job: ProductionJob) => job.status === 'finished',
    ).length;
  }

  getOverdueCount(): number {
    return this.queues.filter((queue: ProductionQueue) => this.isQueueOverdue(queue)).length;
  }

  getBlockedCount(): number {
    return this.jobs.filter((job: ProductionJob) => job.status === 'blocked').length;
  }

  getPausedCount(): number {
    return this.jobs.filter((job: ProductionJob) => job.status === 'paused').length;
  }

  getFailedCount(): number {
    return this.jobs.filter((job: ProductionJob) => job.status === 'failed').length;
  }

  getCancelledCount(): number {
    return this.jobs.filter((job: ProductionJob) => job.status === 'cancelled').length;
  }

  getOpenFailuresCount(): number {
    return this.failures.filter((failure: ProductionFailure) => {
      return (failure.status || 'open') === 'open';
    }).length;
  }

  getJobsWithoutPrinterCount(): number {
    return this.jobs.filter((job: ProductionJob) => {
      return this.getNormalizedJobType(job) === 'print' &&
        !job.printer &&
        !['finished', 'cancelled', 'failed'].includes(job.status);
    }).length;
  }

  private isActiveJob(job: ProductionJob): boolean {
    return [
      'in_progress',
      'printing',
      'in_production',
      'paused',
      'blocked',
      'waiting_material',
      'waiting_approval',
    ].includes(job.status);
  }

  private isQueuedJob(job: ProductionJob): boolean {
    return [
      'pending',
      'scheduled',
      'assigned',
      'ready',
      'approved',
      'queued',
    ].includes(job.status);
  }

  private isPrintingJob(job: ProductionJob): boolean {
    return ['in_progress', 'printing', 'in_production'].includes(job.status) &&
      this.getNormalizedJobType(job) === 'print';
  }

  /* =========================
     CAPACITY
  ========================= */

  getCapacitySoldPercent(): number {
    const committedMinutes = this.getCommittedMinutes();
    const monthlyCapacityMinutes = this.getMonthlyCapacityMinutes();

    if (monthlyCapacityMinutes <= 0) {
      return 0;
    }

    return Math.min(
      100,
      Math.round((committedMinutes / monthlyCapacityMinutes) * 100),
    );
  }

  getCommittedMinutes(): number {
    return this.jobs
      .filter((job: ProductionJob) => !['finished', 'cancelled', 'failed'].includes(job.status))
      .reduce(
        (sum: number, job: ProductionJob) => sum + this.toNumber(job.estimated_minutes),
        0,
      );
  }

  getCommittedHours(): number {
    return Math.round((this.getCommittedMinutes() / 60) * 10) / 10;
  }

  getMonthlyCapacityMinutes(): number {
    const dailyCapacityHours = this.printers
      .filter((printer: Printer) => this.isPrinterActive(printer))
      .reduce((sum: number, printer: Printer) => {
        return sum + this.toNumber((printer as any).daily_capacity_hours);
      }, 0);

    return dailyCapacityHours * 22 * 60;
  }

  getAvailableCapacityHours(): number {
    const total = this.getMonthlyCapacityMinutes() / 60;
    const used = this.getCommittedMinutes() / 60;

    return Math.max(0, Math.round((total - used) * 10) / 10);
  }

  /* =========================
     JOB DISPLAY
  ========================= */

  getProductionCode(job: ProductionJob): string {
    return job._queue_code || this.findQueueForJob(job)?.code || `PR-${job.queue}`;
  }

  getJobName(job: ProductionJob): string {
    const code = this.getProductionCode(job);
    const name = this.pickString(job, ['name', 'title']);

    return name ? `${code} · ${name}` : `${code} · Trabajo #${job.id}`;
  }

  getJobDescription(job: ProductionJob): string {
    return (
      this.pickString(job, ['description', 'notes', 'item_name', 'file_name']) ||
      this.getJobProductName(job) ||
      this.getJobBomName(job) ||
      'Sin descripción'
    );
  }

  getJobClientName(job: ProductionJob): string {
    return (
      job._client_name ||
      this.findQueueForJob(job)?.client_name ||
      this.pickString(job, ['client_name', 'customer_name']) ||
      this.getOriginLabel(job._origin_type || this.findQueueForJob(job)?.origin_type || '')
    );
  }

  getJobOrderNumber(job: ProductionJob): string {
    return (
      job._order_number ||
      this.findQueueForJob(job)?.order_number ||
      this.pickString(job, ['order_number', 'order_code']) ||
      '-'
    );
  }

  getJobProductName(job: ProductionJob): string {
    return (
      job._product_name ||
      this.findQueueForJob(job)?.product_name ||
      this.pickString(job, ['product_name']) ||
      ''
    );
  }

  getJobBomName(job: ProductionJob): string {
    return (
      job._bom_name ||
      this.findQueueForJob(job)?.bom_name ||
      this.pickString(job, ['bom_name']) ||
      ''
    );
  }

  getJobType(job: ProductionJob): string {
    return this.pickString(job, ['job_type', 'type']) || 'print';
  }

  getNormalizedJobType(job: ProductionJob): ProductionTypeFilter {
    const type = this.getJobType(job);

    const mapping: Record<string, ProductionTypeFilter> = {
      print: 'print',
      design: 'other',
      slicing: 'other',
      post_process: 'postprocess',
      postprocess: 'postprocess',
      postprocessing: 'postprocess',
      sanding: 'postprocess',
      painting: 'paint',
      paint: 'paint',
      assembly: 'assembly',
      quality_control: 'quality',
      quality: 'quality',
      service: 'other',
      other: 'other',
    };

    return mapping[type] || 'other';
  }

  getJobOrigin(job: ProductionJob): string {
    const origin = this.pickString(job, ['job_origin', 'origin']);

    const labels: Record<string, string> = {
      order_item: 'Ítem de pedido',
      bom: 'BOM / Receta',
      manual: 'Manual',
      reprint: 'Reimpresión',
      rework: 'Retrabajo',
    };

    return labels[origin] || origin || '-';
  }

  getOriginLabel(origin: string): string {
    const labels: Record<string, string> = {
      order: 'Pedido',
      stock: 'Para stock',
      manual: 'Manual',
      internal: 'Interna',
      reprint: 'Reimpresión',
    };

    return labels[origin] || 'Sin cliente';
  }

  getJobPriority(job: ProductionJob): string {
    return this.pickString(job, ['priority']) || this.findQueueForJob(job)?.priority || 'normal';
  }

  getJobPrinterName(job: ProductionJob): string {
    if ((job as any).printer_name) {
      return String((job as any).printer_name);
    }

    if (!job.printer) {
      return 'Sin asignar';
    }

    const printer = this.printers.find((item: Printer) => item.id === job.printer);

    if (!printer) {
      return `Impresora #${job.printer}`;
    }

    return printer.name;
  }

  getJobMaterialSummary(job: ProductionJob): string {
    const reservations = this.getJobReservations(job);
    const estimated = this.toNumber(job.estimated_material_quantity);

    if (reservations.length > 0) {
      const first = reservations[0];
      const totalReserved = reservations.reduce((sum: number, reservation: ProductionReservation) => {
        return sum + this.toNumber(reservation.reserved_quantity);
      }, 0);

      const unit = first.inventory_unit || 'g';
      const name = first.inventory_name || `${reservations.length} reserva/s`;

      return `${name} · ${this.number(totalReserved)} ${unit}`;
    }

    if (estimated > 0) {
      return `${this.number(estimated)} g estimados`;
    }

    return 'Sin reserva';
  }

  getJobReservations(job: ProductionJob): ProductionReservation[] {
    const reservations = job.material_reservations;

    if (Array.isArray(reservations) && reservations.length > 0) {
      return reservations;
    }

    return this.reservations.filter((reservation: ProductionReservation) => reservation.job === job.id);
  }

  getJobProgress(job: ProductionJob): number {
    if (job.status === 'finished') {
      return 100;
    }

    if (job.status === 'cancelled' || job.status === 'failed') {
      return 0;
    }

    const estimated = this.toNumber(job.estimated_minutes);
    const worked = this.toNumber(job.actual_work_minutes);

    if (estimated <= 0) {
      return this.getProgressByStatus(job.status);
    }

    const progress = Math.round((worked / estimated) * 100);

    return Math.min(100, Math.max(0, progress));
  }

  getProgressByStatus(status: string): number {
    const progress: Record<string, number> = {
      pending: 0,
      scheduled: 5,
      assigned: 10,
      ready: 12,
      approved: 12,
      queued: 18,
      waiting_material: 20,
      waiting_approval: 20,
      in_progress: 60,
      printing: 60,
      in_production: 60,
      paused: 45,
      blocked: 35,
      finished: 100,
      cancelled: 0,
      failed: 0,
    };

    return progress[status] || 0;
  }

  getProgressWidth(job: ProductionJob): string {
    return `${this.getJobProgress(job)}%`;
  }

  getRemainingTime(job: ProductionJob): string {
    const remaining = this.getRemainingMinutes(job);

    if (remaining === 0) {
      return '-';
    }

    return this.formatMinutes(remaining);
  }

  getEstimatedTime(job: ProductionJob): string {
    const estimated = this.toNumber(job.estimated_minutes);

    if (estimated <= 0) {
      return '-';
    }

    return this.formatMinutes(estimated);
  }

  getWorkedTime(job: ProductionJob): string {
    const worked = this.toNumber(job.actual_work_minutes);

    if (worked <= 0) {
      return '-';
    }

    return this.formatMinutes(worked);
  }

  getJobHealth(job: ProductionJob): ProductionHealth {
    if (['blocked', 'failed'].includes(job.status)) {
      return 'danger';
    }

    if (job.status === 'paused') {
      return 'warning';
    }

    if (this.getJobPriority(job) === 'urgent') {
      return 'danger';
    }

    if (this.getJobPriority(job) === 'high') {
      return 'warning';
    }

    if (job.status === 'finished') {
      return 'success';
    }

    if (this.isPrintingJob(job)) {
      return 'blue';
    }

    if (this.getNormalizedJobType(job) === 'postprocess') {
      return 'purple';
    }

    return 'neutral';
  }

  getJobActionHint(job: ProductionJob): string {
    if (job.status === 'blocked') {
      return 'Resolver bloqueo antes de continuar.';
    }

    const queue = this.getSelectedQueue(job);
    const queueAction = this.getSelectedQueueAction(queue);

    if (queue?.status === 'finished') {
      return 'Producción finalizada.';
    }

    if (queue?.status === 'quality_check' && this.isQueueQualityApproved(queue, job)) {
      return 'Calidad aprobada. Cerrá la producción para dejar el pedido listo.';
    }

    if (queueAction.action && queueAction.label && queueAction.label !== 'Sin acción') {
      return queueAction.label;
    }

    if (this.getNormalizedJobType(job) === 'print' && !job.printer && !['finished', 'cancelled', 'failed'].includes(job.status)) {
      return 'Asignar impresora.';
    }

    if (this.getJobReservations(job).length === 0 && this.toNumber(job.estimated_material_quantity) > 0) {
      return 'Revisar reserva de material.';
    }

    if (job.status === 'paused') {
      return 'Reanudar o revisar motivo de pausa.';
    }

    if (this.isQueuedJob(job)) {
      return 'Listo para entrar a producción.';
    }

    if (this.isPrintingJob(job)) {
      return 'Controlar avance y calidad.';
    }

    if (this.getNormalizedJobType(job) === 'postprocess') {
      return 'Completar terminación y control.';
    }

    if (job.status === 'finished') {
      return 'Cerrar producción, mandar a stock o entregar.';
    }

    return 'Sin acción urgente.';
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      draft: 'Borrador',
      pending: 'Pendiente',
      planned: 'Planificada',
      materials_reserved: 'Material reservado',
      scheduled: 'Programado',
      assigned: 'Asignado',
      ready: 'Listo para iniciar',
      approved: 'En cola',
      queued: 'En cola',
      waiting_material: 'Esperando material',
      waiting_approval: 'Esperando aprobación',
      in_progress: 'En progreso',
      printing: 'Imprimiendo',
      in_production: 'En producción',
      on_hold: 'En espera',
      postprocess: 'Postproceso',
      quality_check: 'Control de calidad',
      partially_finished: 'Parcial',
      paused: 'Pausado',
      blocked: 'Bloqueado',
      finished: 'Finalizado',
      failed: 'Fallido',
      cancelled: 'Cancelado',
    };

    return labels[status] || status;
  }

  getJobTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      print: 'Impresión',
      design: 'Diseño',
      slicing: 'Laminado',
      post_process: 'Postproceso',
      postprocess: 'Postproceso',
      sanding: 'Lijado',
      painting: 'Pintura',
      paint: 'Pintura',
      assembly: 'Armado',
      quality_control: 'Control',
      quality: 'Control',
      packaging: 'Embalaje',
      service: 'Servicio',
      other: 'Otro',
    };

    return labels[type] || type || 'Impresión';
  }

  getPriorityLabel(priority: string): string {
    const labels: Record<string, string> = {
      low: 'Baja',
      normal: 'Normal',
      high: 'Alta',
      urgent: 'Urgente',
    };

    return labels[priority] || priority || 'Normal';
  }

  getStatusClass(status: string): string {
    return `status-${status || 'pending'}`;
  }

  getPriorityClass(priority: string): string {
    return `priority-${priority || 'normal'}`;
  }

  getHealthClass(health: ProductionHealth | string): string {
    return `health-${health || 'neutral'}`;
  }

  getKpiClass(tone: ProductionHealth): string {
    return `kpi-${tone}`;
  }

  /* =========================
     PRINTERS
  ========================= */

  getPrinterStatus(printer: Printer): string {
    return (printer as any).status || 'available';
  }

  getPrinterStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      available: 'Libre',
      busy: 'Imprimiendo',
      printing: 'Imprimiendo',
      maintenance: 'Mantenimiento',
      offline: 'Offline',
      out_of_service: 'Fuera de servicio',
    };

    return labels[status] || status;
  }

  getPrinterStatusClass(printer: Printer): string {
    return `printer-${this.getPrinterStatus(printer)}`;
  }

  getPrinterLoads(): PrinterLoad[] {
    return this.printers.map((printer: Printer) => {
      const activeJobs = this.jobs.filter((job: ProductionJob) => {
        return job.printer === printer.id &&
          ['printing', 'in_progress', 'in_production'].includes(job.status);
      }).length;

      const queuedJobs = this.jobs.filter((job: ProductionJob) => {
        return job.printer === printer.id && this.isQueuedJob(job);
      }).length;

      const dailyCapacity = this.toNumber((printer as any).daily_capacity_hours);
      const loadPercent = dailyCapacity > 0
        ? Math.min(100, Math.round(((activeJobs + queuedJobs) / dailyCapacity) * 100))
        : 0;

      return {
        printer,
        activeJobs,
        queuedJobs,
        status: this.getPrinterStatus(printer),
        loadPercent,
      };
    });
  }

  private isPrinterActive(printer: Printer): boolean {
    if ((printer as any).active === false) {
      return false;
    }

    return !['out_of_service', 'offline'].includes(this.getPrinterStatus(printer));
  }

  getAvailablePrintersCount(): number {
    return this.printers.filter((printer: Printer) => {
      return this.getPrinterStatus(printer) === 'available';
    }).length;
  }

  getBusyPrintersCount(): number {
    return this.printers.filter((printer: Printer) => {
      return ['busy', 'printing'].includes(this.getPrinterStatus(printer));
    }).length;
  }

  getMaintenancePrintersCount(): number {
    return this.printers.filter((printer: Printer) => {
      return ['maintenance', 'out_of_service', 'offline'].includes(this.getPrinterStatus(printer));
    }).length;
  }

  /* =========================
     MATERIALS / FAILURES
  ========================= */

  getMaterialCommittedTotal(): number {
    return this.reservations
      .filter((reservation: ProductionReservation) => {
        const status = this.pickString(reservation, ['status']);

        return ['active', 'partially_consumed'].includes(status);
      })
      .reduce((sum: number, reservation: ProductionReservation) => {
        return sum + this.toNumber(reservation.reserved_quantity);
      }, 0);
  }

  getMaterialConsumedTotal(): number {
    return this.reservations.reduce(
      (sum: number, reservation: ProductionReservation) => {
        return sum + this.toNumber(reservation.consumed_quantity);
      },
      0,
    );
  }

  getActiveReservationsCount(): number {
    return this.reservations.filter((reservation: ProductionReservation) => {
      const status = this.pickString(reservation, ['status']);

      return ['active', 'partially_consumed'].includes(status);
    }).length;
  }

  getFailureLossTotal(): number {
    return this.failures.reduce((sum: number, failure: ProductionFailure) => {
      return sum + this.toNumber(failure.total_loss_cost);
    }, 0);
  }

  getRecentFailures(): ProductionFailure[] {
    return this.failures.slice(0, 5);
  }

  /* =========================
     ALERTS / BOTTLENECKS
  ========================= */

  get alerts(): ProductionAlert[] {
    const alerts: ProductionAlert[] = [];

    if (this.getBlockedCount() > 0) {
      alerts.push({
        title: 'Trabajos bloqueados',
        description: `${this.getBlockedCount()} trabajos necesitan revisión.`,
        tone: 'danger',
        target: 'blocked',
      });
    }

    if (this.getOpenFailuresCount() > 0) {
      alerts.push({
        title: 'Fallas abiertas',
        description: `${this.getOpenFailuresCount()} fallas · pérdida estimada ${this.money(this.getFailureLossTotal())}.`,
        tone: 'danger',
        target: 'failures',
      });
    }

    if (this.getJobsWithoutPrinterCount() > 0) {
      alerts.push({
        title: 'Falta asignar impresora',
        description: `${this.getJobsWithoutPrinterCount()} trabajos de impresión todavía no tienen máquina.`,
        tone: 'warning',
        target: 'without_printer',
      });
    }

    if (this.getActiveReservationsCount() > 0) {
      alerts.push({
        title: 'Material reservado',
        description: `${this.getActiveReservationsCount()} reservas activas por cerrar.`,
        tone: 'blue',
        target: 'reservations',
      });
    }

    if (this.getCapacitySoldPercent() >= 90) {
      alerts.push({
        title: 'Capacidad muy alta',
        description: 'La capacidad comprometida está cerca del límite.',
        tone: 'warning',
        target: 'capacity',
      });
    }

    if (alerts.length === 0) {
      alerts.push({
        title: 'Sin alertas críticas',
        description: 'Producción sin bloqueos relevantes.',
        tone: 'success',
        target: '',
      });
    }

    return alerts;
  }

  get bottlenecks(): BottleneckItem[] {
    return [
      {
        label: 'Sin impresora asignada',
        value: this.getJobsWithoutPrinterCount(),
        helper: 'No pueden entrar a máquina',
        tone: this.getJobsWithoutPrinterCount() > 0 ? 'warning' : 'success',
      },
      {
        label: 'Bloqueados',
        value: this.getBlockedCount(),
        helper: 'Requieren intervención',
        tone: this.getBlockedCount() > 0 ? 'danger' : 'success',
      },
      {
        label: 'Pausados',
        value: this.getPausedCount(),
        helper: 'Revisar motivo',
        tone: this.getPausedCount() > 0 ? 'warning' : 'success',
      },
      {
        label: 'Reservas activas',
        value: this.getActiveReservationsCount(),
        helper: 'Material comprometido',
        tone: this.getActiveReservationsCount() > 0 ? 'purple' : 'neutral',
      },
    ];
  }

  applyAlert(alert: ProductionAlert): void {
    if (alert.target === 'blocked') {
      this.setStatusFilter('blocked');
      return;
    }

    if (alert.target === 'without_printer') {
      this.setStatusFilter('without_printer');
      return;
    }

    if (alert.target === 'failures') {
      this.setStatusFilter('failed');
      return;
    }
  }

  /* =========================
     LISTS
  ========================= */

  getUpcomingFinishes(): ProductionJob[] {
    return this.jobs
      .filter((job: ProductionJob) => {
        return !['finished', 'cancelled', 'failed'].includes(job.status);
      })
      .sort((a: ProductionJob, b: ProductionJob) => {
        return this.getRemainingMinutes(a) - this.getRemainingMinutes(b);
      })
      .slice(0, 5);
  }

  private getRemainingMinutes(job: ProductionJob): number {
    const estimated = this.toNumber(job.estimated_minutes);
    const worked = this.toNumber(job.actual_work_minutes);

    return Math.max(0, estimated - worked);
  }

  /* =========================
     QUEUE
  ========================= */

  isQueueOverdue(queue: ProductionQueue): boolean {
    if (queue.is_overdue !== undefined) {
      return !!queue.is_overdue;
    }

    const promisedDate = this.pickString(queue, ['promised_date']);

    if (!promisedDate) {
      return false;
    }

    const status = this.pickString(queue, ['status']);

    if (['finished', 'ready', 'cancelled'].includes(status)) {
      return false;
    }

    const today = new Date();
    const date = new Date(`${promisedDate}T00:00:00`);

    today.setHours(0, 0, 0, 0);
    date.setHours(0, 0, 0, 0);

    return date < today;
  }

  /* =========================
     EXPORT
  ========================= */

  exportProduction(): void {
    const headers = [
      'Producción',
      'Trabajo',
      'Cliente',
      'Pedido',
      'Producto',
      'BOM',
      'Tipo',
      'Estado',
      'Prioridad',
      'Impresora',
      'Material',
      'Progreso',
      'Estimado',
      'Restante',
      'Acción sugerida',
    ];

    const rows = this.filteredJobs.map((job: ProductionJob) => [
      this.getProductionCode(job),
      this.getJobName(job),
      this.getJobClientName(job),
      this.getJobOrderNumber(job),
      this.getJobProductName(job),
      this.getJobBomName(job),
      this.getJobTypeLabel(this.getJobType(job)),
      this.getStatusLabel(job.status),
      this.getPriorityLabel(this.getJobPriority(job)),
      this.getJobPrinterName(job),
      this.getJobMaterialSummary(job),
      `${this.getJobProgress(job)}%`,
      this.getEstimatedTime(job),
      this.getRemainingTime(job),
      this.getJobActionHint(job),
    ]);

    const csv = [
      headers,
      ...rows,
    ]
      .map((row) => row.map((value) => this.formatCsvValue(value)).join(','))
      .join('\n');

    this.downloadCsv(csv);
  }

  private downloadCsv(csv: string): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `produccion_${this.formatDateKey(new Date())}.csv`;
    link.click();

    window.URL.revokeObjectURL(url);
  }

  private formatCsvValue(value: unknown): string {
    const text = String(value ?? '').replace(/"/g, '""');

    return `"${text}"`;
  }

  /* =========================
     FORMATTERS
  ========================= */

  money(value: string | number | null | undefined): string {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(this.toNumber(value));
  }

  number(value: string | number | null | undefined): string {
    return new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: 0,
    }).format(this.toNumber(value));
  }

  formatMinutes(minutesValue: string | number | null | undefined): string {
    const minutes = Math.max(0, this.toNumber(minutesValue));

    if (minutes === 0) {
      return '-';
    }

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = Math.round(minutes % 60);

    if (hours <= 0) {
      return `${remainingMinutes}m`;
    }

    if (remainingMinutes <= 0) {
      return `${hours}h`;
    }

    return `${hours}h ${remainingMinutes}m`;
  }

  private formatDateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private normalize(value: string | number | null | undefined): string {
    return (value ?? '')
      .toString()
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  toNumber(value: unknown): number {
    const parsed = Number(value);

    if (Number.isNaN(parsed)) {
      return 0;
    }

    return parsed;
  }

  private pickString(source: unknown, keys: string[]): string {
    const object = source as any;

    for (const key of keys) {
      const value = object?.[key];

      if (value === null || value === undefined || value === '') {
        continue;
      }

      return String(value);
    }

    return '';
  }

  


  private getQueueQualityChecks(
    queue: ProductionQueue | null,
    job: ProductionJob | null = this.selectedJob,
  ): QualityCheck[] {
    if (!queue?.id) {
      return [];
    }

    return this.qualityChecks
      .filter((item: QualityCheck) => {
        const sameQueue = item.queue === queue.id;
        const sameJob = !job || !item.job || item.job === job.id;

        return sameQueue && sameJob;
      })
      .sort((a: QualityCheck, b: QualityCheck) => {
        const dateA = new Date((a as any).checked_at || (a as any).created_at || '').getTime() || 0;
        const dateB = new Date((b as any).checked_at || (b as any).created_at || '').getTime() || 0;

        return dateB - dateA;
      });
  }

  private getApprovedQualityCheck(
    queue: ProductionQueue | null,
    job: ProductionJob | null = this.selectedJob,
  ): QualityCheck | null {
    return this.getQueueQualityChecks(queue, job)
      .find((item: QualityCheck) => item.result === 'approved') || null;
  }

  private getCurrentQualityCheck(
    queue: ProductionQueue | null,
    job: ProductionJob | null = this.selectedJob,
  ): QualityCheck | null {
    return (
      this.getApprovedQualityCheck(queue, job) ||
      this.getQueueQualityChecks(queue, job)[0] ||
      null
    );
  }

  private isQueueQualityApproved(
    queue: ProductionQueue | null,
    job: ProductionJob | null = this.selectedJob,
  ): boolean {
    if (!queue) {
      return false;
    }

    return (queue as any).quality_approved === true || !!this.getApprovedQualityCheck(queue, job);
  }

  /* =========================
     DETAIL DRAWER / PROCESS
  ========================= */

  getSelectedQueue(job: ProductionJob | null): ProductionQueue | null {
    if (!job) {
      return null;
    }

    return job._queue || this.findQueueForJob(job);
  }

  getJobQuantityLabel(job: ProductionJob): string {
    const queue = this.getSelectedQueue(job);
    const quantity = queue?.quantity_planned || job.quantity || '1';

    return `${this.number(quantity)} u.`;
  }

  getJobImages(job: ProductionJob | null): string[] {
    if (!job) {
      return [];
    }

    const queue = this.getSelectedQueue(job) as any;
    const jobAny = job as any;
    const urls: string[] = [];

    const pushIfImage = (value: unknown): void => {
      if (!value) {
        return;
      }

      const text = String(value).trim();

      if (!text) {
        return;
      }

      if (this.looksLikeImageUrl(text)) {
        urls.push(text);
      }
    };

    const collectFromObject = (source: any): void => {
      if (!source || typeof source !== 'object') {
        return;
      }

      [
        'image',
        'image_url',
        'imageUrl',
        'main_image',
        'main_image_url',
        'mainImage',
        'mainImageUrl',
        'thumbnail',
        'thumbnail_url',
        'preview',
        'preview_url',
        'photo',
        'photo_url',
        'render_url',
        'file_url',
      ].forEach((key) => pushIfImage(source[key]));

      [
        'images',
        'gallery',
        'photos',
        'product_images',
      ].forEach((key) => {
        const value = source[key];

        if (Array.isArray(value)) {
          value.forEach((item) => {
            if (typeof item === 'string') {
              pushIfImage(item);
            } else if (item && typeof item === 'object') {
              pushIfImage(item.url);
              pushIfImage(item.image);
              pushIfImage(item.image_url);
              pushIfImage(item.thumbnail);
            }
          });
        }
      });
    };

    collectFromObject(jobAny);
    collectFromObject(queue);
    collectFromObject(jobAny.file);
    collectFromObject(jobAny.product);
    collectFromObject(queue?.product_detail);
    collectFromObject(queue?.product);

    return Array.from(new Set(urls));
  }

  private looksLikeImageUrl(value: string): boolean {
    const lower = value.toLowerCase();

    return (
      lower.startsWith('http://') ||
      lower.startsWith('https://') ||
      lower.startsWith('/media/') ||
      lower.startsWith('/uploads/') ||
      lower.startsWith('data:image/') ||
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.webp') ||
      lower.endsWith('.gif')
    );
  }

  getProcessSteps(job: ProductionJob): ProductionStep[] {
    const queue = this.getSelectedQueue(job);
    const queueJobs = this.jobs.filter((item: ProductionJob) => item.queue === job.queue);

    const postprocessJob = queueJobs.find((item: ProductionJob) => {
      return this.getNormalizedJobType(item) === 'postprocess';
    }) || null;

    const qualityCheck = this.getCurrentQualityCheck(queue, job);

    const reservations = this.getJobReservations(job);
    const firstReservation = reservations[0] || null;

    const timelineIndex = this.getTimelineIndex(
      queue,
      job,
      postprocessJob,
      qualityCheck,
      reservations.length > 0,
    );

    const failedIndex =
      job.status === 'failed'
        ? 3
        : qualityCheck?.result === 'rejected'
          ? 5
          : null;

    const orderLabel = this.getJobOrderNumber(job) !== '-'
      ? `Pedido ${this.getJobOrderNumber(job)} · ${this.getJobClientName(job)}`
      : `${this.getOriginLabel(queue?.origin_type || job._origin_type || '')} · ${this.getJobClientName(job)}`;

    const bomLabel = this.getJobBomName(job)
      ? `BOM: ${this.getJobBomName(job)} · ${this.getJobQuantityLabel(job)}`
      : `Trabajo ${this.getJobQuantityLabel(job)} · ${this.getJobOrigin(job)}`;

    const materialLabel = reservations.length > 0
      ? this.getJobMaterialSummary(job)
      : 'Sin reserva de material todavía';

    const productionLabel = `${this.getJobPrinterName(job)} · ${this.getEstimatedTime(job)} estimado`;

    const postprocessLabel = postprocessJob
      ? `${this.getStatusLabel(postprocessJob.status)} · ${this.getJobTypeLabel(this.getJobType(postprocessJob))}`
      : 'Sin postproceso definido';

    const qualityLabel = qualityCheck
      ? `${qualityCheck.result === 'approved' ? 'Aprobado' : qualityCheck.result === 'rework_required' ? 'Requiere retrabajo' : this.getStatusLabel(qualityCheck.result)}`
      : 'Pendiente de control';

    const closingLabel = queue?.origin_type === 'stock'
      ? 'Cerrar producción y generar stock terminado'
      : 'Cerrar producción y dejar listo para entrega';

    return [
      {
        key: 'order',
        label: 'Pedido / origen',
        description: orderLabel,
        date: this.formatDateTimeLabel(queue?.created_at || job.created_at),
        status: this.getStepStatus(0, timelineIndex, failedIndex),
      },
      {
        key: 'planned',
        label: 'Planificación',
        description: bomLabel,
        date: this.formatDateTimeLabel(queue?.planned_start_at || queue?.created_at),
        status: this.getStepStatus(1, timelineIndex, failedIndex),
      },
      {
        key: 'materials',
        label: 'Materiales',
        description: materialLabel,
        date: this.formatDateTimeLabel(firstReservation?.created_at),
        status: this.getStepStatus(2, timelineIndex, failedIndex),
      },
      {
        key: 'production',
        label: 'Producción / impresión',
        description: productionLabel,
        date: this.formatDateTimeLabel(job.started_at || queue?.production_started_at),
        status: this.getStepStatus(3, timelineIndex, failedIndex),
      },
      {
        key: 'postprocess',
        label: 'Postproceso',
        description: postprocessLabel,
        date: this.formatDateTimeLabel(postprocessJob?.started_at || postprocessJob?.finished_at),
        status: this.getStepStatus(4, timelineIndex, failedIndex),
      },
      {
        key: 'quality',
        label: 'Control de calidad',
        description: qualityLabel,
        date: this.formatDateTimeLabel(qualityCheck?.checked_at),
        status: this.getStepStatus(5, timelineIndex, failedIndex),
      },
      {
        key: 'finished',
        label: 'Cierre',
        description: closingLabel,
        date: this.formatDateTimeLabel(queue?.finished_at || job.finished_at),
        status: this.getStepStatus(6, timelineIndex, failedIndex),
      },
    ];
  }

  private getTimelineIndex(
    queue: ProductionQueue | null,
    job: ProductionJob,
    postprocessJob: ProductionJob | null,
    qualityCheck: QualityCheck | null,
    hasReservations: boolean,
  ): number {
    const queueStatus = queue?.status || '';

    if (!queue) {
      return 0;
    }

    // Producción completamente cerrada:
    // devuelve 7 para que también "Cierre" quede como done/verde.
    if (queueStatus === 'finished') {
      return 7;
    }

    // Calidad aprobada pero producción todavía no cerrada:
    // Cierre queda como etapa actual/morada.
    if (qualityCheck?.result === 'approved') {
      return 6;
    }

    if (queueStatus === 'quality_check' || queueStatus === 'partially_finished') {
      return 5;
    }

    if (
      queueStatus === 'postprocess' ||
      !!postprocessJob?.started_at ||
      !!postprocessJob?.finished_at
    ) {
      return 4;
    }

    if (
      queueStatus === 'in_progress' ||
      ['in_progress', 'paused', 'blocked'].includes(job.status)
    ) {
      return 3;
    }

    if (queueStatus === 'materials_reserved') {
      return 3;
    }

    if (queueStatus === 'planned') {
      return 2;
    }

    if (queueStatus === 'pending' || queueStatus === 'draft') {
      return 1;
    }

    if (hasReservations) {
      return 1;
    }

    return 0;
  }

  private getStepStatus(
    index: number,
    currentIndex: number,
    failedIndex: number | null,
  ): 'done' | 'current' | 'pending' | 'failed' {
    if (failedIndex !== null && index === failedIndex) {
      return 'failed';
    }

    if (index < currentIndex) {
      return 'done';
    }

    if (index === currentIndex) {
      return 'current';
    }

    return 'pending';
  }

  getTimelineClass(step: ProductionStep): string {
    return `timeline-${step.status}`;
  }

  formatDateTimeLabel(value: string | null | undefined): string {
    if (!value) {
      return '';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return '';
    }

    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  /* =========================
     TRACK BY
  ========================= */

  trackJob(index: number, job: ProductionJob): number {
    return job.id;
  }

  trackTab(index: number, tab: ProductionTab): string {
    return tab.key;
  }

  trackKpi(index: number, kpi: ProductionKpi): string {
    return `${kpi.label}-${index}`;
  }

  trackPrinterLoad(index: number, item: PrinterLoad): number {
    return item.printer.id;
  }

  trackAlert(index: number, alert: ProductionAlert): string {
    return `${alert.title}-${index}`;
  }

  trackBottleneck(index: number, item: BottleneckItem): string {
    return `${item.label}-${index}`;
  }

  trackFailure(index: number, failure: ProductionFailure): number {
    return failure.id;
  }
}
