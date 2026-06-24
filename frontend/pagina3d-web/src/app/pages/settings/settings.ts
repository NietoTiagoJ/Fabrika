import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './settings.html',
  styleUrl: './settings.scss'
})
export class Settings {

  company = {
    name: 'Pagina3D',
    legal_name: 'Pagina3D SAS',
    tax_id: '30-71717171-1'
  };

  language = 'Español (Argentina)';

  currencies = [
    { name: 'Peso Argentino', symbol: 'ARS', primary: true },
    { name: 'Dólar Estadounidense', symbol: 'USD', primary: false },
    { name: 'Euro', symbol: 'EUR', primary: false }
  ];

  taxes = [
    { name: 'IVA 21%', value: '21%', active: true },
    { name: 'IVA 10.5%', value: '10.5%', active: true },
    { name: 'Percepción IIBB', value: '3%', active: true }
  ];

  warehouses = [
    { name: 'Principal', location: 'Central' },
    { name: 'Filamentos', location: 'Depósito 1' }
  ];

  users = [
    { name: 'Administrador', role: 'Admin' },
    { name: 'Ventas', role: 'Ventas' },
    { name: 'Producción', role: 'Producción' }
  ];

}