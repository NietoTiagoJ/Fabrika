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
  EmployeeEvent,
  EmployeeEventPayload,
  EmployeeEventType,
  EmployeeFilters,
  EmployeeOptions,
  EmployeeStatus,
  EmployeeSummary,
  EmployeesService,
} from '../../core/services/employees.service';

type EmployeeDrawer = 'none' | 'employee' | 'event' | 'detail';
type DrawerMode = 'create' | 'edit';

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

interface EventForm {
  event_type: EmployeeEventType;
  title: string;
  description: string;
  event_date: string;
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
  selectedEmployee: Employee | null = null;
  selectedEmployeeEvents: EmployeeEvent[] = [];

  summary: EmployeeSummary = this.getEmptySummary();
  options: EmployeeOptions = this.getFallbackOptions();

  loading = false;
  loadingEvents = false;
  saving = false;
  error = '';
  formError = '';

  activeDrawer: EmployeeDrawer = 'none';
  drawerMode: DrawerMode = 'create';

  editingEmployee: Employee | null = null;
  employeeForm: EmployeeForm = this.getEmptyForm();
  eventForm: EventForm = this.getEmptyEventForm();

  filters: EmployeeFilters = {
    search: '',
    status: '',
    area: '',
    contract_type: '',
    active: '',
    ordering: '-created_at',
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
    this.cdr.detectChanges();

    forkJoin({
      employees: this.employeesService.getEmployees(this.filters),
      summary: this.employeesService.getSummary(this.filters),
      options: this.employeesService.getOptions(),
    }).subscribe({
      next: (response) => {
        this.zone.run(() => {
          this.employees = response.employees;
          this.summary = response.summary;
          this.options = response.options;
          this.ensureSelectedEmployee();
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
    this.cdr.detectChanges();

    forkJoin({
      employees: this.employeesService.getEmployees(this.filters),
      summary: this.employeesService.getSummary(this.filters),
    }).subscribe({
      next: (response) => {
        this.zone.run(() => {
          this.employees = response.employees;
          this.summary = response.summary;
          this.ensureSelectedEmployee();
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

  reload(): void {
    this.loadInitialData();
  }

  private ensureSelectedEmployee(): void {
    if (!this.employees.length) {
      this.selectedEmployee = null;
      this.selectedEmployeeEvents = [];
      return;
    }

    const stillExists = this.selectedEmployee
      ? this.employees.find((employee) => employee.id === this.selectedEmployee?.id)
      : null;

    this.selectedEmployee = stillExists || this.employees[0];
    this.loadEmployeeEvents(this.selectedEmployee.id, false);
  }

  selectEmployee(employee: Employee): void {
    this.selectedEmployee = employee;
    this.loadEmployeeEvents(employee.id);
  }

  openDetailDrawer(employee: Employee): void {
    this.selectedEmployee = employee;
    this.loadEmployeeEvents(employee.id);
    this.formError = '';
    this.activeDrawer = 'detail';
  }

  loadEmployeeEvents(employeeId: number, showLoading = true): void {
    this.loadingEvents = showLoading;

    this.employeesService.getEmployeeEvents(employeeId).subscribe({
      next: (events: EmployeeEvent[]) => {
        this.zone.run(() => {
          this.selectedEmployeeEvents = events;
          this.loadingEvents = false;
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.selectedEmployeeEvents = [];
          this.loadingEvents = false;
          this.cdr.detectChanges();
        });
      },
    });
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
      ordering: '-created_at',
    };

    this.loadEmployees();
  }

  /* =========================
     DRAWERS
  ========================= */

  openCreateForm(): void {
    this.drawerMode = 'create';
    this.editingEmployee = null;
    this.employeeForm = this.getEmptyForm();
    this.formError = '';
    this.activeDrawer = 'employee';
  }

  openEditForm(employee: Employee): void {
    this.drawerMode = 'edit';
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
    this.activeDrawer = 'employee';
  }

  openEventDrawer(employee?: Employee): void {
    const target = employee || this.selectedEmployee;

    if (!target) {
      this.error = 'Seleccioná un empleado para agregar un evento.';
      return;
    }

    this.selectedEmployee = target;
    this.eventForm = this.getEmptyEventForm();
    this.formError = '';
    this.activeDrawer = 'event';
  }

  closeDrawer(): void {
    this.activeDrawer = 'none';
    this.saving = false;
    this.formError = '';
    this.editingEmployee = null;
    this.employeeForm = this.getEmptyForm();
    this.eventForm = this.getEmptyEventForm();
  }

  get drawerTitle(): string {
    if (this.activeDrawer === 'detail') {
      return this.selectedEmployee?.display_name || 'Detalle del empleado';
    }

    if (this.activeDrawer === 'event') {
      return 'Agregar evento';
    }

    return this.drawerMode === 'edit' ? 'Editar empleado' : 'Nuevo empleado';
  }

  get drawerSubtitle(): string {
    if (this.activeDrawer === 'detail') {
      return 'Ficha operativa, costos, contacto, estado y eventos recientes.';
    }

    if (this.activeDrawer === 'event') {
      return 'Registrá una nota, licencia, incidente, capacitación o cambio interno.';
    }

    return 'Datos personales, laborales y costos para producción, finanzas y reportes.';
  }

  /* =========================
     SAVE EMPLOYEE
  ========================= */

  saveEmployee(): void {
    this.formError = '';

    if (!this.validateForm()) {
      this.cdr.detectChanges();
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
      next: (created: Employee) => {
        this.zone.run(() => {
          this.selectedEmployee = created;
          this.closeDrawer();
          this.loadInitialData();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.formError = this.getApiErrorMessage(error, 'No se pudo crear el empleado.');
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  private updateEmployee(id: number, payload: Partial<EmployeeCreatePayload>): void {
    this.employeesService.updateEmployee(id, payload).subscribe({
      next: (updated: Employee) => {
        this.zone.run(() => {
          this.selectedEmployee = updated;
          this.closeDrawer();
          this.loadInitialData();
          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.formError = this.getApiErrorMessage(error, 'No se pudo actualizar el empleado.');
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

    if (Number.isNaN(baseSalary) || baseSalary < 0) {
      this.formError = 'El sueldo base no puede ser negativo.';
      return false;
    }

    if (Number.isNaN(hourlyCost) || hourlyCost < 0) {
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

  /* =========================
     SAVE EVENT
  ========================= */

  saveEvent(): void {
    if (!this.selectedEmployee) {
      this.formError = 'Seleccioná un empleado.';
      return;
    }

    if (!String(this.eventForm.title || '').trim()) {
      this.formError = 'El título del evento es obligatorio.';
      return;
    }

    this.saving = true;

    const payload: EmployeeEventPayload = {
      event_type: this.eventForm.event_type,
      title: String(this.eventForm.title || '').trim(),
      description: String(this.eventForm.description || '').trim(),
      event_date: this.eventForm.event_date || this.getTodayValue(),
    };

    this.employeesService.createEmployeeEvent(this.selectedEmployee.id, payload).subscribe({
      next: () => {
        this.zone.run(() => {
          const selectedId = this.selectedEmployee?.id;
          this.closeDrawer();

          if (selectedId) {
            this.loadEmployeeEvents(selectedId);
          }

          this.cdr.detectChanges();
        });
      },
      error: (error: HttpErrorResponse) => {
        this.zone.run(() => {
          console.error(error);
          this.formError = this.getApiErrorMessage(error, 'No se pudo crear el evento.');
          this.saving = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  /* =========================
     ACTIONS
  ========================= */

  activateEmployee(employee: Employee): void {
    this.employeesService.activateEmployee(employee.id).subscribe({
      next: (updated: Employee) => this.afterEmployeeAction(updated),
      error: (error: HttpErrorResponse) => this.handleActionError(error, 'No se pudo activar el empleado.'),
    });
  }

  deactivateEmployee(employee: Employee): void {
    const confirmed = window.confirm(`¿Desactivar a ${employee.display_name}?`);

    if (!confirmed) {
      return;
    }

    this.employeesService.deactivateEmployee(employee.id).subscribe({
      next: (updated: Employee) => this.afterEmployeeAction(updated),
      error: (error: HttpErrorResponse) => this.handleActionError(error, 'No se pudo desactivar el empleado.'),
    });
  }

  markOnLeave(employee: Employee): void {
    this.employeesService.markOnLeave(employee.id).subscribe({
      next: (updated: Employee) => this.afterEmployeeAction(updated),
      error: (error: HttpErrorResponse) => this.handleActionError(error, 'No se pudo marcar la licencia.'),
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

    this.employeesService.markResigned(employee.id, terminationDate || null).subscribe({
      next: (updated: Employee) => this.afterEmployeeAction(updated),
      error: (error: HttpErrorResponse) => this.handleActionError(error, 'No se pudo marcar la renuncia.'),
    });
  }

  markFired(employee: Employee): void {
    const terminationDate = window.prompt(
      `Fecha de egreso de ${employee.display_name} en formato YYYY-MM-DD. Podés dejarlo vacío.`,
      this.getTodayValue(),
    );

    if (terminationDate === null) {
      return;
    }

    this.employeesService.markFired(employee.id, terminationDate || null).subscribe({
      next: (updated: Employee) => this.afterEmployeeAction(updated),
      error: (error: HttpErrorResponse) => this.handleActionError(error, 'No se pudo marcar el despido.'),
    });
  }

  private afterEmployeeAction(updated: Employee): void {
    this.zone.run(() => {
      this.selectedEmployee = updated;
      this.loadInitialData();
      this.cdr.detectChanges();
    });
  }

  private handleActionError(error: HttpErrorResponse, message: string): void {
    this.zone.run(() => {
      console.error(error);
      this.error = message;
      this.cdr.detectChanges();
    });
  }

  /* =========================
     GETTERS
  ========================= */

  get activeEmployeesCount(): number {
    return this.summary.active || 0;
  }

  get inactiveEmployeesCount(): number {
    return this.summary.inactive + this.summary.fired + this.summary.resigned;
  }

  get monthlyPayrollNumber(): number {
    return Number(this.summary.monthly_payroll || 0);
  }

  get averageSalary(): number {
    return Number(this.summary.average_salary || 0);
  }

  get selectedEventsPreview(): EmployeeEvent[] {
    return this.selectedEmployeeEvents.slice(0, 6);
  }

  /* =========================
     LABELS
  ========================= */

  getStatusLabel(status: EmployeeStatus): string {
    return this.options.statuses.find((item) => item.value === status)?.label || status;
  }

  getAreaLabel(area: EmployeeArea): string {
    return this.options.areas.find((item) => item.value === area)?.label || area;
  }

  getContractTypeLabel(contractType: EmployeeContractType): string {
    return this.options.contract_types.find((item) => item.value === contractType)?.label || contractType;
  }

  getEventTypeLabel(eventType: EmployeeEventType): string {
    return this.options.event_types.find((item) => item.value === eventType)?.label || eventType;
  }

  getStatusClass(status: EmployeeStatus): string {
    return `status-${status}`;
  }

  getAreaClass(area: EmployeeArea): string {
    return `area-${area}`;
  }

  getInitials(employee: Employee | null): string {
    if (!employee) return 'E';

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

  trackEvent(index: number, event: EmployeeEvent): number {
    return event.id;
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
      fired: 0,
      resigned: 0,
      monthly_payroll: '0',
      hourly_cost_total: '0',
      average_salary: '0',
      by_area: [],
      by_status: [],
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

  private getEmptyEventForm(): EventForm {
    return {
      event_type: 'note',
      title: '',
      description: '',
      event_date: this.getTodayValue(),
    };
  }

  private getTodayValue(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private getApiErrorMessage(error: HttpErrorResponse, fallback: string): string {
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

  private getFallbackOptions(): EmployeeOptions {
    return {
      statuses: [
        { value: 'active', label: 'Activo' },
        { value: 'inactive', label: 'Inactivo' },
        { value: 'on_leave', label: 'Licencia' },
        { value: 'fired', label: 'Despedido' },
        { value: 'resigned', label: 'Renunció' },
      ],
      areas: [
        { value: 'production', label: 'Producción' },
        { value: 'admin', label: 'Administración' },
        { value: 'commercial', label: 'Comercial' },
        { value: 'finance', label: 'Finanzas' },
        { value: 'logistics', label: 'Logística' },
        { value: 'maintenance', label: 'Mantenimiento' },
        { value: 'general', label: 'General' },
      ],
      contract_types: [
        { value: 'full_time', label: 'Tiempo completo' },
        { value: 'part_time', label: 'Medio tiempo' },
        { value: 'hourly', label: 'Por hora' },
        { value: 'temporary', label: 'Temporal' },
        { value: 'contractor', label: 'Contratista' },
        { value: 'other', label: 'Otro' },
      ],
      event_types: [
        { value: 'note', label: 'Nota' },
        { value: 'created', label: 'Alta' },
        { value: 'status_change', label: 'Cambio de estado' },
        { value: 'area_change', label: 'Cambio de área' },
        { value: 'salary_change', label: 'Ajuste de sueldo' },
        { value: 'training', label: 'Capacitación' },
        { value: 'incident', label: 'Incidente' },
        { value: 'leave', label: 'Licencia' },
        { value: 'termination', label: 'Egreso' },
        { value: 'other', label: 'Otro' },
      ],
    };
  }
}
