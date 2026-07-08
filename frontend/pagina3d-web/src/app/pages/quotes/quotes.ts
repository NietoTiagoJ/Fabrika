import {
  ChangeDetectorRef,
  Component,
  NgZone,
  OnInit,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router} from '@angular/router';
import { firstValueFrom, forkJoin } from 'rxjs';

import {
  QuotesService,
  Quote,
  QuoteExtra,
  QuoteAttachment,
  CreateQuotePayload,
  CreateQuoteExtraPayload,
  ClientOption,
  FileOption,
  MaterialOption,
  PrinterOption,
} from '../../core/services/quotes';

type DocumentType = 'quote' | 'order';

type QuoteStatusFilter =
  | 'all'
  | 'pending'
  | 'draft'
  | 'sent'
  | 'approved'
  | 'rejected'
  | 'converted'
  | 'expired'
  | 'closing_soon';

type PricingMethod = 'margin' | 'multiplier' | 'manual';

type QuoteHealth =
  | 'neutral'
  | 'success'
  | 'warning'
  | 'danger'
  | 'purple';

interface QuoteTabItem {
  key: QuoteStatusFilter;
  label: string;
  count: number;
}

interface QuoteKpi {
  label: string;
  value: string;
  helper: string;
  tone: QuoteHealth;
}

interface QuoteFormModel {
  client: number | null;
  file: number | null;
  material: number | null;
  printer: number | null;

  quantity: number;
  weight_g: number;
  print_time_h: number;
  labor_time_h: number;

  pricing_method: PricingMethod;
  margin_percent: number;
  multiplier_preset: string;
  cost_multiplier: number;
  manual_price: number;

  packaging_cost: number;
  extra_cost: number;
  deposit_required: number;

  notes: string;
  internal_notes: string;
}

interface QuoteExtraDraft {
  id: number | null;
  type: string;
  name: string;
  calculation_type: string;
  percentage: number;
  amount: number;
  active: boolean;
  notes: string;
}

interface RejectionReasonItem {
  key: string;
  label: string;
  count: number;
  percentage: number;
  color: string;
}

interface PipelineChartPoint {
  label: string;
  value: number;
  x: number;
  y: number;
}

interface FunnelStep {
  key: string;
  label: string;
  value: number;
  width: number;
  percent: number;
  color: string;
}

@Component({
  selector: 'app-quotes',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
  ],
  templateUrl: './quotes.html',
  styleUrl: './quotes.scss',
})
export class Quotes implements OnInit {
  quotes: Quote[] = [];
  clients: ClientOption[] = [];
  files: FileOption[] = [];
  materials: MaterialOption[] = [];
  printers: PrinterOption[] = [];

  loading = true;
  saving = false;
  showForm = false;

  error = '';
  formError = '';
  successMessage = '';

  selectedQuote: Quote | null = null;
  detailPanelOpen = false;
  openMenuQuoteId: number | null = null;

  extraEditorOpen = false;
  savingExtras = false;
  quoteExtraDrafts: QuoteExtraDraft[] = [];
  deletedQuoteExtraIds: number[] = [];

  uploadingAttachment = false;
  attachmentDescription = '';

  searchTerm = '';
  statusFilter: QuoteStatusFilter = 'all';
  clientFilter = 'all';

  documentType: DocumentType = 'quote';

  form: QuoteFormModel = this.getEmptyForm();

