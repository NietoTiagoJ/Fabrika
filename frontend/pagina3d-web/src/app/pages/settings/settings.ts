import { Component, OnInit, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  AutomationSetting,
  CompanySettings,
  CurrencySetting,
  DocumentSettings,
  IntegrationSetting,
  NotificationPreference,
  SettingsDrawer,
  SettingsOverview,
  SettingsService,
  SettingsUser,
  TaxSetting,
  WarehouseSetting
} from '../../core/services/settings';

type SettingsTab =
  | 'general'
  | 'commercial'
  | 'money'
  | 'operation'
  | 'integrations'
  | 'notifications'
  | 'users';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './settings.html',
  styleUrl: './settings.scss'
})
export class Settings implements OnInit {
  loading = true;
  saving = false;
  errorMessage = '';
  successMessage = '';

  activeTab: SettingsTab = 'general';
  activeDrawer: SettingsDrawer = 'none';
  drawerMode: 'create' | 'edit' = 'edit';

  companySettings: CompanySettings | null = null;
  documentSettings: DocumentSettings | null = null;
  currencies: CurrencySetting[] = [];
  taxes: TaxSetting[] = [];
  warehouses: WarehouseSetting[] = [];
  integrations: IntegrationSetting[] = [];
  notificationPreferences: NotificationPreference[] = [];
  automations: AutomationSetting[] = [];
  users: SettingsUser[] = [];

  companyForm: Partial<CompanySettings> = {};
  documentForm: Partial<DocumentSettings> = {};
  currencyForm: Partial<CurrencySetting> = this.emptyCurrency();
  taxForm: Partial<TaxSetting> = this.emptyTax();
  warehouseForm: Partial<WarehouseSetting> = this.emptyWarehouse();
  integrationForm: Partial<IntegrationSetting> = {};
  notificationForm: Partial<NotificationPreference> = {};
  automationForm: Partial<AutomationSetting> = {};

  selectedCurrency: CurrencySetting | null = null;
  selectedTax: TaxSetting | null = null;
  selectedWarehouse: WarehouseSetting | null = null;
  selectedIntegration: IntegrationSetting | null = null;
  selectedNotification: NotificationPreference | null = null;
  selectedAutomation: AutomationSetting | null = null;

  constructor(
    private settingsService: SettingsService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadSettings();
  }

