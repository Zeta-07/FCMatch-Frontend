import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { chevronBackOutline, chevronForwardOutline } from 'ionicons/icons';

/**
 * Paginación común de las listas de torneos. El tamaño de página se fija en
 * cuatro elementos y los controles se ocultan cuando no hay más páginas.
 */
@Component({
  selector: 'fc-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonButton, IonIcon],
  template: `@if (pageCount() > 1) {
    <nav class="pagination" [attr.aria-label]="'Paginación de ' + label()">
      <p class="pagination-range" aria-live="polite">
        Mostrando {{ from() }}–{{ to() }} de {{ total() }}
      </p>
      <div class="pagination-controls">
        <ion-button
          fill="clear"
          [disabled]="safePage() <= 1"
          (click)="previous()"
          aria-label="Página anterior"
        >
          <ion-icon slot="start" [icon]="backIcon" aria-hidden="true" />Anterior
        </ion-button>
        <span class="pagination-page">Página {{ safePage() }} de {{ pageCount() }}</span>
        <ion-button
          fill="clear"
          [disabled]="safePage() >= pageCount()"
          (click)="next()"
          aria-label="Página siguiente"
        >
          Siguiente<ion-icon slot="end" [icon]="nextIcon" aria-hidden="true" />
        </ion-button>
      </div>
    </nav>
  }`,
  styles: `
    :host {
      display: block;
    }
    .pagination {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.5rem 1rem;
      margin-block-start: 1rem;
      padding-block-start: 1rem;
      border-block-start: 1px solid var(--border-subtle);
    }
    .pagination-range,
    .pagination-page {
      margin: 0;
      color: var(--text-secondary);
      font-size: 0.85rem;
      font-variant-numeric: tabular-nums;
    }
    .pagination-page {
      font-weight: 750;
      white-space: nowrap;
    }
    .pagination-controls {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.25rem 0.75rem;
    }
    ion-button {
      min-height: 44px;
      margin: 0;
    }
    ion-button::part(native) {
      min-height: 44px;
      white-space: normal;
    }
    ion-button::part(native):focus-visible {
      outline: 3px solid var(--focus-color);
      outline-offset: 3px;
    }
    @media (width <= 480px) {
      .pagination,
      .pagination-controls {
        align-items: stretch;
        flex-direction: column;
      }
      .pagination-page {
        text-align: center;
      }
    }
  `,
})
export class Pagination {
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
  previous() {
    if (this.safePage() > 1) this.pageChange.emit(this.safePage() - 1);
  }
  next() {
    if (this.safePage() < this.pageCount()) this.pageChange.emit(this.safePage() + 1);
  }
}
