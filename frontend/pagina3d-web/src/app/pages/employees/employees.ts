import {
  ChangeDetectorRef,
  Component,
  NgZone,
  OnInit,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin } from 'rxjs';

import {
  Employee,
  EmployeeArea,
  EmployeeContractType,
  EmployeeCreatePayload,
  EmployeeFilters,
  EmployeeStatus,
  EmployeeSummary,
  EmployeesService,
} from '../../core/services/employees.service';

interface EmployeeForm {
  first_name: string;
  last_name: string;

  document_number: string;
  phone: string;
  email: string;

  position: string;
  area: EmployeeArea;
  status: EmployeeStatus;
  contract_type: EmployeeContractType;

  hire_date: string | null;
  termination_date: string | null;

  base_salary: number | string;
  hourly_cost: number | string;

  emergency_contact_name: string;
  emergency_contact_phone: string;

  notes: string;
  active: boolean;
}

@Component({
  selector: 'app-employees',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
  ],
  templateUrl: './employees.html',
  styleUrl: './employees.scss',
})
export class Employees implements OnInit {
  employees: Employee[] = [];

  summary: EmployeeSummary = this.getEmptySummary();

  loading = false;
  saving = false;
  error = '';
  formError = '';

  showForm = false;
  editingEmployee: Employee | null = null;

  employeeForm: EmployeeForm = this.getEmptyForm();

  filters: EmployeeFilters = {
    search: '',
    status: '',
    area: '',
    contract_type: '',
    active: '',
  };

  constructor(
    private employeesService: EmployeesService,
    private zone: NgZone,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadInitialData();
  }

  /* =========================
     LOAD
  ========================= */

