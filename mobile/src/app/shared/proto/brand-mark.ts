import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'fc-brand',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="brand">
    <img
      class="brand-logo logo-light"
      src="assets/branding/Logo.png"
      alt="FCMatch"
      width="2752"
      height="1536"
    />
    <img
      class="brand-logo logo-dark"
      src="assets/branding/Logo-modo-oscuro.png"
      alt="FCMatch"
      width="2752"
      height="1536"
    />
  </span>`,
})
export class BrandMark {}