  constructor(
    private quotesService: QuotesService,
    private router: Router,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  /* =========================
     LOAD
  ========================= */

  loadData(): void {
    this.loading = true;
    this.error = '';
    this.cdr.detectChanges();

    forkJoin({
      quotes: this.quotesService.getQuotes(),
      clients: this.quotesService.getClients(),
      files: this.quotesService.getFiles(),
      materials: this.quotesService.getMaterials(),
      printers: this.quotesService.getPrinters(),
    }).subscribe({
      next: (response) => {
        this.ngZone.run(() => {
          this.quotes = this.sortQuotes(response.quotes || []);
          this.clients = response.clients || [];
          this.files = (response.files || []).filter((file) => file.active);

          this.materials = (response.materials || []).filter((item) => {
            if (!item.active) {
              return false;
            }

            return item.item_kind === 'consumable';
          });

          this.printers = (response.printers || []).filter((printer) => printer.active);

          if (this.selectedQuote) {
            this.selectedQuote =
              this.quotes.find((quote) => quote.id === this.selectedQuote?.id) ||
              this.quotes[0] ||
              null;
          } else {
            this.selectedQuote = this.quotes[0] || null;
          }

          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: unknown) => {
        this.ngZone.run(() => {
          console.error(error);
          this.error = 'No se pudieron cargar los presupuestos.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  reload(): void {
    this.loadData();
  }

  /* =========================
     CREATE
  ========================= */

  openCreateForm(type: DocumentType = 'quote'): void {
    this.documentType = type;
    this.showForm = true;
    this.formError = '';
    this.successMessage = '';
    this.form = this.getEmptyForm();
  }

  cancelCreate(): void {
    this.showForm = false;
    this.formError = '';
    this.documentType = 'quote';
    this.form = this.getEmptyForm();
  }

  createDocument(): void {
    this.formError = '';
    this.successMessage = '';

    const validationError = this.validateForm();

    if (validationError) {
      this.formError = validationError;
      this.cdr.detectChanges();
      return;
    }

    const payload = this.buildPayload();

    this.saving = true;
    this.cdr.detectChanges();

    const request =
      this.documentType === 'quote'
        ? this.quotesService.createQuote(payload)
        : this.quotesService.createConfirmedOrder(payload);

    request.subscribe({
      next: () => {
        this.ngZone.run(() => {
          this.saving = false;
          this.showForm = false;

          this.successMessage =
            this.documentType === 'quote'
              ? 'Presupuesto creado correctamente.'
              : 'Pedido confirmado creado correctamente.';

          this.documentType = 'quote';
          this.form = this.getEmptyForm();

          this.loadData();
          this.cdr.detectChanges();
        });
      },
      error: (error: any) => {
        this.ngZone.run(() => {
          console.error(error);
          this.saving = false;
          this.formError =
            this.extractBackendError(error) ||
            'No se pudo guardar. Revisá los campos obligatorios.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  private validateForm(): string {
    if (!this.form.client) {
      return 'Seleccioná un cliente.';
    }

    if (!this.form.material) {
      return 'Seleccioná un material.';
    }

    if (!this.form.printer) {
      return 'Seleccioná una impresora.';
    }

    if (this.toNumber(this.form.quantity) <= 0) {
      return 'La cantidad debe ser mayor a cero.';
    }

    if (this.toNumber(this.form.weight_g) < 0) {
      return 'El peso no puede ser negativo.';
    }

    if (this.toNumber(this.form.print_time_h) < 0) {
      return 'El tiempo de impresión no puede ser negativo.';
    }

    if (
      this.form.pricing_method === 'manual' &&
      this.toNumber(this.form.manual_price) <= 0
    ) {
      return 'Para precio manual, ingresá un precio final mayor a cero.';
    }

    if (
      this.form.pricing_method === 'multiplier' &&
      this.toNumber(this.form.cost_multiplier) <= 0
    ) {
      return 'El multiplicador debe ser mayor a cero.';
    }

    return '';
  }

  private buildPayload(): CreateQuotePayload {
    return {
      client: Number(this.form.client),
      file: this.form.file ? Number(this.form.file) : null,
      material: this.form.material ? Number(this.form.material) : null,
      printer: this.form.printer ? Number(this.form.printer) : null,
      packaging: null,

      quantity: this.toNumber(this.form.quantity),
      weight_g: this.toNumber(this.form.weight_g),
      print_time_h: this.toNumber(this.form.print_time_h),
      labor_time_h: this.toNumber(this.form.labor_time_h),

      pricing_method: this.form.pricing_method,
      margin_percent: this.toNumber(this.form.margin_percent),
      cost_multiplier: this.toNumber(this.form.cost_multiplier),
      multiplier_preset: this.form.multiplier_preset,
      manual_price: this.toNumber(this.form.manual_price),

      packaging_cost: this.toNumber(this.form.packaging_cost),
      extra_cost: this.toNumber(this.form.extra_cost),
      deposit_required: this.toNumber(this.form.deposit_required),

      notes: this.form.notes,
      internal_notes: this.form.internal_notes,
    };
  }

  private getEmptyForm(): QuoteFormModel {
    return {
      client: null,
      file: null,
      material: null,
      printer: null,

      quantity: 1,
      weight_g: 0,
      print_time_h: 0,
      labor_time_h: 0,

      pricing_method: 'multiplier',
      margin_percent: 0,
      multiplier_preset: 'normal',
      cost_multiplier: 5,
      manual_price: 0,

      packaging_cost: 0,
      extra_cost: 0,
      deposit_required: 0,

      notes: '',
      internal_notes: '',
    };
  }

  /* =========================
     ACTIONS
  ========================= */

  selectQuote(quote: Quote): void {
    this.selectedQuote = quote;
    this.detailPanelOpen = true;
    this.openMenuQuoteId = null;
    this.cancelExtrasEditor();
  }

  closeDetailPanel(): void {
    this.detailPanelOpen = false;
    this.cancelExtrasEditor();
  }

  private sortQuotes(quotes: Quote[]): Quote[] {
    return [...quotes].sort((a: Quote, b: Quote) => {
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });
  }

  private replaceQuoteInState(quote: Quote): void {
    const index = this.quotes.findIndex((item: Quote) => item.id === quote.id);

    if (index >= 0) {
      this.quotes[index] = quote;
    } else {
      this.quotes.unshift(quote);
    }

    this.quotes = this.sortQuotes(this.quotes);

    if (this.selectedQuote?.id === quote.id) {
      this.selectedQuote = quote;
    }
  }

  private refreshSelectedQuote(quoteId: number): void {
    this.quotesService.getQuote(quoteId).subscribe({
      next: (quote: Quote) => {
        this.ngZone.run(() => {
          this.replaceQuoteInState(quote);
          this.cdr.detectChanges();
        });
      },
      error: (error: unknown) => {
        this.ngZone.run(() => {
          console.error(error);
          this.error = 'No se pudo refrescar el presupuesto.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  toggleMenu(quote: Quote, event: Event): void {
    event.stopPropagation();
    this.openMenuQuoteId = this.openMenuQuoteId === quote.id ? null : quote.id;
  }

  sendQuote(quote: Quote): void {
    this.successMessage = '';
    this.error = '';

    this.quotesService.sendQuote(quote.id).subscribe({
      next: () => {
        this.successMessage = `Presupuesto ${quote.quote_number} marcado como enviado.`;
        this.loadData();
      },
      error: (error: unknown) => {
        console.error(error);
        this.error = 'No se pudo enviar el presupuesto.';
      },
    });
  }

  approveQuote(quote: Quote): void {
    this.successMessage = '';
    this.error = '';

    this.quotesService.approveQuote(quote.id).subscribe({
      next: () => {
        this.successMessage = `Presupuesto ${quote.quote_number} aprobado.`;
        this.loadData();
      },
      error: (error: unknown) => {
        console.error(error);
        this.error = 'No se pudo aprobar el presupuesto.';
      },
    });
  }

  rejectQuote(quote: Quote): void {
    this.successMessage = '';
    this.error = '';

    this.quotesService.rejectQuote(quote.id).subscribe({
      next: () => {
        this.successMessage = `Presupuesto ${quote.quote_number} rechazado.`;
        this.loadData();
      },
      error: (error: unknown) => {
        console.error(error);
        this.error = 'No se pudo rechazar el presupuesto.';
      },
    });
  }

  convertQuote(quote: Quote): void {
    this.successMessage = '';
    this.error = '';

    this.quotesService.convertQuote(quote.id).subscribe({
      next: () => {
        this.openMenuQuoteId = null;
        this.successMessage = `Presupuesto ${quote.quote_number} convertido a pedido.`;
        this.loadData();
      },
      error: (error: unknown) => {
        console.error(error);
        this.error = 'No se pudo convertir el presupuesto a pedido.';
      },
    });
  }

  createOrder(quote: Quote): void {
    this.convertQuote(quote);
  }

  openOrders(): void {
    this.router.navigate(['/orders']);
  }

  openReports(): void {
    this.router.navigate(['/reports']);
  }

  openCommercialCreate(): void {
    this.router.navigate(['/commercial/create'], {
      queryParams: {
        type: 'quote',
      },
    });
  }

  /* =========================
     FILTERS
  ========================= */

  setStatusFilter(filter: QuoteStatusFilter): void {
    this.statusFilter = filter;
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.statusFilter = 'all';
    this.clientFilter = 'all';
  }

  get filteredQuotes(): Quote[] {
    const term = this.normalize(this.searchTerm);

    return this.quotes.filter((quote) => {
      const searchable = [
        quote.quote_number,
        this.getQuoteClientName(quote),
        this.getQuoteMainLabel(quote),
        quote.file_name,
        quote.material_name,
        quote.printer_name,
        quote.status,
        quote.final_price,
      ]
        .map((value) => this.normalize(value))
        .join(' ');

      const matchesSearch = !term || searchable.includes(term);

      const matchesStatus =
        this.statusFilter === 'all' ||
        (this.statusFilter === 'pending' && this.isPendingQuote(quote)) ||
        (this.statusFilter === 'closing_soon' && this.isClosingSoon(quote)) ||
        (this.statusFilter === 'expired' && this.isExpiredQuote(quote)) ||
        quote.status === this.statusFilter;

      const matchesClient =
        this.clientFilter === 'all' ||
        this.getQuoteClientName(quote) === this.clientFilter;

      return matchesSearch && matchesStatus && matchesClient;
    });
  }

  getClientsFromQuotes(): string[] {
    const names = this.quotes
      .map((quote) => this.getQuoteClientName(quote))
      .filter(Boolean);

    return Array.from(new Set(names)).sort();
  }

  get tabItems(): QuoteTabItem[] {
    return [
      {
        key: 'all',
        label: 'Todos',
        count: this.quotes.length,
      },
      {
        key: 'pending',
        label: 'Pendientes',
        count: this.getPendingCount(),
      },
      {
        key: 'sent',
        label: 'Enviados',
        count: this.getSentCount(),
      },
      {
        key: 'approved',
        label: 'Aprobados',
        count: this.getApprovedCount(),
      },
      {
        key: 'converted',
        label: 'Convertidos',
        count: this.getConvertedCount(),
      },
      {
        key: 'expired',
        label: 'Vencidos',
        count: this.getExpiredCount(),
      },
    ];
  }

  /* =========================
     SUMMARY
  ========================= */

  get kpis(): QuoteKpi[] {
    return [
      {
        label: 'Pendientes',
        value: String(this.getPendingCount()),
        helper: this.money(this.getPendingValue()),
        tone: 'purple',
      },
      {
        label: 'Aprobados',
        value: String(this.getApprovedCount()),
        helper: this.money(this.getTotalApprovedValue()),
        tone: 'success',
      },
      {
        label: 'Rechazados',
        value: String(this.getRejectedCount()),
        helper: this.money(this.getTotalRejectedValue()),
        tone: 'danger',
      },
      {
        label: 'Tasa de aprobación',
        value: this.percent(this.getApprovalRate()),
        helper: `${this.getApprovedCount()} de ${this.getClosedQuotesCount()} cerrados`,
        tone: 'success',
      },
      {
        label: 'Vencidos',
        value: String(this.getExpiredCount()),
        helper: this.money(this.getExpiredValue()),
        tone: 'warning',
      },
    ];
  }

  getPendingCount(): number {
    return this.quotes.filter((quote) => this.isPendingQuote(quote)).length;
  }

  getPendingValue(): number {
    return this.quotes
      .filter((quote) => this.isPendingQuote(quote))
      .reduce((acc, quote) => acc + this.toNumber(quote.final_price), 0);
  }

  getDraftCount(): number {
    return this.quotes.filter((quote) => quote.status === 'draft').length;
  }

  getSentCount(): number {
    return this.quotes.filter((quote) => quote.status === 'sent').length;
  }

  getApprovedCount(): number {
    return this.quotes.filter((quote) => quote.status === 'approved').length;
  }

  getRejectedCount(): number {
    return this.quotes.filter((quote) => quote.status === 'rejected').length;
  }

  getConvertedCount(): number {
    return this.quotes.filter((quote) => quote.status === 'converted').length;
  }

  getExpiredCount(): number {
    return this.quotes.filter((quote) => this.isExpiredQuote(quote)).length;
  }

  getClosingSoonCount(): number {
    return this.quotes.filter((quote) => this.isClosingSoon(quote)).length;
  }

  getExpiredValue(): number {
    return this.quotes
      .filter((quote) => this.isExpiredQuote(quote))
      .reduce((acc, quote) => acc + this.toNumber(quote.final_price), 0);
  }

  getPipelineValue(): number {
    return this.quotes
      .filter((quote) => ['draft', 'sent', 'approved'].includes(quote.status))
      .reduce(
        (acc, quote) => acc + this.toNumber(quote.final_price),
        0,
      );
  }

  getTotalApprovedValue(): number {
    return this.quotes
      .filter((quote) => quote.status === 'approved')
      .reduce(
        (acc, quote) => acc + this.toNumber(quote.final_price),
        0,
      );
  }

  getTotalRejectedValue(): number {
    return this.quotes
      .filter((quote) => quote.status === 'rejected')
      .reduce(
        (acc, quote) => acc + this.toNumber(quote.final_price),
        0,
      );
  }

  getConvertedValue(): number {
    return this.quotes
      .filter((quote) => quote.status === 'converted')
      .reduce(
        (acc, quote) => acc + this.toNumber(quote.final_price),
        0,
      );
  }

  getWeightedForecast(): number {
    return this.quotes
      .filter((quote) => ['draft', 'sent', 'approved'].includes(quote.status))
      .reduce((acc, quote) => {
        const probability = this.getQuoteProbability(quote) / 100;

        return acc + this.toNumber(quote.final_price) * probability;
      }, 0);
  }

  getClosedQuotesCount(): number {
    return this.getApprovedCount() + this.getRejectedCount();
  }

  getApprovalRate(): number {
    const closed = this.getClosedQuotesCount();

    if (!closed) {
      return 0;
    }

    return Math.round((this.getApprovedCount() / closed) * 100);
  }

  getConversionRate(): number {
    const total = this.quotes.length;

    if (!total) {
      return 0;
    }

    return Math.round((this.getConvertedCount() / total) * 100);
  }

  /* =========================
     QUOTE HELPERS
  ========================= */

  isPendingQuote(quote: Quote): boolean {
    return ['draft', 'sent'].includes(quote.status);
  }

  isExpiredQuote(quote: Quote): boolean {
    return Boolean(quote.is_expired);
  }

  isClosingSoon(quote: Quote): boolean {
    if (!quote.valid_until || this.isExpiredQuote(quote)) {
      return false;
    }

    const days = this.getDaysUntil(quote.valid_until);

    return days >= 0 && days <= 7 && this.isPendingQuote(quote);
  }

  getQuoteProbability(quote: Quote): number {
    if (this.isExpiredQuote(quote)) {
      return 5;
    }

    const values: Record<string, number> = {
      draft: 25,
      sent: 50,
      approved: 85,
      converted: 100,
      rejected: 0,
    };

    return values[quote.status] ?? 30;
  }

  getQuoteHealth(quote: Quote): QuoteHealth {
    if (this.isExpiredQuote(quote) || quote.status === 'rejected') {
      return 'danger';
    }

    if (this.isClosingSoon(quote)) {
      return 'warning';
    }

    if (quote.status === 'approved' || quote.status === 'converted') {
      return 'success';
    }

    if (quote.status === 'sent') {
      return 'purple';
    }

    return 'neutral';
  }

  getQuoteClientName(quote: Quote): string {
    const name = quote.client_name || '';

    if (name && !name.includes('bound method')) {
      return name;
    }

    return `Cliente #${quote.client}`;
  }

  getQuoteMainLabel(quote: Quote): string {
    if (quote.file_name) {
      return quote.file_name;
    }

    if (quote.material_name) {
      return quote.material_name;
    }

    return 'Trabajo sin descripción';
  }

  getQuoteSubtitle(quote: Quote): string {
    const material = quote.material_name || 'Sin material';
    const printer = quote.printer_name || 'Sin impresora';

    return `${material} · ${printer}`;
  }

  getQuoteExpirationLabel(quote: Quote): string {
    if (!quote.valid_until) {
      return 'Sin vencimiento';
    }

    if (this.isExpiredQuote(quote)) {
      return 'Vencido';
    }

    const days = this.getDaysUntil(quote.valid_until);

    if (days === 0) {
      return 'Vence hoy';
    }

    if (days === 1) {
      return 'Vence mañana';
    }

    return `Vence en ${days} días`;
  }

  getQuoteActionHint(quote: Quote): string {
    if (this.isExpiredQuote(quote)) {
      return 'Revisar precio o reenviar';
    }

    if (quote.status === 'draft') {
      return 'Falta enviar al cliente';
    }

    if (quote.status === 'sent') {
      return 'Hacer seguimiento comercial';
    }

    if (quote.status === 'approved') {
      return 'Listo para convertir a pedido';
    }

    if (quote.status === 'converted') {
      return 'Ya convertido';
    }

    if (quote.status === 'rejected') {
      return 'Revisar motivo de rechazo';
    }

    return 'Sin acción sugerida';
  }

  getClientInitials(name: string): string {
    const initials = name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((word: string) => word[0])
      .join('')
      .toUpperCase();

    return initials || 'CL';
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      draft: 'Borrador',
      sent: 'Enviado',
      approved: 'Aprobado',
      rejected: 'Rechazado',
      converted: 'Convertido',
      expired: 'Vencido',
    };

    return labels[status] || status;
  }

  getStatusClass(status: string): string {
    return `status-${status || 'draft'}`;
  }

  getHealthClass(health: QuoteHealth | string): string {
    return `health-${health || 'neutral'}`;
  }

  /* =========================
     FORM OPTIONS
  ========================= */

  onClientChange(): void {
    const client = this.selectedClientOption;

    if (!client) {
      return;
    }

    if (client.default_sale_type === 'deposit') {
      this.form.deposit_required = 0;
    }

    if (client.price_list_type === 'reseller') {
      this.form.pricing_method = 'multiplier';
      this.form.multiplier_preset = 'wholesale';
      this.form.cost_multiplier = 3;
    }
  }

  onMultiplierPresetChange(): void {
    const values: Record<string, number> = {
      normal: 5,
      wholesale: 3,
      keychain: 2,
      custom: this.form.cost_multiplier || 1,
    };

    this.form.cost_multiplier = values[this.form.multiplier_preset] || 1;
  }

  get selectedClientOption(): ClientOption | null {
    return this.clients.find((client) => client.id === Number(this.form.client)) || null;
  }

  get selectedFileOption(): FileOption | null {
    return this.files.find((file) => file.id === Number(this.form.file)) || null;
  }

  get selectedMaterialOption(): MaterialOption | null {
    return this.materials.find((material) => material.id === Number(this.form.material)) || null;
  }

  get selectedPrinterOption(): PrinterOption | null {
    return this.printers.find((printer) => printer.id === Number(this.form.printer)) || null;
  }

  /* =========================
     ESTIMATES
  ========================= */

  getEstimatedMaterialCost(): number {
    const material = this.selectedMaterialOption;

    if (!material) {
      return 0;
    }

    return (
      this.toNumber(this.form.weight_g) *
      this.toNumber(material.cost_per_unit) *
      this.toNumber(this.form.quantity)
    );
  }

  getEstimatedMachineCost(): number {
    const printer = this.selectedPrinterOption;

    if (!printer) {
      return 0;
    }

    return (
      this.toNumber(this.form.print_time_h) *
      this.toNumber(printer.machine_cost_per_hour) *
      this.toNumber(this.form.quantity)
    );
  }

  getEstimatedMaintenanceCost(): number {
    const printer = this.selectedPrinterOption;

    if (!printer) {
      return 0;
    }

    return (
      this.toNumber(this.form.print_time_h) *
      this.toNumber(printer.maintenance_cost_per_hour) *
      this.toNumber(this.form.quantity)
    );
  }

  getEstimatedLaborCost(): number {
    const printer = this.selectedPrinterOption;

    if (!printer) {
      return 0;
    }

    const hourlyCost = this.toNumber((printer as any).labor_cost_per_hour);

    if (!hourlyCost) {
      return 0;
    }

    return (
      this.toNumber(this.form.labor_time_h) *
      hourlyCost *
      this.toNumber(this.form.quantity)
    );
  }

  getEstimatedTotalCost(): number {
    return (
      this.getEstimatedMaterialCost() +
      this.getEstimatedMachineCost() +
      this.getEstimatedMaintenanceCost() +
      this.getEstimatedLaborCost() +
      this.toNumber(this.form.packaging_cost) +
      this.toNumber(this.form.extra_cost)
    );
  }

  getEstimatedFinalPrice(): number {
    const totalCost = this.getEstimatedTotalCost();

    if (this.form.pricing_method === 'margin') {
      return totalCost * (1 + this.toNumber(this.form.margin_percent) / 100);
    }

    if (this.form.pricing_method === 'multiplier') {
      return totalCost * this.toNumber(this.form.cost_multiplier);
    }

    return this.toNumber(this.form.manual_price);
  }

  getEstimatedProfit(): number {
    return this.getEstimatedFinalPrice() - this.getEstimatedTotalCost();
  }

  getRealMarginPercent(): number {
    const finalPrice = this.getEstimatedFinalPrice();

    if (finalPrice <= 0) {
      return 0;
    }

    return (this.getEstimatedProfit() / finalPrice) * 100;
  }

  getSuggestedDeposit(): number {
    const finalPrice = this.getEstimatedFinalPrice();

    if (!finalPrice) {
      return 0;
    }

    return Math.round(finalPrice * 0.3);
  }

  useSuggestedDeposit(): void {
    this.form.deposit_required = this.getSuggestedDeposit();
  }


  /* =========================
     EXTRAS / ATTACHMENTS
  ========================= */

  getQuoteExtras(quote: Quote | null = this.selectedQuote): QuoteExtra[] {
    return quote?.extras || [];
  }

  getQuoteAttachments(quote: Quote | null = this.selectedQuote): QuoteAttachment[] {
    return quote?.attachments || [];
  }

  getQuoteImages(quote: Quote | null = this.selectedQuote): string[] {
    if (!quote) {
      return [];
    }

    const urls: string[] = [];

    const pushIfImage = (value: unknown): void => {
      if (!value) {
        return;
      }

      const text = String(value).trim();

      if (this.looksLikeImageUrl(text)) {
        urls.push(text);
      }
    };

    this.getQuoteAttachments(quote).forEach((attachment: QuoteAttachment) => {
      pushIfImage(attachment.file_url);
      pushIfImage(attachment.file);
    });

    return Array.from(new Set(urls));
  }

  private looksLikeImageUrl(value: string): boolean {
    const lower = value.toLowerCase();

    return lower.startsWith('http://') ||
      lower.startsWith('https://') ||
      lower.startsWith('/media/') ||
      lower.startsWith('/uploads/') ||
      lower.startsWith('data:image/') ||
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.webp') ||
      lower.endsWith('.gif');
  }

  startExtrasEditor(quote: Quote): void {
    this.selectedQuote = quote;
    this.extraEditorOpen = true;
    this.deletedQuoteExtraIds = [];
    this.quoteExtraDrafts = this.getQuoteExtras(quote).map((extra: QuoteExtra) => ({
      id: extra.id,
      type: extra.type,
      name: extra.name,
      calculation_type: extra.calculation_type,
      percentage: this.toNumber(extra.percentage),
      amount: Math.abs(this.toNumber(extra.amount)),
      active: extra.active !== false,
      notes: extra.notes || '',
    }));
  }

  cancelExtrasEditor(): void {
    this.extraEditorOpen = false;
    this.savingExtras = false;
    this.quoteExtraDrafts = [];
    this.deletedQuoteExtraIds = [];
  }

  addQuoteExtraPreset(type: string): void {
    if (!this.selectedQuote) {
      return;
    }

    if (!this.extraEditorOpen) {
      this.startExtrasEditor(this.selectedQuote);
    }

    const presets: Record<string, QuoteExtraDraft> = {
      shipping: {
        id: null,
        type: 'shipping',
        name: 'Envío',
        calculation_type: 'fixed',
        percentage: 0,
        amount: 0,
        active: true,
        notes: '',
      },
      iva21: {
        id: null,
        type: 'tax',
        name: 'IVA 21%',
        calculation_type: 'percentage',
        percentage: 21,
        amount: 0,
        active: true,
        notes: '',
      },
      iva105: {
        id: null,
        type: 'tax',
        name: 'IVA 10.5%',
        calculation_type: 'percentage',
        percentage: 10.5,
        amount: 0,
        active: true,
        notes: '',
      },
      iva27: {
        id: null,
        type: 'tax',
        name: 'IVA 27%',
        calculation_type: 'percentage',
        percentage: 27,
        amount: 0,
        active: true,
        notes: '',
      },
      fee: {
        id: null,
        type: 'fee',
        name: 'Recargo',
        calculation_type: 'fixed',
        percentage: 0,
        amount: 0,
        active: true,
        notes: '',
      },
      discount: {
        id: null,
        type: 'discount',
        name: 'Descuento',
        calculation_type: 'fixed',
        percentage: 0,
        amount: 0,
        active: true,
        notes: '',
      },
      other: {
        id: null,
        type: 'other',
        name: 'Otro',
        calculation_type: 'fixed',
        percentage: 0,
        amount: 0,
        active: true,
        notes: '',
      },
    };

    this.quoteExtraDrafts.push({ ...(presets[type] || presets['other']) });
  }

  removeQuoteExtraDraft(index: number): void {
    const draft = this.quoteExtraDrafts[index];

    if (draft?.id) {
      this.deletedQuoteExtraIds.push(draft.id);
    }

    this.quoteExtraDrafts.splice(index, 1);
  }

  async saveQuoteExtras(): Promise<void> {
    if (!this.selectedQuote || this.savingExtras) {
      return;
    }

    const quoteId = this.selectedQuote.id;
    this.savingExtras = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    try {
      for (const id of this.deletedQuoteExtraIds) {
        await firstValueFrom(this.quotesService.deleteExtra(id));
      }

      for (const draft of this.quoteExtraDrafts) {
        const payload = this.buildQuoteExtraPayload(quoteId, draft);

        if (draft.id) {
          await firstValueFrom(this.quotesService.updateExtra(draft.id, payload));
        } else {
          await firstValueFrom(this.quotesService.createExtra(payload));
        }
      }

      const updatedQuote = await firstValueFrom(this.quotesService.getQuote(quoteId));

      this.ngZone.run(() => {
        this.replaceQuoteInState(updatedQuote);
        this.successMessage = 'Extras del presupuesto guardados.';
        this.cancelExtrasEditor();
        this.cdr.detectChanges();
      });
    } catch (error: any) {
      this.ngZone.run(() => {
        console.error(error);
        this.error = this.extractBackendError(error) || 'No se pudieron guardar los extras del presupuesto.';
        this.savingExtras = false;
        this.cdr.detectChanges();
      });
    }
  }

  private buildQuoteExtraPayload(quoteId: number, draft: QuoteExtraDraft): CreateQuoteExtraPayload {
    return {
      quote: quoteId,
      type: draft.type,
      name: draft.name || 'Extra',
      calculation_type: draft.calculation_type || 'fixed',
      percentage: this.toNumber(draft.percentage),
      amount: this.toNumber(draft.amount),
      active: draft.active !== false,
      notes: draft.notes || '',
      idempotency_key: draft.id ? null : `quote-${quoteId}-extra-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    };
  }

  onQuoteFilesSelected(event: Event, quote: Quote): void {
    const input = event.target as HTMLInputElement;

    if (!input.files || input.files.length === 0) {
      return;
    }

    this.uploadQuoteFiles(quote, Array.from(input.files));
    input.value = '';
  }

  async uploadQuoteFiles(quote: Quote, files: File[]): Promise<void> {
    if (!quote || files.length === 0 || this.uploadingAttachment) {
      return;
    }

    this.uploadingAttachment = true;
    this.error = '';
    this.successMessage = '';
    this.cdr.detectChanges();

    try {
      for (const file of files) {
        await firstValueFrom(this.quotesService.createAttachment({
          quote: quote.id,
          file,
          description: this.attachmentDescription || file.name,
        }));
      }

      const updatedQuote = await firstValueFrom(this.quotesService.getQuote(quote.id));

      this.ngZone.run(() => {
        this.replaceQuoteInState(updatedQuote);
        this.attachmentDescription = '';
        this.uploadingAttachment = false;
        this.successMessage = 'Referencia visual / archivo cargado.';
        this.cdr.detectChanges();
      });
    } catch (error: any) {
      this.ngZone.run(() => {
        console.error(error);
        this.error = this.extractBackendError(error) || 'No se pudo cargar el archivo.';
        this.uploadingAttachment = false;
        this.cdr.detectChanges();
      });
    }
  }

  deleteQuoteAttachment(attachment: QuoteAttachment): void {
    if (!this.selectedQuote || !attachment?.id) {
      return;
    }

    const quoteId = this.selectedQuote.id;

    this.quotesService.deleteAttachment(attachment.id).subscribe({
      next: () => {
        this.ngZone.run(() => {
          this.successMessage = 'Archivo eliminado.';
          this.refreshSelectedQuote(quoteId);
        });
      },
      error: (error: unknown) => {
        this.ngZone.run(() => {
          console.error(error);
          this.error = 'No se pudo eliminar el archivo.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  getQuoteSubtotal(quote: Quote | null): number {
    if (!quote) {
      return 0;
    }

    const explicit = this.toNumber(quote.subtotal_amount);

    if (explicit > 0) {
      return explicit;
    }

    return Math.max(0, this.toNumber(quote.final_price) - this.toNumber(quote.extras_total));
  }

  getQuoteExtraTypeTotal(quote: Quote | null, type: string): number {
    if (!quote) {
      return 0;
    }

    if (type === 'shipping') {
      return this.toNumber(quote.shipping_total);
    }

    if (type === 'tax') {
      return this.toNumber(quote.tax_total);
    }

    if (type === 'fee') {
      return this.toNumber(quote.fee_total);
    }

    if (type === 'discount') {
      return this.toNumber(quote.discount_total);
    }

    return this.getQuoteExtras(quote)
      .filter((extra: QuoteExtra) => extra.type === type)
      .reduce((sum: number, extra: QuoteExtra) => sum + this.toNumber(extra.computed_amount), 0);
  }

  getQuoteMainItemLabel(quote: Quote): string {
    if (quote.file_name) {
      return quote.file_name;
    }

    if (quote.material_name) {
      return `Trabajo en ${quote.material_name}`;
    }

    return 'Trabajo personalizado';
  }

  getQuoteAttachmentLabel(attachment: QuoteAttachment): string {
    const value = attachment.description || attachment.file_url || attachment.file || 'Archivo adjunto';
    const parts = String(value).split('/');

    return parts[parts.length - 1] || 'Archivo adjunto';
  }

  getExtraTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      shipping: 'Envío',
      tax: 'Impuesto',
      fee: 'Recargo',
      discount: 'Descuento',
      other: 'Otro',
    };

    return labels[type] || type || 'Extra';
  }

  getCalculationTypeLabel(type: string): string {
    return type === 'percentage' ? 'Porcentaje' : 'Monto fijo';
  }


  /* =========================
     ANALYSIS BLOCKS
  ========================= */

  getRejectionReasons(): RejectionReasonItem[] {
    const rejectedQuotes = this.quotes.filter((quote) => quote.status === 'rejected');
    const total = rejectedQuotes.length;

    if (!total) {
      return [];
    }

    const buckets: RejectionReasonItem[] = [
      { key: 'price', label: 'Precio alto', count: 0, percentage: 0, color: '#7c3aed' },
      { key: 'delivery', label: 'Plazo de entrega', count: 0, percentage: 0, color: '#06b6d4' },
      { key: 'no_need', label: 'Ya no lo necesitan', count: 0, percentage: 0, color: '#22c55e' },
      { key: 'competition', label: 'Competencia', count: 0, percentage: 0, color: '#f59e0b' },
      { key: 'other', label: 'Otro', count: 0, percentage: 0, color: '#94a3b8' },
    ];

    rejectedQuotes.forEach((quote) => {
      const haystack = this.normalize([
        quote.notes,
        quote.internal_notes,
        quote.file_name,
        quote.material_name,
      ].filter(Boolean).join(' '));

      if (/(precio|caro|costoso|alto|presupuesto)/.test(haystack)) {
        buckets[0].count += 1;
      } else if (/(plazo|entrega|demora|tiempo|tarde|urgente)/.test(haystack)) {
        buckets[1].count += 1;
      } else if (/(no necesita|ya no|desist|cancel|posterg|despues|luego)/.test(haystack)) {
        buckets[2].count += 1;
      } else if (/(compet|proveedor|otro lado|consiguio|mejor precio|comparo)/.test(haystack)) {
        buckets[3].count += 1;
      } else {
        buckets[4].count += 1;
      }
    });

    return buckets
      .filter((bucket) => bucket.count > 0)
      .map((bucket) => ({
        ...bucket,
        percentage: Math.round((bucket.count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }

  getRejectionDonutBackground(): string {
    const reasons = this.getRejectionReasons();

    if (!reasons.length) {
      return 'conic-gradient(#e2e8f0 0 100%)';
    }

    let cursor = 0;
    const stops: string[] = [];

    reasons.forEach((reason) => {
      const start = cursor;
      const end = cursor + reason.percentage;
      stops.push(`${reason.color} ${start}% ${end}%`);
      cursor = end;
    });

    if (cursor < 100) {
      stops.push(`#e2e8f0 ${cursor}% 100%`);
    }

    return `conic-gradient(${stops.join(', ')})`;
  }

  getPipelineChartPoints(): PipelineChartPoint[] {
    const source = this.quotes
      .filter((quote) => this.isPendingQuote(quote) || quote.status === 'approved')
      .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));

    if (!source.length) {
      return [];
    }

    const cumulative = source.map((quote, index) => {
      const previous = index > 0 ? source.slice(0, index).reduce((sum, item) => sum + this.toNumber(item.final_price), 0) : 0;
      return {
        label: this.formatShortDate(quote.created_at),
        value: previous + this.toNumber(quote.final_price),
      };
    });

    const sampled = this.sampleSeries(cumulative, 7);
    const width = 320;
    const height = 150;
    const paddingX = 12;
    const paddingY = 12;
    const maxValue = Math.max(...sampled.map((item) => item.value), 1);
    const usableWidth = width - (paddingX * 2);
    const usableHeight = height - (paddingY * 2);

    return sampled.map((item, index) => {
      const x = sampled.length === 1
        ? width / 2
        : paddingX + ((usableWidth / (sampled.length - 1)) * index);
      const y = height - paddingY - ((item.value / maxValue) * usableHeight);

      return {
        label: item.label,
        value: item.value,
        x,
        y,
      };
    });
  }

  getPipelineLinePath(): string {
    const points = this.getPipelineChartPoints();

    if (!points.length) {
      return '';
    }

    if (points.length === 1) {
      const point = points[0];
      return `M ${point.x} ${point.y} L ${point.x + 0.1} ${point.y}`;
    }

    return points
      .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
      .join(' ');
  }

  getPipelineAreaPath(): string {
    const points = this.getPipelineChartPoints();

    if (!points.length) {
      return '';
    }

    const baseline = 150 - 12;
    const line = this.getPipelineLinePath();
    const first = points[0];
    const last = points[points.length - 1];

    return `${line} L ${last.x} ${baseline} L ${first.x} ${baseline} Z`;
  }

  getPipelineAverageTicket(): number {
    const source = this.quotes.filter((quote) => this.isPendingQuote(quote));

    if (!source.length) {
      return 0;
    }

    return this.getPendingValue() / source.length;
  }

  getFunnelSteps(): FunnelStep[] {
    const total = this.quotes.length;
    const pending = this.getPendingCount();
    const approved = this.getApprovedCount();
    const converted = this.getConvertedCount();
    const base = Math.max(total, 1);

    return [
      {
        key: 'total',
        label: 'Total presupuestos',
        value: total,
        width: 100,
        percent: total ? 100 : 0,
        color: 'linear-gradient(135deg, #6d28d9, #4f46e5)',
      },
      {
        key: 'pending',
        label: 'Pendientes',
        value: pending,
        width: Math.max(44, (pending / base) * 100),
        percent: total ? Math.round((pending / total) * 100) : 0,
        color: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
      },
      {
        key: 'approved',
        label: 'Aprobados',
        value: approved,
        width: Math.max(36, (approved / base) * 100),
        percent: total ? Math.round((approved / total) * 100) : 0,
        color: 'linear-gradient(135deg, #60a5fa, #3b82f6)',
      },
      {
        key: 'converted',
        label: 'Convertidos en pedido',
        value: converted,
        width: Math.max(28, (converted / base) * 100),
        percent: total ? Math.round((converted / total) * 100) : 0,
        color: 'linear-gradient(135deg, #34d399, #10b981)',
      },
    ];
  }

  private sampleSeries<T>(items: T[], maxItems: number): T[] {
    if (items.length <= maxItems) {
      return items;
    }

    const sampled: T[] = [];

    for (let i = 0; i < maxItems; i += 1) {
      const index = Math.round(((items.length - 1) * i) / (maxItems - 1));
      sampled.push(items[index]);
    }

    return sampled;
  }

  private formatShortDate(value: string | Date | null | undefined): string {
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
    }).format(date);
  }

  /* =========================
     EXPORT
  ========================= */

  exportQuotes(): void {
    const headers = [
      'Presupuesto',
      'Cliente',
      'Trabajo',
      'Estado',
      'Fecha',
      'Vencimiento',
      'Total',
      'Probabilidad',
      'Acción sugerida',
    ];

    const rows = this.filteredQuotes.map((quote) => [
      quote.quote_number,
      this.getQuoteClientName(quote),
      this.getQuoteMainLabel(quote),
      this.getStatusLabel(quote.status),
      this.formatDate(quote.created_at),
      this.formatDate(quote.valid_until),
      this.toNumber(quote.final_price),
      `${this.getQuoteProbability(quote)}%`,
      this.getQuoteActionHint(quote),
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
    link.download = `presupuestos_${this.formatDateKey(new Date())}.csv`;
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

  formatDate(value: string | Date | null | undefined): string {
    if (!value) {
      return '-';
    }

    const date =
      value instanceof Date
        ? value
        : new Date(value);

    if (Number.isNaN(date.getTime())) {
      return '-';
    }

    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }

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

  percent(value: string | number | null | undefined): string {
    return `${new Intl.NumberFormat('es-AR', {
      maximumFractionDigits: 1,
    }).format(this.toNumber(value))}%`;
  }

  getProgressWidth(value: string | number | null | undefined): string {
    const percent = Math.min(Math.max(this.toNumber(value), 0), 100);

    return `${percent}%`;
  }

  private getDaysUntil(value: string | null | undefined): number {
    if (!value) {
      return 9999;
    }

    const today = new Date();
    const date = new Date(`${value}T00:00:00`);

    today.setHours(0, 0, 0, 0);
    date.setHours(0, 0, 0, 0);

    const difference = date.getTime() - today.getTime();

    return Math.ceil(difference / (1000 * 60 * 60 * 24));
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

  private extractBackendError(error: any): string {
    if (!error?.error) {
      return '';
    }

    if (typeof error.error === 'string') {
      return error.error;
    }

    const messages: string[] = [];

    Object.keys(error.error).forEach((key) => {
      const value = error.error[key];

      if (Array.isArray(value)) {
        messages.push(`${key}: ${value.join(', ')}`);
      } else if (typeof value === 'string') {
        messages.push(`${key}: ${value}`);
      }
    });

    return messages.join(' | ');
  }

  /* =========================
     TRACK BY
  ========================= */

  trackQuote(index: number, quote: Quote): number {
    return quote.id;
  }

  trackClient(index: number, client: string): string {
    return client;
  }

  trackTab(index: number, tab: QuoteTabItem): string {
    return tab.key;
  }

  trackKpi(index: number, kpi: QuoteKpi): string {
    return `${kpi.label}-${index}`;
  }

  trackClientOption(index: number, client: ClientOption): number {
    return client.id;
  }

  trackFileOption(index: number, file: FileOption): number {
    return file.id;
  }

  trackMaterialOption(index: number, material: MaterialOption): number {
    return material.id;
  }

  trackPrinterOption(index: number, printer: PrinterOption): number {
    return printer.id;
  }

  trackExtra(index: number, extra: QuoteExtra): number {
    return extra.id;
  }

  trackExtraDraft(index: number, extra: QuoteExtraDraft): string {
    return `${extra.id || 'new'}-${index}`;
  }

  trackAttachment(index: number, attachment: QuoteAttachment): number {
    return attachment.id;
  }

  trackImage(index: number, image: string): string {
    return image;
  }
}