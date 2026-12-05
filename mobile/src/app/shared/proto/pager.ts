import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { chevronBackOutline, chevronForwardOutline } from 'ionicons/icons';

@Component({
  selector: 'fc-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonButton, IonIcon],
  template: `@if (pageCount() > 1) {
    <nav class="pager" [attr.aria-label]="'Paginación de ' + label()">
      <p class="pager-range" aria-live="polite">
        Mostrando {{ from() }}–{{ to() }} de {{ total() }}
      </p>
      <div class="pager-controls">
        <ion-button
          fill="clear"
          class="pager-button"
          [disabled]="safePage() <= 1"
          (click)="previous()"
          aria-label="Página anterior"
        >
          <ion-icon slot="icon-only" [icon]="backIcon" aria-hidden="true" />
        </ion-button>
        <span class="pager-page">{{ safePage() }} / {{ pageCount() }}</span>
        <ion-button
          fill="clear"
          class="pager-button"
          [disabled]="safePage() >= pageCount()"
          (click)="next()"
          aria-label="Página siguiente"
        >
          <ion-icon slot="icon-only" [icon]="nextIcon" aria-hidden="true" />
        </ion-button>
      </div>
    </nav>
  }`,
})
export class Pager {
  readonly page = input.required<number>();
  readonly total = input.required<number>();
  readonly pageSize = input(4);
  readonly label = input('elementos');
  readonly pageChange = output<number>();
  readonly backIcon = chevronBackOutline;
  readonly nextIcon = chevronForwardOutline;
  readonly pageCount = computed(() =>
    Math.max(1, Math.ceil(this.total() / Math.max(1, this.pageSize()))),
  );
  readonly safePage = computed(() => Math.min(Math.max(1, this.page()), this.pageCount()));
  readonly from = computed(() => (this.total() ? (this.safePage() - 1) * this.pageSize() + 1 : 0));
  readonly to = computed(() => Math.min(this.safePage() * this.pageSize(), this.total()));

  previous(): void {
    if (this.safePage() > 1) this.pageChange.emit(this.safePage() - 1);
  }

  next(): void {
    if (this.safePage() < this.pageCount()) this.pageChange.emit(this.safePage() + 1);
  }
}
