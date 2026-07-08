import { ChangeDetectorRef, Component, NgZone, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import {
  ClientContact,
  ClientContactCreate,
  ClientCreate,
  ClientProfile,
  ClientsService,
  ContactRole,
} from '../../core/services/clients';

type DetailTab = 'summary' | 'orders' | 'quotes' | 'account' | 'contacts' | 'notes' | 'activity';

@Component({
  selector: 'app-client-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './client-detail.html',
  styleUrl: './client-detail.scss',
})
export class ClientDetail implements OnInit, OnDestroy {
  client: ClientProfile | null = null;

  loading = true;
  saving = false;
  contactSaving = false;

  editMode = false;
  showContactForm = false;
  editingContactId: number | null = null;

  activeTab: DetailTab = 'summary';

  error = '';
  formError = '';
  contactError = '';

  formClient: Partial<ClientCreate> = {};
  contactForm: ClientContactCreate = this.getEmptyContact();

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private clientsService: ClientsService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const id = Number(params.get('id'));
      this.loadClient(id);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadClient(id = this.getClientId()): void {
    if (!id) {
      this.ngZone.run(() => {
        this.error = 'Cliente no encontrado.';
        this.loading = false;
        this.cdr.detectChanges();
      });
      return;
    }

    this.loading = true;
    this.error = '';
    this.cdr.detectChanges();

    this.clientsService.getClientProfile(id).subscribe({
      next: (response) => {
        this.ngZone.run(() => {
          this.client = response;
          this.populateForm(response);
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.ngZone.run(() => {
          console.error(error);
          this.error = 'No se pudo cargar la ficha del cliente.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  reload(): void {
    this.loadClient();
  }

  setTab(tab: DetailTab): void {
    this.activeTab = tab;
  }

  startEdit(): void {
    if (!this.client) return;

    this.populateForm(this.client);
    this.formError = '';
    this.editMode = true;
  }

  cancelEdit(): void {
    this.editMode = false;
    this.formError = '';

    if (this.client) {
      this.populateForm(this.client);
    }
  }

  saveChanges(): void {
    if (!this.client) return;

    const validationError = this.validateClientForm();
    if (validationError) {
      this.formError = validationError;
      return;
    }

    const payload: Partial<ClientCreate> = {
      ...this.formClient,
      dni_cuit: this.cleanDocument(this.formClient.dni_cuit || ''),
    };

    this.saving = true;
    this.formError = '';

    this.clientsService.updateClient(this.client.id, payload).subscribe({
      next: () => {
        this.ngZone.run(() => {
          this.saving = false;
          this.editMode = false;
          this.loadClient();
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.ngZone.run(() => {
          console.error(error);
          this.formError = this.extractBackendError(error) || 'No se pudo guardar el cliente.';
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  toggleClientStatus(): void {
    if (!this.client) return;

    const request = this.client.active
      ? this.clientsService.deactivateClient(this.client.id)
      : this.clientsService.activateClient(this.client.id);

    request.subscribe({
      next: () => {
        this.ngZone.run(() => {
          this.loadClient();
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.ngZone.run(() => {
          console.error(error);
          this.error = 'No se pudo cambiar el estado del cliente.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  openContactForm(): void {
    this.contactForm = this.getEmptyContact();
    this.editingContactId = null;
    this.contactError = '';
    this.showContactForm = true;
    this.activeTab = 'contacts';
  }

  editContact(contact: ClientContact): void {
    this.contactForm = {
      name: contact.name,
      role: contact.role,
      email: contact.email,
      phone: contact.phone,
      whatsapp: contact.whatsapp,
      is_primary: contact.is_primary,
      notes: contact.notes,
      active: contact.active,
    };

    this.editingContactId = contact.id;
    this.contactError = '';
    this.showContactForm = true;
    this.activeTab = 'contacts';
  }

  cancelContactForm(): void {
    this.showContactForm = false;
    this.editingContactId = null;
    this.contactError = '';
    this.contactForm = this.getEmptyContact();
  }

  saveContact(): void {
    if (!this.client) return;

    const validationError = this.validateContactForm();
    if (validationError) {
      this.contactError = validationError;
      return;
    }

    this.contactSaving = true;
    this.contactError = '';

    const request = this.editingContactId
      ? this.clientsService.updateContact(this.client.id, this.editingContactId, this.contactForm)
      : this.clientsService.createContact(this.client.id, this.contactForm);

    request.subscribe({
      next: () => {
        this.ngZone.run(() => {
          this.contactSaving = false;
          this.cancelContactForm();
          this.loadClient();
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.ngZone.run(() => {
          console.error(error);
          this.contactError = this.extractBackendError(error) || 'No se pudo guardar el contacto.';
          this.contactSaving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  deleteContact(contact: ClientContact): void {
    if (!this.client) return;

    const confirmed = confirm(`¿Eliminar el contacto ${contact.name}?`);
    if (!confirmed) return;

    this.clientsService.deleteContact(this.client.id, contact.id).subscribe({
      next: () => {
        this.ngZone.run(() => {
          this.loadClient();
          this.cdr.detectChanges();
        });
      },
      error: (error) => {
        this.ngZone.run(() => {
          console.error(error);
          this.contactError = 'No se pudo eliminar el contacto.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  onEntityTypeChange(): void {
    if (this.formClient.entity_type === 'company') {
      this.formClient.document_type = 'cuit';
      this.formClient.client_type = 'business';
      this.formClient.first_name = '';
      this.formClient.last_name = '';
    }

    if (this.formClient.entity_type === 'person') {
      this.formClient.document_type = 'dni';

      if (this.formClient.client_type === 'business') {
        this.formClient.client_type = 'final_consumer';
      }
    }
  }

  onDocumentTypeChange(): void {
    if (this.formClient.document_type === 'cuit') {
      this.formClient.entity_type = 'company';
      this.formClient.client_type = 'business';
    }
  }

  primaryContact(): ClientContact | null {
    if (!this.client?.contacts?.length) return null;

    return (
      this.client.contacts.find((contact) => contact.active && contact.is_primary) ||
      this.client.contacts.find((contact) => contact.active) ||
      this.client.contacts[0]
    );
  }

  clientName(): string {
    if (!this.client) return 'Cliente';

    if (this.client.full_name_display) {
      return this.client.full_name_display;
    }

    if (this.client.entity_type === 'company') {
      return this.client.business_name || 'Empresa sin razón social';
    }

    const fullName = `${this.client.first_name || ''} ${this.client.last_name || ''}`.trim();
    return fullName || this.client.business_name || 'Cliente sin nombre';
  }

  initials(value?: string): string {
    const base = value || this.clientName() || 'CL';

    return base
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toUpperCase();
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

  contactRoleLabel(type: string | null | undefined): string {
    const labels: Record<string, string> = {
      owner: 'Dueño / responsable',
      purchasing: 'Compras',
      administration: 'Administración',
      billing: 'Facturación',
      technical: 'Técnico / diseño',
      production: 'Producción',
      other: 'Otro',
    };

    return labels[type || ''] || 'Otro';
  }

  orderStatusLabel(status: string | null | undefined): string {
    const labels: Record<string, string> = {
      pending: 'Pendiente',
      queued: 'En cola',
      printing: 'Imprimiendo',
      postprocessing: 'Postproceso',
      ready: 'Listo',
      delivered: 'Entregado',
      cancelled: 'Cancelado',
    };

    return labels[status || ''] || status || '-';
  }

  quoteStatusLabel(status: string | null | undefined): string {
    const labels: Record<string, string> = {
      draft: 'Borrador',
      sent: 'Enviado',
      approved: 'Aprobado',
      rejected: 'Rechazado',
      converted: 'Convertido',
      expired: 'Vencido',
    };

    return labels[status || ''] || status || '-';
  }

  paymentStatusLabel(status: string | null | undefined): string {
    const labels: Record<string, string> = {
      pending: 'Pendiente',
      partial: 'Parcial',
      paid: 'Pagado',
      overdue: 'Vencido',
      cancelled: 'Cancelado',
    };

    return labels[status || ''] || status || '-';
  }

  timelineIcon(type: string): string {
    const icons: Record<string, string> = {
      quote: '📋',
      order: '🧾',
      finance: '💳',
    };

    return icons[type] || '▣';
  }

  money(value: string | number | null | undefined): string {
    const numberValue = Number(value || 0);

    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(numberValue);
  }

  date(value: string | null | undefined): string {
    if (!value) return '-';

    return new Intl.DateTimeFormat('es-AR').format(new Date(value));
  }


  isPositive(value: string | number | null | undefined): boolean {
    return Number(value || 0) > 0;
  }

  percent(value: string | number | null | undefined): string {
    return `${Number(value || 0).toFixed(0)}%`;
  }

  mapsUrl(): string {
    if (!this.client) return '';

    const address = [this.client.address, this.client.city, this.client.province]
      .filter(Boolean)
      .join(', ');

    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  }

  private populateForm(response: ClientProfile): void {
    this.formClient = {
      entity_type: response.entity_type,
      document_type: response.document_type,
      first_name: response.first_name,
      last_name: response.last_name,
      business_name: response.business_name,
      dni_cuit: response.dni_cuit,
      email: response.email,
      phone: response.phone,
      instagram: response.instagram,
      address: response.address,
      city: response.city,
      province: response.province,
      client_type: response.client_type,
      default_sale_type: response.default_sale_type,
      price_list_type: response.price_list_type,
      notes: response.notes,
      active: response.active,
    };
  }

  private validateClientForm(): string {
    const document = this.cleanDocument(this.formClient.dni_cuit || '');

    if (!this.formClient.entity_type) {
      return 'Seleccioná si el cliente es persona o empresa.';
    }

    if (!this.formClient.document_type) {
      return 'Seleccioná si el documento es DNI o CUIT.';
    }

    if (this.formClient.entity_type === 'person' && !String(this.formClient.first_name || '').trim()) {
      return 'El nombre es obligatorio para una persona.';
    }

    if (this.formClient.entity_type === 'company') {
      if (!String(this.formClient.business_name || '').trim()) {
        return 'La razón social es obligatoria para una empresa.';
      }

      if (this.formClient.document_type !== 'cuit') {
        return 'Una empresa debe registrarse con CUIT.';
      }
    }

    if (document) {
      if (this.formClient.document_type === 'dni' && !/^\d{7,8}$/.test(document)) {
        return 'El DNI debe tener 7 u 8 números.';
      }

      if (this.formClient.document_type === 'cuit' && !/^\d{11}$/.test(document)) {
        return 'El CUIT debe tener 11 números.';
      }
    }

    return '';
  }

  private validateContactForm(): string {
    if (!this.contactForm.name.trim()) {
      return 'El contacto necesita nombre.';
    }

    if (!this.contactForm.email && !this.contactForm.phone && !this.contactForm.whatsapp) {
      return 'El contacto necesita al menos email, teléfono o WhatsApp.';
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

  private cleanDocument(value: string): string {
    return (value || '').replace(/\D/g, '');
  }

  private getClientId(): number {
    return Number(this.route.snapshot.paramMap.get('id'));
  }

  private getEmptyContact(): ClientContactCreate {
    return {
      name: '',
      role: 'other' as ContactRole,
      email: '',
      phone: '',
      whatsapp: '',
      is_primary: false,
      notes: '',
      active: true,
    };
  }
}
