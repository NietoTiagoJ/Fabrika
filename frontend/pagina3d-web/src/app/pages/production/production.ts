import {
  ChangeDetectorRef,
  Component,
  NgZone,
  OnInit,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';

import {
  ProductionService,
  ProductionJob,
  ProductionQueue,
  ProductionReservation,
  ProductionFailure,
  ProductionEvent,
} from '../../core/services/production';

import {
  PrintersService,
  Printer,
} from '../../core/services/printers';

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
  failures: ProductionFailure[] = [];
  events: ProductionEvent[] = [];
  printers: Printer[] = [];

  loading = true;
  error = '';
  successMessage = '';

  selectedJob: ProductionJob | null = null;

  searchTerm = '';
  statusFilter: ProductionStatusFilter = 'all';
  priorityFilter: ProductionPriorityFilter = 'all';
  typeFilter: ProductionTypeFilter = 'all';
  printerFilter = 'all';

  constructor(
    private productionService: ProductionService,
    private printersService: PrintersService,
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
      failures: this.productionService.getFailures(),
      events: this.productionService.getEvents(),
      printers: this.printersService.getPrinters(),
    }).subscribe({
      next: (response) => {
        this.zone.run(() => {
          this.jobs = this.normalizeList<ProductionJob>(response.jobs);
          this.queues = this.normalizeList<ProductionQueue>(response.queues);
          this.reservations = this.normalizeList<ProductionReservation>(response.reservations);
          this.failures = this.normalizeList<ProductionFailure>(response.failures);
          this.events = this.normalizeList<ProductionEvent>(response.events);
          this.printers = this.normalizeList<Printer>(response.printers);

          if (this.selectedJob) {
            this.selectedJob =
              this.jobs.find((job: ProductionJob) => job.id === this.selectedJob?.id) ||
              this.jobs[0] ||
              null;
          } else {
            this.selectedJob = this.jobs[0] || null;
          }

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

  private normalizeList<T>(value: T[] | { results?: T[] } | null | undefined): T[] {
    if (Array.isArray(value)) {
      return value;
    }

    if (value?.results && Array.isArray(value.results)) {
      return value.results;
    }

    return [];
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
        this.getJobName(job),
        this.getJobDescription(job),
        this.getJobClientName(job),
        this.getJobOrderNumber(job),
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
        this.getJobType(job) === this.typeFilter;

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
      return ['printing', 'in_progress', 'in_production'].includes(job.status);
    }

    if (this.statusFilter === 'postprocessing') {
      return job.status === 'postprocessing';
    }

    if (this.statusFilter === 'ready') {
      return ['ready', 'finished'].includes(job.status);
    }

    if (this.statusFilter === 'without_printer') {
      return !job.printer && !['finished', 'ready', 'cancelled'].includes(job.status);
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
        label: 'Listos',
        value: String(this.getReadyTodayCount()),
        helper: 'Finalizados o listos para entregar',
        tone: 'success',
      },
      {
        label: 'Fallas',
        value: String(this.failures.length),
        helper: `Pérdida estimada ${this.money(this.getFailureLossTotal())}`,
        tone: this.failures.length > 0 ? 'danger' : 'success',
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
        label: 'Listos',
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
    return this.jobs.filter(
      (job: ProductionJob) =>
        ['in_progress', 'printing', 'in_production'].includes(job.status),
    ).length;
  }

  getPostprocessingCount(): number {
    return this.jobs.filter((job: ProductionJob) => job.status === 'postprocessing').length;
  }

  getReadyTodayCount(): number {
    return this.jobs.filter(
      (job: ProductionJob) => ['finished', 'ready'].includes(job.status),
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

  getJobsWithoutPrinterCount(): number {
    return this.jobs.filter((job: ProductionJob) => {
      return !job.printer && !['finished', 'ready', 'cancelled'].includes(job.status);
    }).length;
  }

  private isActiveJob(job: ProductionJob): boolean {
    return [
      'in_progress',
      'printing',
      'in_production',
      'postprocessing',
      'paused',
      'blocked',
    ].includes(job.status);
  }

  private isQueuedJob(job: ProductionJob): boolean {
    return [
      'pending',
      'scheduled',
      'assigned',
      'approved',
      'queued',
    ].includes(job.status);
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
      .filter((job: ProductionJob) => !['finished', 'ready', 'cancelled'].includes(job.status))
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

  getJobName(job: ProductionJob): string {
    return this.pickString(job, ['name', 'title', 'order_number']) || `Trabajo #${job.id}`;
  }

  getJobDescription(job: ProductionJob): string {
    return this.pickString(job, ['description', 'notes', 'item_name', 'file_name']) || 'Sin descripción';
  }

  getJobClientName(job: ProductionJob): string {
    return this.pickString(job, ['client_name', 'customer_name']) || 'Cliente no informado';
  }

  getJobOrderNumber(job: ProductionJob): string {
    return this.pickString(job, ['order_number', 'order_code', 'order']) || '-';
  }

  getJobType(job: ProductionJob): string {
    return this.pickString(job, ['job_type', 'type']) || 'print';
  }

  getJobOrigin(job: ProductionJob): string {
    return this.pickString(job, ['job_origin', 'origin']) || '-';
  }

  getJobPriority(job: ProductionJob): string {
    return this.pickString(job, ['priority']) || 'normal';
  }

  getJobPrinterName(job: ProductionJob): string {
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
    const estimated = this.toNumber((job as any).estimated_material_quantity);

    if (reservations.length > 0) {
      return `${reservations.length} reserva/s · ${this.number(estimated)} g estimados`;
    }

    if (estimated > 0) {
      return `${this.number(estimated)} g estimados`;
    }

    return 'Sin reserva';
  }

  getJobReservations(job: ProductionJob): any[] {
    const reservations = (job as any).material_reservations;

    if (Array.isArray(reservations)) {
      return reservations;
    }

    return [];
  }

  getJobProgress(job: ProductionJob): number {
    if (['finished', 'ready'].includes(job.status)) {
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
      approved: 12,
      queued: 18,
      in_progress: 60,
      printing: 60,
      in_production: 60,
      postprocessing: 78,
      paused: 45,
      blocked: 35,
      finished: 100,
      ready: 100,
      cancelled: 0,
      failed: 0,
    };

    return progress[status] || 0;
  }

  getProgressWidth(job: ProductionJob): string {
    return `${this.getJobProgress(job)}%`;
  }

  getRemainingTime(job: ProductionJob): string {
    const estimated = this.toNumber(job.estimated_minutes);
    const worked = this.toNumber(job.actual_work_minutes);
    const remaining = Math.max(0, estimated - worked);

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

    if (['finished', 'ready'].includes(job.status)) {
      return 'success';
    }

    if (['printing', 'in_progress', 'in_production'].includes(job.status)) {
      return 'blue';
    }

    if (job.status === 'postprocessing') {
      return 'purple';
    }

    return 'neutral';
  }

  getJobActionHint(job: ProductionJob): string {
    if (job.status === 'blocked') {
      return 'Resolver bloqueo antes de continuar.';
    }

    if (!job.printer && !['finished', 'ready', 'cancelled'].includes(job.status)) {
      return 'Asignar impresora.';
    }

    if (this.getJobReservations(job).length === 0 && this.toNumber((job as any).estimated_material_quantity) > 0) {
      return 'Revisar reserva de material.';
    }

    if (job.status === 'paused') {
      return 'Reanudar o revisar motivo de pausa.';
    }

    if (this.isQueuedJob(job)) {
      return 'Listo para entrar a impresión.';
    }

    if (['printing', 'in_progress', 'in_production'].includes(job.status)) {
      return 'Controlar avance y calidad.';
    }

    if (job.status === 'postprocessing') {
      return 'Completar terminación y control.';
    }

    if (['ready', 'finished'].includes(job.status)) {
      return 'Avisar o entregar al cliente.';
    }

    return 'Sin acción urgente.';
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      pending: 'Pendiente',
      scheduled: 'Programado',
      assigned: 'Asignado',
      approved: 'En cola',
      queued: 'En cola',
      in_progress: 'En progreso',
      printing: 'Imprimiendo',
      in_production: 'Imprimiendo',
      postprocessing: 'Postproceso',
      paused: 'Pausado',
      blocked: 'Bloqueado',
      finished: 'Finalizado',
      ready: 'Listo',
      failed: 'Fallido',
      cancelled: 'Cancelado',
    };

    return labels[status] || status;
  }

  getJobTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      print: 'Impresión',
      postprocess: 'Postproceso',
      paint: 'Pintura',
      assembly: 'Armado',
      quality: 'Control',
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
          ['printing', 'in_progress', 'in_production', 'postprocessing'].includes(job.status);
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
        return sum + this.toNumber((reservation as any).reserved_quantity);
      }, 0);
  }

  getMaterialConsumedTotal(): number {
    return this.reservations.reduce(
      (sum: number, reservation: ProductionReservation) => {
        return sum + this.toNumber((reservation as any).consumed_quantity);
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
      return sum + this.toNumber((failure as any).total_loss_cost);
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

    if (this.failures.length > 0) {
      alerts.push({
        title: 'Fallas registradas',
        description: `${this.failures.length} fallas · pérdida estimada ${this.money(this.getFailureLossTotal())}.`,
        tone: 'danger',
        target: 'failures',
      });
    }

    if (this.getJobsWithoutPrinterCount() > 0) {
      alerts.push({
        title: 'Falta asignar impresora',
        description: `${this.getJobsWithoutPrinterCount()} trabajos todavía no tienen máquina.`,
        tone: 'warning',
        target: 'without_printer',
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
        label: 'En cola',
        value: this.getQueuedCount(),
        helper: 'Esperando turno',
        tone: this.getQueuedCount() > 0 ? 'purple' : 'neutral',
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
  }

  /* =========================
     LISTS
  ========================= */

  getUpcomingFinishes(): ProductionJob[] {
    return this.jobs
      .filter((job: ProductionJob) => {
        return !['finished', 'ready', 'cancelled', 'failed'].includes(job.status);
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
      'Trabajo',
      'Cliente',
      'Pedido',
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
      this.getJobName(job),
      this.getJobClientName(job),
      this.getJobOrderNumber(job),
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

  private toNumber(value: string | number | null | undefined): number {
    const numberValue = Number(value || 0);

    return Number.isFinite(numberValue) ? numberValue : 0;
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