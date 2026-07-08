import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';

type SidebarItem = {
  label: string;
  route: string;
  icon: string;
  exact?: boolean;
};

type SidebarGroup = {
  title: string;
  items: SidebarItem[];
};

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  readonly groups: SidebarGroup[] = [
    {
      title: 'Operación',
      items: [
        { label: 'Inicio', route: '/dashboard', icon: '⌂', exact: true },
        { label: 'Pedidos', route: '/orders', icon: '▣' },
        { label: 'Presupuestos', route: '/quotes', icon: '▤' },
        { label: 'Producción', route: '/production', icon: '⚙' },
      ],
    },
    {
      title: 'Recursos',
      items: [
        { label: 'Inventario', route: '/materials', icon: '▥' },
        { label: 'Impresoras', route: '/printers', icon: '▦' },
        { label: 'Clientes', route: '/clients', icon: '◎' },
        { label: 'Empleados', route: '/employees', icon: '♙' },
      ],
    },
    {
      title: 'Gestión',
      items: [
        { label: 'Finanzas', route: '/finance', icon: '↗' },
        { label: 'Calendario', route: '/calendar', icon: '□' },
        { label: 'Reportes', route: '/reports', icon: '▧' },
        { label: 'Configuración', route: '/settings', icon: '⚙' },
      ],
    },
  ];

  constructor(private router: Router) {}

  goToNewQuote(): void {
    this.router.navigate(['/commercial/create'], {
      queryParams: { type: 'quote' },
    });
  }

  goToNewOrder(): void {
    this.router.navigate(['/commercial/create'], {
      queryParams: { type: 'order' },
    });
  }

  goToRegisterSale(): void {
    this.router.navigate(['/finance'], {
      queryParams: { action: 'income' },
    });
  }

  goToRegisterExpense(): void {
    this.router.navigate(['/finance'], {
      queryParams: { action: 'expense' },
    });
  }

  goToSettings(): void {
    this.router.navigate(['/settings']);
  }
}
