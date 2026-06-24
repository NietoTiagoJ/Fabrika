import { Component, Input } from '@angular/core';
import { CommonModule, Location } from '@angular/common';

@Component({
  selector: 'app-form-layout',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './form-layout.html',
  styleUrl: './form-layout.scss'
})
export class FormLayout {

  @Input() title = '';
  @Input() subtitle = '';
  @Input() backLabel = '';

  constructor(
    private location: Location
  ) {}

  goBack(): void {
    this.location.back();
  }

}