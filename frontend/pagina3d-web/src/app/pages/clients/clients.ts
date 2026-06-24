import { Component, OnInit, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import {
  ClientsService,
  Client,
  ClientCreate
} from '../../core/services/clients';

type ClientFilter = 'all' | 'active' | 'inactive' | 'risk';

@Component({
  selector: 'app-clients',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './clients.html',
  styleUrl: './clients.scss'
})
export class Clients implements OnInit {
  clients: Client[] = [];
  loading = true;
  showForm = false;

  formError = '';

  searchTerm = '';
  selectedFilter: ClientFilter = 'all';
  showFilters = false;

  selectedClient: Client | null = null;

  newClient: ClientCreate = this.getEmptyClient();

  constructor(
    private clientsService: ClientsService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadClients();
  }

  loadClients(): void {
    this.loading = true;
    this.cdr.detectChanges();

    this.clientsService.getClients().subscribe({
      next: (response: Client[]) => {
        this.ngZone.run(() => {
          this.clients = response;
          this.selectedClient = response.length > 0 ? response[0] : null;
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: unknown) => {
        this.ngZone.run(() => {
          console.error(error);
          this.loading = false;
          this.cdr.detectChanges();
        });
      }
    });
  }

  createClient(): void {
    this.formError = '';

    const validationError = this.validateClientForm();

    if (validationError) {
      this.formError = validationError;
      this.cdr.detectChanges();
      return;
    }

    const payload: ClientCreate = {
      ...this.newClient,
      dni_cuit: this.cleanDocument(this.newClient.dni_cuit)
    };

    this.clientsService.createClient(payload).subscribe({
      next: (createdClient: Client) => {
        this.ngZone.run(() => {
          this.showForm = false;
          this.formError = '';
          this.newClient = this.getEmptyClient();
          this.selectedClient = createdClient;
          this.loadClients();
          this.cdr.detectChanges();
        });
      },
      error: (error: any) => {
        this.ngZone.run(() => {
          console.error(error);

          this.formError =
            this.extractBackendError(error) ||
            'No se pudo guardar el cliente. Revisá los campos obligatorios o si el DNI/CUIT ya existe.';

          this.cdr.detectChanges();
        });
      }
    });
  }

  openNewClient(): void {
    this.showForm = true;
    this.formError = '';
  }

  cancelNewClient(): void {
    this.showForm = false;
    this.formError = '';
    this.newClient = this.getEmptyClient();
  }

  clearForm(): void {
    this.formError = '';
    this.newClient = this.getEmptyClient();
  }

  get filteredClients(): Client[] {
    const term = this.normalize(this.searchTerm);

    return this.clients.filter((client: Client) => {
      const searchable = [
        client.entity_type,
        client.document_type,
        client.first_name,
        client.last_name,
        client.business_name,
        client.email,
        client.phone,
        client.dni_cuit,
        client.instagram,
        client.city,
        client.province,
        this.entityTypeLabel(client.entity_type),
        this.documentTypeLabel(client.document_type),
        this.clientTypeLabel(client.client_type),
        this.saleTypeLabel(client.default_sale_type),
        this.priceListLabel(client.price_list_type)
      ]
        .map((value: string | undefined | null) => this.normalize(value))
        .join(' ');

      const matchesSearch = !term || searchable.includes(term);

      const matchesFilter =
        this.selectedFilter === 'all' ||
        (this.selectedFilter === 'active' && client.active) ||
        (this.selectedFilter === 'inactive' && !client.active) ||
        (this.selectedFilter === 'risk' && !client.active);

      return matchesSearch && matchesFilter;
    });
  }

  selectClient(client: Client): void {
    this.selectedClient = client;
  }

  setFilter(filter: ClientFilter): void {
    this.selectedFilter = filter;
    this.showFilters = false;
  }

  clientName(client: Client): string {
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

    return fullName || 'Cliente nuevo';
  }

  initials(client: Client | null): string {
    if (!client) return 'CL';

    return this.clientName(client)
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((word: string) => word[0])
      .join('')
      .toUpperCase();
  }

  newClientInitials(): string {
    return this.newClientName()
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((word: string) => word[0])
      .join('')
      .toUpperCase();
  }

  entityTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      person: 'Persona',
      company: 'Empresa'
    };

    return labels[type] || type || 'No definido';
  }

  documentTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      dni: 'DNI',
      cuit: 'CUIT'
    };

    return labels[type] || type || 'No definido';
  }

  clientTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      final_consumer: 'Consumidor final',
      reseller: 'Revendedor',
      business: 'Empresa'
    };

    return labels[type] || type || 'No definido';
  }

  saleTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      cash: 'Contado',
      deposit: 'Seña + saldo',
      account: 'Cuenta corriente',
      consignment: 'Consignación'
    };

    return labels[type] || type || 'No definido';
  }

  priceListLabel(type: string): string {
    const labels: Record<string, string> = {
      general: 'Lista general',
      reseller: 'Revendedor',
      wholesale: 'Mayorista'
    };

    return labels[type] || type || 'No definida';
  }

  activeClientsCount(): number {
    return this.clients.filter((client: Client) => client.active).length;
  }

  inactiveClientsCount(): number {
    return this.clients.filter((client: Client) => !client.active).length;
  }

  newThisMonthCount(): number {
    const now = new Date();

    return this.clients.filter((client: Client) => {
      const createdAt = new Date(client.created_at);

      return (
        createdAt.getMonth() === now.getMonth() &&
        createdAt.getFullYear() === now.getFullYear()
      );
    }).length;
  }

  date(value: string | null | undefined): string {
    if (!value) return '-';

    return new Intl.DateTimeFormat('es-AR').format(
      new Date(value)
    );
  }

  money(value: number | string | null | undefined): string {
    const numberValue = Number(value || 0);

    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0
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

  private validateClientForm(): string {
    const document = this.cleanDocument(this.newClient.dni_cuit);

    if (!this.newClient.entity_type) {
      return 'Seleccioná si el cliente es persona o empresa.';
    }

    if (!this.newClient.document_type) {
      return 'Seleccioná si el documento es DNI o CUIT.';
    }

    if (this.newClient.entity_type === 'person') {
      if (!this.newClient.first_name.trim()) {
        return 'El nombre es obligatorio para una persona.';
      }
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
      if (this.newClient.document_type === 'dni') {
        if (!/^\d{7,8}$/.test(document)) {
          return 'El DNI debe tener 7 u 8 números.';
        }
      }

      if (this.newClient.document_type === 'cuit') {
        if (!/^\d{11}$/.test(document)) {
          return 'El CUIT debe tener 11 números.';
        }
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
    if (!error?.error) {
      return '';
    }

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

  private cleanDocument(value: string | null | undefined): string {
    return (value || '').replace(/\D/g, '');
  }

  private normalize(value: string | null | undefined): string {
    return (value || '')
      .toString()
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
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
      active: true
    };
  }
}