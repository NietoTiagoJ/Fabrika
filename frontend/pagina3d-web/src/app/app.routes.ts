import { Routes } from '@angular/router';

import { Login } from './pages/login/login';
import { Dashboard } from './pages/dashboard/dashboard';
import { DashboardLayout } from './layout/dashboard-layout/dashboard-layout';

import { Clients } from './pages/clients/clients';
import { ClientDetail } from './pages/client-detail/client-detail';

import { Quotes } from './pages/quotes/quotes';
import { Orders } from './pages/orders/orders';
import { Materials } from './pages/materials/materials';
import { Printers } from './pages/printers/printers';
import { Production } from './pages/production/production';
import { Finance } from './pages/finance/finance';
import { Settings } from './pages/settings/settings';
import { Calendar } from './pages/calendar/calendar';
import { Employees } from './pages/employees/employees';
import { Reports } from './pages/reports/reports';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  
  {
    path: 'login',
    component: Login,
  },
  {
    path: '',
    component: DashboardLayout,
    children: [
      {
        path: 'dashboard',
        component: Dashboard,
      },
      {
        path: 'orders',
        component: Orders,
      },

      {
        path: 'employees',
        component: Employees,
      },
      {
        path: 'quotes',
        component: Quotes,
      },

      {
        path: 'calendar',
        component: Calendar,
      },

      {
        path: 'production',
        component: Production,
      },
      {
        path: 'clients',
        component: Clients,
      },
      {
        path: 'clients/:id',
        component: ClientDetail,
      },
      {
        path: 'materials',
        component: Materials,
      },
      {
        path: 'reports',
        component: Reports,
      },
      {
        path: 'printers',
        component: Printers,
      },
      {
        path: 'finance',
        component: Finance,
      },
      {
        path: 'settings',
        component: Settings,
      },
      {
        path: 'commercial/create',
        loadComponent: () =>
          import('./pages/commercial-create/commercial-create')
            .then(m => m.CommercialCreate),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];