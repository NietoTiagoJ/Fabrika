import { Component, OnInit, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import {
  ClientsService,
  ClientCreate,
  ClientProfile
} from '../../core/services/clients';

@Component({
  selector: 'app-client-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './client-detail.html',
  styleUrl: './client-detail.scss',
})
export class ClientDetail implements OnInit {
  client: ClientProfile | null = null;
  loading = true;
  editMode = false;

  formClient: Partial<ClientCreate> = {};

  constructor(
    private route: ActivatedRoute,
    private clientsService: ClientsService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadClient();
  }

  loadClient(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    this.loading = true;
    this.cdr.detectChanges();

    this.clientsService.getClientProfile(id).subscribe({
      next: (response: ClientProfile) => {
        this.ngZone.run(() => {
          this.client = response;

          this.formClient = {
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
            notes: response.notes,
            active: response.active
          };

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

  saveChanges(): void {
    if (!this.client) return;

    this.clientsService.updateClient(
      this.client.id,
      this.formClient
    ).subscribe({
      next: () => {
        this.ngZone.run(() => {
          this.editMode = false;
          this.loadClient();
          this.cdr.detectChanges();
        });
      },
      error: (error: unknown) => {
        this.ngZone.run(() => {
          console.error(error);
          this.cdr.detectChanges();
        });
      }
    });
  }

  money(value: string | number | null | undefined): string {
    const numberValue = Number(value || 0);

    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0
    }).format(numberValue);
  }

  date(value: string | null | undefined): string {
    if (!value) return '-';

    return new Intl.DateTimeFormat('es-AR').format(
      new Date(value)
    );
  }

  clientName(): string {
    if (!this.client) return '';

    const fullName = `${this.client.first_name || ''} ${this.client.last_name || ''}`.trim();

    return this.client.business_name || fullName || 'Cliente sin nombre';
  }

  initials(): string {
    if (!this.client) return 'CL';

    const base = this.client.business_name || this.client.full_name_display || this.client.first_name || 'CL';

    return base
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((word: string) => word[0])
      .join('')
      .toUpperCase();
  }
}