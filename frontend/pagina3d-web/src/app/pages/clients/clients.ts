import { ChangeDetectorRef, Component, NgZone, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import {
  Client,
  ClientCreate,
  ClientFilters,
  ClientsService,
  ClientStats,
  ClientType,
  EntityType,
  PriceListType,
} from '../../core/services/clients';

type ClientFilter = 'all' | 'active' | 'inactive' | 'risk' | 'debt';
type DrawerMode = 'create' | 'none';

@Component({
  selector: 'app-clients',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './clients.html',
  styleUrl: './clients.scss',
})
export class Clients implements OnInit, OnDestroy {
  clients: Client[] = [];
  selectedClient: Client | null = null;

  stats: ClientStats = this.getEmptyStats();

  loading = true;
  saving = false;
  error = '';
  formError = '';

  drawerMode: DrawerMode = 'none';

  searchTerm = '';
  selectedFilter: ClientFilter = 'all';
  showFilters = false;
  ordering = '-created_at';

  entityFilter: EntityType | '' = '';
  clientTypeFilter: ClientType | '' = '';
  priceListFilter: PriceListType | '' = '';

  newClient: ClientCreate = this.getEmptyClient();

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private clientsService: ClientsService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  ngOnDestroy(): void {
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
  }

  loadData(): void {
    this.loading = true;
    this.error = '';
    this.cdr.detectChanges();

    forkJoin({
      stats: this.clientsService.getStats().pipe(
        catchError((error) => {
          console.error(error);
          return of(this.getEmptyStats());
        })
      ),
      clients: this.clientsService.getClients(this.getFilters()),
    }).subscribe({
      next: ({ stats, clients }) => {
        this.ngZone.run(() => {
          this.stats = stats || this.getEmptyStats();
          this.clients = clients || [];
          this.selectedClient = this.resolveSelectedClient();
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.ngZone.run(() => {
          console.error(error);
          this.error = 'No se pudieron cargar los clientes.';
          this.clients = [];
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  reload(): void {
    this.loadData();
  }

  openCreateDrawer(): void {
    this.drawerMode = 'create';
    this.formError = '';
    this.newClient = this.getEmptyClient();
  }

  closeDrawer(): void {
    this.drawerMode = 'none';
    this.formError = '';
  }

  createClient(): void {
    this.formError = '';

    const validationError = this.validateClientForm();
    if (validationError) {
      this.formError = validationError;
      return;
    }

    const payload: ClientCreate = {
      ...this.newClient,
      dni_cuit: this.cleanDocument(this.newClient.dni_cuit),
    };

    this.saving = true;

    this.clientsService.createClient(payload).subscribe({
      next: (createdClient) => {
        this.ngZone.run(() => {
          this.saving = false;
          this.drawerMode = 'none';
          this.newClient = this.getEmptyClient();
          this.selectedClient = createdClient;
          this.loadData();
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.ngZone.run(() => {
          console.error(error);
          this.formError =
            this.extractBackendError(error) ||
            'No se pudo guardar el cliente. Revisá los campos obligatorios o si el DNI/CUIT ya existe.';
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  toggleClientStatus(client: Client, event?: Event): void {
    event?.stopPropagation();

    const request = client.active
      ? this.clientsService.deactivateClient(client.id)
      : this.clientsService.activateClient(client.id);

    request.subscribe({
      next: () => {
        this.ngZone.run(() => {
          this.loadData();
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.ngZone.run(() => {
          console.error(error);
          this.error = 'No se pudo actualizar el estado del cliente.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  selectClient(client: Client): void {
    this.selectedClient = client;
  }

  setFilter(filter: ClientFilter): void {
    this.selectedFilter = filter;
    this.showFilters = false;
    this.loadData();
  }

  onSearchChange(): void {
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }

    this.searchTimer = setTimeout(() => {
      this.loadData();
    }, 300);
  }

  onAdvancedFilterChange(): void {
    this.loadData();
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.selectedFilter = 'all';
    this.entityFilter = '';
    this.clientTypeFilter = '';
    this.priceListFilter = '';
    this.ordering = '-created_at';
    this.loadData();
  }

  clearForm(): void {
    this.formError = '';
    this.newClient = this.getEmptyClient();
  }

  getFilters(): ClientFilters {
    const filters: ClientFilters = {
      search: this.searchTerm.trim(),
      ordering: this.ordering,
      entity_type: this.entityFilter,
      client_type: this.clientTypeFilter,
      price_list_type: this.priceListFilter,
    };

    if (this.selectedFilter === 'active') {
      filters.active = true;
    }

    if (this.selectedFilter === 'inactive') {
      filters.active = false;
    }

    if (this.selectedFilter === 'risk') {
      filters.risk = true;
    }

    if (this.selectedFilter === 'debt') {
      filters.has_pending_debt = true;
    }

    return filters;
  }

  clientName(client: Partial<Client> | null): string {
    if (!client) return 'Cliente sin nombre';

    if (client.full_name_display) {
      return client.full_name_display;
    }

    if (client.entity_type === 'company') {
      return client.business_name || 'Empresa sin razón social';
    }

    const fullName = `${client.first_name || ''} ${client.last_name || ''}`.trim();
    return fullName || client.business_name || 'Cliente sin nombre';
  }

  newClientName(): string {
    if (this.newClient.entity_type === 'company') {
      return this.newClient.business_name || 'Empresa nueva';
    }

    const fullName = `${this.newClient.first_name || ''} ${this.newClient.last_name || ''}`.trim();
    return fullName || this.newClient.business_name || 'Cliente nuevo';
  }

  initials(client: Partial<Client> | null): string {
    return this.getInitials(this.clientName(client));
  }

  newClientInitials(): string {
    return this.getInitials(this.newClientName());
  }

  entityTypeLabel(type: string | null | undefined): string {
    const labels: Record<string, string> = {
      person: 'Persona',
      company: 'Empresa',
    };

    return labels[type || ''] || 'No definido';
  }

  documentTypeLabel(type: string | null | undefined): string {
    const labels: Record<string, string> = {
      dni: 'DNI',
      cuit: 'CUIT',
    };

    return labels[type || ''] || 'No definido';
  }

  clientTypeLabel(type: string | null | undefined): string {
    const labels: Record<string, string> = {
      final_consumer: 'Consumidor final',
      reseller: 'Revendedor',
      business: 'Empresa',
    };

    return labels[type || ''] || 'No definido';
  }

  saleTypeLabel(type: string | null | undefined): string {
    const labels: Record<string, string> = {
      cash: 'Contado',
      deposit: 'Seña + saldo',
      account: 'Cuenta corriente',
      consignment: 'Consignación',
    };

    return labels[type || ''] || 'No definido';
  }

  priceListLabel(type: string | null | undefined): string {
    const labels: Record<string, string> = {
      general: 'Lista general',
      reseller: 'Revendedor',
      wholesale: 'Mayorista',
    };

    return labels[type || ''] || 'No definida';
  }

  riskLabel(client: Client): string {
    if (client.has_overdue_debt) return 'Deuda vencida';
    if (client.has_pending_debt) return 'Debe saldo';
    if (!client.active) return 'Inactivo';
    if (client.is_risk) return 'En riesgo';
    return 'Normal';
  }

  riskTone(client: Client): string {
    if (client.has_overdue_debt || client.is_risk) return 'danger';
    if (client.has_pending_debt) return 'warning';
    return 'success';
  }

  date(value: string | null | undefined): string {
    if (!value) return '-';

    return new Intl.DateTimeFormat('es-AR').format(new Date(value));
  }

  money(value: number | string | null | undefined): string {
    const numberValue = Number(value || 0);

    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(numberValue);
  }

  onEntityTypeChange(): void {
    if (this.newClient.entity_type === 'company') {
      this.newClient.document_type = 'cuit';
      this.newClient.first_name = '';
      this.newClient.last_name = '';
      this.newClient.client_type = 'business';
    }

    if (this.newClient.entity_type === 'person') {
      this.newClient.document_type = 'dni';

      if (this.newClient.client_type === 'business') {
        this.newClient.client_type = 'final_consumer';
      }
    }
  }

  onDocumentTypeChange(): void {
    if (this.newClient.document_type === 'cuit') {
      this.newClient.entity_type = 'company';
      this.newClient.client_type = 'business';
    }
  }

  private resolveSelectedClient(): Client | null {
    if (!this.clients.length) return null;

    if (!this.selectedClient) return this.clients[0];

    return this.clients.find((client) => client.id === this.selectedClient?.id) || this.clients[0];
  }

  private validateClientForm(): string {
    const document = this.cleanDocument(this.newClient.dni_cuit);

    if (!this.newClient.entity_type) {
      return 'Seleccioná si el cliente es persona o empresa.';
    }

    if (!this.newClient.document_type) {
      return 'Seleccioná si el documento es DNI o CUIT.';
    }

    if (this.newClient.entity_type === 'person' && !this.newClient.first_name.trim()) {
      return 'El nombre es obligatorio para una persona.';
    }

    if (this.newClient.entity_type === 'company') {
      if (!this.newClient.business_name.trim()) {
        return 'La razón social es obligatoria para una empresa.';
      }

      if (this.newClient.document_type !== 'cuit') {
        return 'Una empresa debe registrarse con CUIT.';
      }
    }

    if (document) {
      if (this.newClient.document_type === 'dni' && !/^\d{7,8}$/.test(document)) {
        return 'El DNI debe tener 7 u 8 números.';
      }

      if (this.newClient.document_type === 'cuit' && !/^\d{11}$/.test(document)) {
        return 'El CUIT debe tener 11 números.';
      }
    }

    if (!this.newClient.client_type) {
      return 'Seleccioná el tipo de cliente.';
    }

    if (!this.newClient.default_sale_type) {
      return 'Seleccioná la condición de venta por defecto.';
    }

    if (!this.newClient.price_list_type) {
      return 'Seleccioná la lista de precios.';
    }

    return '';
  }

  private extractBackendError(error: any): string {
    if (!error?.error) return '';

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

  private cleanDocument(value: string | null | undefined): string {
    return (value || '').replace(/\D/g, '');
  }

  private getInitials(value: string): string {
    return (value || 'CL')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toUpperCase();
  }

  private getEmptyClient(): ClientCreate {
    return {
      entity_type: 'person',
      document_type: 'dni',
      first_name: '',
      last_name: '',
      business_name: '',
      dni_cuit: '',
      email: '',
      phone: '',
      instagram: '',
      address: '',
      city: '',
      province: '',
      client_type: 'final_consumer',
      default_sale_type: 'cash',
      price_list_type: 'general',
      notes: '',
      active: true,
    };
  }

  private getEmptyStats(): ClientStats {
    return {
      total_clients: 0,
      active_clients: 0,
      inactive_clients: 0,
      new_this_month: 0,
      persons: 0,
      companies: 0,
      final_consumers: 0,
      resellers: 0,
      business_clients: 0,
      clients_with_pending_debt: 0,
      clients_with_overdue_debt: 0,
      total_pending: 0,
      overdue_pending: 0,
      quotes_total: 0,
      orders_total: 0,
    };
  }
}
