import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
  ],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  constructor(private router: Router) {}

  goToNewQuote(): void {
    this.router.navigate(['/commercial/create'], {
      queryParams: {
        type: 'quote',
      },
    });
  }

  goToNewOrder(): void {
    this.router.navigate(['/commercial/create'], {
      queryParams: {
        type: 'order',
      },
    });
  }

  goToRegisterSale(): void {
    this.router.navigate(['/finance'], {
      queryParams: {
        action: 'income',
      },
    });
  }

  goToRegisterExpense(): void {
    this.router.navigate(['/finance'], {
      queryParams: {
        action: 'expense',
      },
    });
  }
}