  loadInitialData(): void {
    this.loading = true;
    this.error = '';

    forkJoin({
      employees: this.employeesService.getEmployees(this.filters),
      summary: this.employeesService.getSummary(),
    }).subscribe({
      next: (response: {
        employees: Employee[];
        summary: EmployeeSummary;
      }) => {
        this.zone.run(() => {
          this.employees = response.employees;
          this.summary = response.summary;
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudieron cargar los empleados.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  loadEmployees(): void {
    this.loading = true;
    this.error = '';

    this.employeesService.getEmployees(this.filters).subscribe({
      next: (employees: Employee[]) => {
        this.zone.run(() => {
          this.employees = employees;
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudieron cargar los empleados.';
          this.loading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  loadSummary(): void {
    this.employeesService.getSummary().subscribe({
      next: (summary: EmployeeSummary) => {
        this.zone.run(() => {
          this.summary = summary;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        console.error(error);
      },
    });
  }

  reload(): void {
    this.loadInitialData();
  }

  /* =========================
     FILTERS
  ========================= */

  applyFilters(): void {
    this.loadEmployees();
  }

  clearFilters(): void {
    this.filters = {
      search: '',
      status: '',
      area: '',
      contract_type: '',
      active: '',
    };

    this.loadEmployees();
  }

  /* =========================
     FORM
  ========================= */

  openCreateForm(): void {
    this.editingEmployee = null;
    this.employeeForm = this.getEmptyForm();
    this.formError = '';
    this.showForm = true;
  }

  openEditForm(employee: Employee): void {
    this.editingEmployee = employee;
    this.employeeForm = {
      first_name: employee.first_name || '',
      last_name: employee.last_name || '',

      document_number: employee.document_number || '',
      phone: employee.phone || '',
      email: employee.email || '',

      position: employee.position || '',
      area: employee.area || 'general',
      status: employee.status || 'active',
      contract_type: employee.contract_type || 'full_time',

      hire_date: employee.hire_date || null,
      termination_date: employee.termination_date || null,

      base_salary: employee.base_salary || 0,
      hourly_cost: employee.hourly_cost || 0,

      emergency_contact_name: employee.emergency_contact_name || '',
      emergency_contact_phone: employee.emergency_contact_phone || '',

      notes: employee.notes || '',
      active: employee.active,
    };

    this.formError = '';
    this.showForm = true;
  }

  closeForm(): void {
    this.showForm = false;
    this.saving = false;
    this.formError = '';
    this.editingEmployee = null;
    this.employeeForm = this.getEmptyForm();
  }

  saveEmployee(): void {
    this.formError = '';

    if (!this.validateForm()) {
      return;
    }

    this.saving = true;

    const payload = this.buildPayload();

    if (this.editingEmployee) {
      this.updateEmployee(this.editingEmployee.id, payload);
      return;
    }

    this.createEmployee(payload);
  }

  private createEmployee(payload: EmployeeCreatePayload): void {
    this.employeesService.createEmployee(payload).subscribe({
      next: () => {
        this.zone.run(() => {
          this.closeForm();
          this.loadInitialData();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.formError = this.getApiErrorMessage(
            error,
            'No se pudo crear el empleado.',
          );
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  private updateEmployee(
    id: number,
    payload: Partial<EmployeeCreatePayload>,
  ): void {
    this.employeesService.updateEmployee(id, payload).subscribe({
      next: () => {
        this.zone.run(() => {
          this.closeForm();
          this.loadInitialData();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.formError = this.getApiErrorMessage(
            error,
            'No se pudo actualizar el empleado.',
          );
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  private validateForm(): boolean {
    const firstName = String(this.employeeForm.first_name ?? '').trim();

    if (!firstName) {
      this.formError = 'El nombre es obligatorio.';
      return false;
    }

    const baseSalary = Number(this.employeeForm.base_salary || 0);
    const hourlyCost = Number(this.employeeForm.hourly_cost || 0);

    if (baseSalary < 0) {
      this.formError = 'El sueldo base no puede ser negativo.';
      return false;
    }

    if (hourlyCost < 0) {
      this.formError = 'El costo por hora no puede ser negativo.';
      return false;
    }

    if (
      this.employeeForm.termination_date &&
      this.employeeForm.hire_date &&
      this.employeeForm.termination_date < this.employeeForm.hire_date
    ) {
      this.formError = 'La fecha de egreso no puede ser anterior a la fecha de ingreso.';
      return false;
    }

    return true;
  }

  private buildPayload(): EmployeeCreatePayload {
    return {
      first_name: String(this.employeeForm.first_name ?? '').trim(),
      last_name: String(this.employeeForm.last_name ?? '').trim(),

      document_number: String(this.employeeForm.document_number ?? '').trim(),
      phone: String(this.employeeForm.phone ?? '').trim(),
      email: String(this.employeeForm.email ?? '').trim(),

      position: String(this.employeeForm.position ?? '').trim(),
      area: this.employeeForm.area,
      status: this.employeeForm.status,
      contract_type: this.employeeForm.contract_type,

      hire_date: this.employeeForm.hire_date || null,
      termination_date: this.employeeForm.termination_date || null,

      base_salary: Number(this.employeeForm.base_salary || 0),
      hourly_cost: Number(this.employeeForm.hourly_cost || 0),

      emergency_contact_name: String(this.employeeForm.emergency_contact_name ?? '').trim(),
      emergency_contact_phone: String(this.employeeForm.emergency_contact_phone ?? '').trim(),

      notes: String(this.employeeForm.notes ?? '').trim(),
      active: this.employeeForm.active,
    };
  }

  private getEmptyForm(): EmployeeForm {
    return {
      first_name: '',
      last_name: '',

      document_number: '',
      phone: '',
      email: '',

      position: '',
      area: 'general',
      status: 'active',
      contract_type: 'full_time',

      hire_date: null,
      termination_date: null,

      base_salary: 0,
      hourly_cost: 0,

      emergency_contact_name: '',
      emergency_contact_phone: '',

      notes: '',
      active: true,
    };
  }

  /* =========================
     ACTIONS
  ========================= */

  activateEmployee(employee: Employee): void {
    this.employeesService.activateEmployee(employee.id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadInitialData();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudo activar el empleado.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  deactivateEmployee(employee: Employee): void {
    const confirmed = window.confirm(
      `¿Desactivar a ${employee.display_name}?`,
    );

    if (!confirmed) {
      return;
    }

    this.employeesService.deactivateEmployee(employee.id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadInitialData();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudo desactivar el empleado.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  markOnLeave(employee: Employee): void {
    this.employeesService.markOnLeave(employee.id).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadInitialData();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudo marcar la licencia.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  markResigned(employee: Employee): void {
    const terminationDate = window.prompt(
      `Fecha de egreso de ${employee.display_name} en formato YYYY-MM-DD. Podés dejarlo vacío.`,
      this.getTodayValue(),
    );

    if (terminationDate === null) {
      return;
    }

    this.employeesService.markResigned(
      employee.id,
      terminationDate || null,
    ).subscribe({
      next: () => {
        this.zone.run(() => {
          this.loadInitialData();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.error = 'No se pudo marcar la renuncia.';
          this.cdr.detectChanges();
        });
      },
    });
  }

  /* =========================
     GETTERS
  ========================= */

  get activeEmployees(): Employee[] {
    return this.employees.filter(
      (employee: Employee) => employee.is_active_employee,
    );
  }

  get inactiveEmployees(): Employee[] {
    return this.employees.filter(
      (employee: Employee) => !employee.is_active_employee,
    );
  }

  get monthlyPayrollNumber(): number {
    return Number(this.summary.monthly_payroll || 0);
  }

  get averageSalary(): number {
    if (!this.summary.active) {
      return 0;
    }

    return this.monthlyPayrollNumber / this.summary.active;
  }

  /* =========================
     LABELS
  ========================= */

  getStatusLabel(status: EmployeeStatus): string {
    const labels: Record<EmployeeStatus, string> = {
      active: 'Activo',
      inactive: 'Inactivo',
      on_leave: 'Licencia',
      fired: 'Despedido',
      resigned: 'Renunció',
    };

    return labels[status];
  }

  getAreaLabel(area: EmployeeArea): string {
    const labels: Record<EmployeeArea, string> = {
      production: 'Producción',
      admin: 'Administración',
      commercial: 'Comercial',
      finance: 'Finanzas',
      logistics: 'Logística',
      maintenance: 'Mantenimiento',
      general: 'General',
    };

    return labels[area];
  }

  getContractTypeLabel(contractType: EmployeeContractType): string {
    const labels: Record<EmployeeContractType, string> = {
      full_time: 'Tiempo completo',
      part_time: 'Medio tiempo',
      hourly: 'Por hora',
      temporary: 'Temporal',
      contractor: 'Contratista',
      other: 'Otro',
    };

    return labels[contractType];
  }

  getStatusClass(status: EmployeeStatus): string {
    return `status-${status}`;
  }

  getAreaClass(area: EmployeeArea): string {
    return `area-${area}`;
  }

  getInitials(employee: Employee): string {
    const first = employee.first_name?.charAt(0) || '';
    const last = employee.last_name?.charAt(0) || '';

    const initials = `${first}${last}`.trim();

    return initials || 'E';
  }

  /* =========================
     FORMATTERS
  ========================= */

  formatMoney(value: number | string | null | undefined): string {
    const numberValue = Number(value ?? 0);

    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(numberValue);
  }

  formatDate(value: string | null | undefined): string {
    if (!value) {
      return '-';
    }

    const date = new Date(`${value}T00:00:00`);

    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }

  /* =========================
     TRACK BY
  ========================= */

  trackEmployee(index: number, employee: Employee): number {
    return employee.id;
  }

  /* =========================
     HELPERS
  ========================= */

  private getEmptySummary(): EmployeeSummary {
    return {
      total: 0,
      active: 0,
      inactive: 0,
      on_leave: 0,
      monthly_payroll: '0',
      hourly_cost_total: '0',
      by_area: [],
      by_status: [],
    };
  }

  private getTodayValue(): string {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private getApiErrorMessage(
    error: HttpErrorResponse,
    fallback: string,
  ): string {
    if (typeof error.error === 'string') {
      return error.error;
    }

    if (error.error?.detail) {
      return String(error.error.detail);
    }

    if (error.error?.non_field_errors) {
      return String(error.error.non_field_errors);
    }

    if (error.error && typeof error.error === 'object') {
      const firstKey = Object.keys(error.error)[0];

      if (firstKey) {
        return `${firstKey}: ${String(error.error[firstKey])}`;
      }
    }

    return fallback;
  }
}