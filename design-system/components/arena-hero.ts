import { Component } from '@angular/core';
import { BrandLogo } from './brand-logo';

@Component({
  selector: 'fc-arena-hero',
  imports: [BrandLogo],
  template: `<section class="arena-hero" aria-label="FC Mobile, tu competición">
    <h2 class="arena-display">La competición <br />empieza <br />contigo.</h2>
    <p>Organiza y juega tus torneos de FC Mobile.</p>
    <svg class="arena-pitch" viewBox="0 0 680 420" fill="none" aria-hidden="true">
      <path
        d="M20 20h640v380H20zM340 20v380M20 100h100v220H20M660 100H560v220h100M20 160h45v100H20M660 160h-45v100h45"
        stroke="currentColor"
      />
      <circle cx="340" cy="210" r="66" stroke="currentColor" />
    </svg>
    <fc-brand-logo class="hero-mark" [onDark]="true" [decorative]="true" />
    <p class="hero-caption">Tu club. Tu competición.</p>
  </section>`,
})
export class ArenaHero {}
