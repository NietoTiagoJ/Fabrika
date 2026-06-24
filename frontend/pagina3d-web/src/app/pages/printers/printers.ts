import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  PrintersService,
  Printer,
  PrinterCreate
} from '../../core/services/printers';

@Component({
  selector: 'app-printers',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './printers.html',
  styleUrl: './printers.scss'
})
export class Printers implements OnInit {

  printers: Printer[] = [];

  loading = true;
  saving = false;
  showForm = false;

  newPrinter: PrinterCreate = {
    name: '',
    model: '',
    status: 'available',

    power_consumption_w: 0,
    machine_cost_per_hour: 0,
    maintenance_cost_per_hour: 0,
    print_cost_per_hour: 0,

    notes: '',
    active: true
  };

  constructor(
    private printersService: PrintersService
  ) {}

  ngOnInit(): void {
    this.loadPrinters();
  }

  loadPrinters(): void {
    this.loading = true;

    this.printersService.getPrinters().subscribe({
      next: (response) => {
        this.printers = response;
        this.loading = false;
      },
      error: (error) => {
        console.error(error);
        this.loading = false;
      }
    });
  }

  createPrinter(): void {
    this.saving = true;

    this.printersService.createPrinter(this.newPrinter).subscribe({
      next: () => {
        this.saving = false;
        this.showForm = false;
        this.loadPrinters();
      },
      error: (error) => {
        console.error(error);
        this.saving = false;
      }
    });
  }
}