import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonList } from '@ionic/angular/ion-list';
import { IonItem } from '@ionic/angular/ion-item';
import type { TournamentDetail } from '../../core/api/types.gen';
import { PageFrame } from '../../shared/identity/page-frame';
import { Feedback } from '../../shared/identity/feedback';
import { TextField } from '../../shared/identity/text-field';
import { Pagination } from '../../shared/design/pagination';
import { PaginationState } from '../../shared/design/pagination-state';
import { TournamentPageBase } from './tournament-page-base';
import { formatLabel, statusLabel, validTournamentCode } from './tournament-labels';

const PAGE_SIZE = 4;

@Component({
  selector: 'app-tournaments-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageFrame, Feedback, TextField, Pagination, IonButton, IonList, IonItem, RouterLink],
  styleUrl: './tournaments-page.scss',
  template: `@if (visible()) {
    <fc-page-frame
      ><header class="tournament-heading">
        <div>
          <h1 class="arena-display">Tu próxima competición.</h1>
          <p>Organiza y consulta tus torneos de FC Mobile.</p>
        </div>
        <ion-button routerLink="/torneos/crear">Crear torneo</ion-button>
      </header>
      <section class="arena-panel" aria-labelledby="join-heading">
        <h2 id="join-heading">Unirse por código</h2>
        <fc-text-field
          label="Código del torneo"
          [(value)]="code"
          helper="Escribe el código de 32 caracteres que te compartieron."
          [disabled]="busy()"
        />
        <div class="actions">
          <ion-button fill="outline" (click)="openCode()" [disabled]="busy()"
            >Consultar torneo</ion-button
          >
        </div>
        <fc-feedback [error]="codeError()" />
      </section>
      <section class="arena-panel" aria-labelledby="tournaments-heading">
        <div class="tournament-heading">
          <h2 id="tournaments-heading">Mis torneos</h2>
          <ion-button fill="outline" (click)="load()" [disabled]="busy()">Actualizar</ion-button>
        </div>
        <fc-feedback [busy]="busy()" [error]="error()" />
        @if (error()) {
          <ion-button fill="outline" (click)="load()" [disabled]="busy()">Reintentar</ion-button>
        }
        <ion-list aria-label="Mis torneos" [attr.aria-busy]="busy()">
          @for (item of items(); track item.id) {
            <ion-item lines="none"
              ><div class="tournament-row">
                <div class="tournament-copy">
                  <h3>{{ item.name || 'Torneo sin nombre' }}</h3>
                  <p>{{ status(item.status) }} · {{ format(item.format) }}</p>
                  <p>
                    {{ item.participantCount }} de
                    {{ item.maxParticipants ?? 'participantes sin definir' }}
                  </p>
                </div>
                <ion-button fill="outline" [routerLink]="['/torneos', item.id]"
                  >Ver torneo</ion-button
                >
              </div></ion-item
            >
          }
        </ion-list>
        <fc-pagination
          [page]="page()"
          [total]="total()"
          [pageSize]="pageSize"
          label="torneos"
          (pageChange)="goToPage($event)"
        />
        @if (!busy() && !error() && !items().length) {
          <p role="status">
            Todavía no tienes torneos. Crea uno o consulta un código para participar.
          </p>
        }
      </section></fc-page-frame
    >
  }`,
})
export class TournamentsPage extends TournamentPageBase {
  private readonly router = inject(Router);
  private readonly pagination = inject(PaginationState);
  readonly pageSize = PAGE_SIZE;
  readonly items = signal<TournamentDetail[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly code = signal('');
  readonly codeError = signal('');
  readonly status = statusLabel;
  readonly format = formatLabel;
  override ionViewWillEnter() {
    this.page.set(this.pagination.get('tournaments'));
    super.ionViewWillEnter();
  }
  override ionViewWillLeave() {
    this.pagination.set('tournaments', this.page());
    super.ionViewWillLeave();
  }
  protected reset() {
    this.items.set([]);
    this.total.set(0);
    this.page.set(1);
    this.code.set('');
    this.codeError.set('');
  }
  async load(page = this.page()) {
    await this.run(async (valid) => {
      let result = await this.api.list(page, PAGE_SIZE);
      if (!valid()) return;
      if (!result.items.length && result.total > 0 && page > 1) {
        const last = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
        result = await this.api.list(last, PAGE_SIZE);
        if (!valid()) return;
      }
      this.items.set(result.items);
      this.total.set(result.total);
      this.page.set(result.page);
      this.pagination.set('tournaments', result.page);
    });
  }
  goToPage(page: number) {
    if (this.busy() || page === this.page() || page < 1) return;
    this.page.set(page);
    this.pagination.set('tournaments', page);
    void this.load(page);
  }
  openCode() {
    const code = this.code().trim();
    this.codeError.set('');
    if (!validTournamentCode(code)) {
      this.codeError.set(
        'Introduce un código válido de 32 caracteres: letras, números, guion o guion bajo.',
      );
      return;
    }
    void this.router.navigate(['/join', code]);
  }
}
