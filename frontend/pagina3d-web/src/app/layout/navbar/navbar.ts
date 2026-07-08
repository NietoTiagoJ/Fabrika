import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class Navbar {
  searchTerm = '';

  readonly companyName = 'Pagina3D';
  readonly userName = 'Administrador';

  constructor(private router: Router) {}

  get todayLabel(): string {
    const today = new Date();

    return new Intl.DateTimeFormat('es-AR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
      .format(today)
      .replace(/^\w/, (letter: string) => letter.toUpperCase());
  }

  globalSearch(): void {
    const term = this.searchTerm.trim();

    if (!term) return;

    const normalized = term.toLowerCase();

    if (normalized.startsWith('ot-') || normalized.startsWith('ot')) {
      this.router.navigate(['/orders'], {
        queryParams: { search: term },
      });
      return;
    }

    if (normalized.startsWith('p-') || normalized.startsWith('pres')) {
      this.router.navigate(['/quotes'], {
        queryParams: { search: term },
      });
      return;
    }

    this.router.navigate(['/clients'], {
      queryParams: { search: term },
    });
  }

  goToCalendar(): void {
    this.router.navigate(['/calendar']);
  }

  goToSettings(): void {
    this.router.navigate(['/settings']);
  }
}
