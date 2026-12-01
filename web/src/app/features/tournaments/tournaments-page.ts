import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonList } from '@ionic/angular/ion-list';
import { IonItem } from '@ionic/angular/ion-item';
import type { TournamentDetail } from '../../core/api/types.gen';
import { PageFrame } from '../../shared/identity/page-frame';
import { Feedback } from '../../shared/identity/feedback';
import { TextField } from '../../shared/identity/text-field';
import { TournamentPageBase } from './tournament-page-base';
import { formatLabel, statusLabel, validTournamentCode } from './tournament-labels';

@Component({
  selector: 'app-tournaments-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageFrame, Feedback, TextField, IonButton, IonList, IonItem, RouterLink],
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
          helper="32 caracteres. Abrir el enlace no te inscribe automáticamente."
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
                    {{ item.participantCount }} /
                    {{ item.maxParticipants ?? 'sin definir' }} participantes
                  </p>
                </div>
                <ion-button fill="outline" [routerLink]="['/torneos', item.id]"
                  >Ver torneo</ion-button
                >
              </div></ion-item
            >
          }
        </ion-list>
        @if (!busy() && !error() && !items().length) {
          <p role="status">
            Todavía no tienes torneos. Crea uno o consulta un código para participar.
          </p>
        }
        @if (items().length < total()) {
          <div class="actions">
            <ion-button fill="outline" (click)="more()" [disabled]="busy()"
              >Cargar más torneos</ion-button
            >
          </div>
        }
      </section></fc-page-frame
    >
  }`,
})
export class TournamentsPage extends TournamentPageBase {
  private readonly router = inject(Router);
  readonly items = signal<TournamentDetail[]>([]);
  readonly total = signal(0);
  readonly code = signal('');
  readonly codeError = signal('');
  private page = 0;
  readonly status = statusLabel;
  readonly format = formatLabel;
  protected reset() {
    this.items.set([]);
    this.total.set(0);
    this.page = 0;
    this.code.set('');
    this.codeError.set('');
  }
  async load() {
    await this.run(async (valid) => {
      const result = await this.api.list();
      if (valid()) {
        this.items.set(result.items);
        this.total.set(result.total);
        this.page = result.page;
      }
    });
  }
  async more() {
    await this.run(async (valid) => {
      const result = await this.api.list(this.page + 1);
      if (valid()) {
        this.items.update((items) => [...items, ...result.items]);
        this.total.set(result.total);
        this.page = result.page;
      }
    });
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