  loadSettings(): void {
    this.loading = true;
    this.errorMessage = '';
    this.cdr.detectChanges();

    this.settingsService.getOverview().subscribe({
      next: (response: SettingsOverview) => {
        this.ngZone.run(() => {
          this.companySettings = response.company_settings;
          this.documentSettings = response.document_settings;
          this.currencies = response.currencies || [];
          this.taxes = response.taxes || [];
          this.warehouses = response.warehouses || [];
          this.integrations = response.integrations || [];
          this.notificationPreferences = response.notification_preferences || [];
          this.automations = response.automations || [];
          this.users = response.users || [];
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: unknown) => {
        this.ngZone.run(() => {
          console.error(error);
          this.errorMessage = 'No se pudo cargar configuración. Verificá que el backend tenga la app configuration y /api/settings/ activo.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      }
    });
  }

  setupDefaults(): void {
    this.saving = true;
    this.clearMessages();

    this.settingsService.setupDefaults().subscribe({
      next: () => {
        this.ngZone.run(() => {
          this.successMessage = 'Configuración inicial verificada.';
          this.saving = false;
          this.loadSettings();
        });
      },
      error: (error: unknown) => {
        this.ngZone.run(() => {
          console.error(error);
          this.errorMessage = 'No se pudo inicializar la configuración.';
          this.saving = false;
          this.cdr.detectChanges();
        });
      }
    });
  }

  setTab(tab: SettingsTab): void {
    this.activeTab = tab;
  }

  openCompanyDrawer(): void {
    if (!this.companySettings) return;
    this.drawerMode = 'edit';
    this.companyForm = { ...this.companySettings };
    this.activeDrawer = 'company';
  }

  openDocumentsDrawer(): void {
    if (!this.documentSettings) return;
    this.drawerMode = 'edit';
    this.documentForm = { ...this.documentSettings };
    this.activeDrawer = 'documents';
  }

  openCurrencyDrawer(currency?: CurrencySetting): void {
    this.drawerMode = currency ? 'edit' : 'create';
    this.selectedCurrency = currency || null;
    this.currencyForm = currency ? { ...currency } : this.emptyCurrency();
    this.activeDrawer = 'currency';
  }

  openTaxDrawer(tax?: TaxSetting): void {
    this.drawerMode = tax ? 'edit' : 'create';
    this.selectedTax = tax || null;
    this.taxForm = tax ? { ...tax } : this.emptyTax();
    this.activeDrawer = 'tax';
  }

  openWarehouseDrawer(warehouse?: WarehouseSetting): void {
    this.drawerMode = warehouse ? 'edit' : 'create';
    this.selectedWarehouse = warehouse || null;
    this.warehouseForm = warehouse ? { ...warehouse } : this.emptyWarehouse();
    this.activeDrawer = 'warehouse';
  }

  openIntegrationDrawer(integration: IntegrationSetting): void {
    this.drawerMode = 'edit';
    this.selectedIntegration = integration;
    this.integrationForm = { ...integration };
    this.activeDrawer = 'integration';
  }

  openNotificationDrawer(notification: NotificationPreference): void {
    this.drawerMode = 'edit';
    this.selectedNotification = notification;
    this.notificationForm = { ...notification };
    this.activeDrawer = 'notification';
  }

  openAutomationDrawer(automation: AutomationSetting): void {
    this.drawerMode = 'edit';
    this.selectedAutomation = automation;
    this.automationForm = { ...automation };
    this.activeDrawer = 'automation';
  }

  closeDrawer(): void {
    this.activeDrawer = 'none';
    this.drawerMode = 'edit';
    this.selectedCurrency = null;
    this.selectedTax = null;
    this.selectedWarehouse = null;
    this.selectedIntegration = null;
    this.selectedNotification = null;
    this.selectedAutomation = null;
    this.clearMessages();
  }

  saveCompany(): void {
    this.saving = true;
    this.clearMessages();

    this.settingsService.updateCompanySettings(this.companyForm).subscribe({
      next: (response: CompanySettings) => {
        this.ngZone.run(() => {
          this.companySettings = response;
          this.successMessage = 'Información de empresa actualizada.';
          this.saving = false;
          this.closeDrawer();
          this.loadSettings();
        });
      },
      error: (error: unknown) => this.handleSaveError(error)
    });
  }

  saveDocuments(): void {
    this.saving = true;
    this.clearMessages();

    this.settingsService.updateDocumentSettings(this.documentForm).subscribe({
      next: (response: DocumentSettings) => {
        this.ngZone.run(() => {
          this.documentSettings = response;
          this.successMessage = 'Configuración de documentos actualizada.';
          this.saving = false;
          this.closeDrawer();
          this.loadSettings();
        });
      },
      error: (error: unknown) => this.handleSaveError(error)
    });
  }

  saveCurrency(): void {
    this.saving = true;
    this.clearMessages();

    const request = this.drawerMode === 'edit' && this.selectedCurrency
      ? this.settingsService.updateCurrency(this.selectedCurrency.id, this.currencyForm)
      : this.settingsService.createCurrency(this.currencyForm);

    request.subscribe({
      next: () => this.afterSave('Moneda guardada.'),
      error: (error: unknown) => this.handleSaveError(error)
    });
  }

  saveTax(): void {
    this.saving = true;
    this.clearMessages();

    const request = this.drawerMode === 'edit' && this.selectedTax
      ? this.settingsService.updateTax(this.selectedTax.id, this.taxForm)
      : this.settingsService.createTax(this.taxForm);

    request.subscribe({
      next: () => this.afterSave('Impuesto guardado.'),
      error: (error: unknown) => this.handleSaveError(error)
    });
  }

  saveWarehouse(): void {
    this.saving = true;
    this.clearMessages();

    const request = this.drawerMode === 'edit' && this.selectedWarehouse
      ? this.settingsService.updateWarehouse(this.selectedWarehouse.id, this.warehouseForm)
      : this.settingsService.createWarehouse(this.warehouseForm);

    request.subscribe({
      next: () => this.afterSave('Almacén guardado.'),
      error: (error: unknown) => this.handleSaveError(error)
    });
  }

  saveIntegration(): void {
    if (!this.selectedIntegration) return;
    this.saving = true;
    this.clearMessages();

    this.settingsService.updateIntegration(this.selectedIntegration.id, this.integrationForm).subscribe({
      next: () => this.afterSave('Integración actualizada.'),
      error: (error: unknown) => this.handleSaveError(error)
    });
  }

  saveNotification(): void {
    if (!this.selectedNotification) return;
    this.saving = true;
    this.clearMessages();

    this.settingsService.updateNotification(this.selectedNotification.id, this.notificationForm).subscribe({
      next: () => this.afterSave('Preferencia de notificación actualizada.'),
      error: (error: unknown) => this.handleSaveError(error)
    });
  }

  saveAutomation(): void {
    if (!this.selectedAutomation) return;
    this.saving = true;
    this.clearMessages();

    this.settingsService.updateAutomation(this.selectedAutomation.id, this.automationForm).subscribe({
      next: () => this.afterSave('Automatización actualizada.'),
      error: (error: unknown) => this.handleSaveError(error)
    });
  }

  setPrimaryCurrency(currency: CurrencySetting): void {
    this.settingsService.setPrimaryCurrency(currency.id).subscribe({
      next: () => this.loadSettings(),
      error: (error: unknown) => console.error(error)
    });
  }

  setDefaultTax(tax: TaxSetting): void {
    this.settingsService.setDefaultTax(tax.id).subscribe({
      next: () => this.loadSettings(),
      error: (error: unknown) => console.error(error)
    });
  }

  setDefaultWarehouse(warehouse: WarehouseSetting): void {
    this.settingsService.setDefaultWarehouse(warehouse.id).subscribe({
      next: () => this.loadSettings(),
      error: (error: unknown) => console.error(error)
    });
  }

  toggleIntegration(integration: IntegrationSetting): void {
    const request = integration.enabled
      ? this.settingsService.disableIntegration(integration.id)
      : this.settingsService.enableIntegration(integration.id);

    request.subscribe({
      next: () => this.loadSettings(),
      error: (error: unknown) => console.error(error)
    });
  }

  toggleNotification(notification: NotificationPreference): void {
    this.settingsService.toggleNotification(notification.id).subscribe({
      next: () => this.loadSettings(),
      error: (error: unknown) => console.error(error)
    });
  }

  toggleAutomation(automation: AutomationSetting): void {
    const request = automation.enabled
      ? this.settingsService.disableAutomation(automation.id)
      : this.settingsService.enableAutomation(automation.id);

    request.subscribe({
      next: () => this.loadSettings(),
      error: (error: unknown) => console.error(error)
    });
  }

  activeCurrenciesCount(): number {
    return this.currencies.filter((currency: CurrencySetting) => currency.active).length;
  }

  activeTaxesCount(): number {
    return this.taxes.filter((tax: TaxSetting) => tax.active).length;
  }

  activeWarehousesCount(): number {
    return this.warehouses.filter((warehouse: WarehouseSetting) => warehouse.active).length;
  }

  enabledIntegrationsCount(): number {
    return this.integrations.filter((integration: IntegrationSetting) => integration.enabled).length;
  }

  enabledNotificationsCount(): number {
    return this.notificationPreferences.filter((notification: NotificationPreference) => notification.enabled).length;
  }

  enabledAutomationsCount(): number {
    return this.automations.filter((automation: AutomationSetting) => automation.enabled).length;
  }

  primaryCurrency(): CurrencySetting | null {
    return this.currencies.find((currency: CurrencySetting) => currency.is_primary) || null;
  }

  defaultTax(): TaxSetting | null {
    return this.taxes.find((tax: TaxSetting) => tax.is_default) || null;
  }

  defaultWarehouse(): WarehouseSetting | null {
    return this.warehouses.find((warehouse: WarehouseSetting) => warehouse.is_default) || null;
  }

  money(value: number | string | null | undefined): string {
    const amount = Number(value || 0);

    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0
    }).format(amount);
  }

  percent(value: number | string | null | undefined): string {
    return `${Number(value || 0).toLocaleString('es-AR')}%`;
  }

  saleTypeLabel(value: string | null | undefined): string {
    const labels: Record<string, string> = {
      cash: 'Contado',
      deposit: 'Seña + saldo',
      account: 'Cuenta corriente',
      consignment: 'Consignación'
    };

    return labels[value || ''] || value || '-';
  }

  priceListLabel(value: string | null | undefined): string {
    const labels: Record<string, string> = {
      general: 'Lista general',
      reseller: 'Revendedor',
      wholesale: 'Mayorista'
    };

    return labels[value || ''] || value || '-';
  }

  languageLabel(value: string | null | undefined): string {
    const labels: Record<string, string> = {
      'es-AR': 'Español (Argentina)',
      es: 'Español',
      en: 'English'
    };

    return labels[value || ''] || value || '-';
  }

  timezoneLabel(value: string | null | undefined): string {
    const labels: Record<string, string> = {
      'America/Argentina/Cordoba': 'Argentina / Córdoba',
      'America/Argentina/Buenos_Aires': 'Argentina / Buenos Aires',
      UTC: 'UTC'
    };

    return labels[value || ''] || value || '-';
  }

  drawerTitle(): string {
    const createPrefix = this.drawerMode === 'create' ? 'Nuevo' : 'Editar';

    const labels: Record<SettingsDrawer, string> = {
      none: '',
      company: 'Empresa',
      documents: 'Documentos y PDF',
      currency: `${createPrefix} moneda`,
      tax: `${createPrefix} impuesto`,
      warehouse: `${createPrefix} almacén`,
      integration: 'Integración',
      notification: 'Notificación',
      automation: 'Automatización'
    };

    return labels[this.activeDrawer];
  }

  private afterSave(message: string): void {
    this.ngZone.run(() => {
      this.successMessage = message;
      this.saving = false;
      this.closeDrawer();
      this.loadSettings();
    });
  }

  private handleSaveError(error: unknown): void {
    this.ngZone.run(() => {
      console.error(error);
      this.errorMessage = 'No se pudo guardar la configuración. Revisá los campos obligatorios.';
      this.saving = false;
      this.cdr.detectChanges();
    });
  }

  private clearMessages(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }

  private emptyCurrency(): Partial<CurrencySetting> {
    return {
      name: '',
      code: '',
      symbol: '',
      exchange_rate: '1',
      is_primary: false,
      active: true
    };
  }

  private emptyTax(): Partial<TaxSetting> {
    return {
      name: '',
      rate: '0',
      is_default: false,
      active: true,
      notes: ''
    };
  }

  private emptyWarehouse(): Partial<WarehouseSetting> {
    return {
      name: '',
      location: '',
      is_default: false,
      active: true,
      notes: ''
    };
  }
}
