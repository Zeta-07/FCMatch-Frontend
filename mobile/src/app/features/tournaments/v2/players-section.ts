import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import type { OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFooter } from '@ionic/angular/ion-footer';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonModal } from '@ionic/angular/ion-modal';
import { IonTextarea } from '@ionic/angular/ion-textarea';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { ActionSheetController } from '@ionic/angular/action-sheet-controller';
import {
  alertCircleOutline,
  closeOutline,
  ellipsisHorizontal,
  logOutOutline,
  peopleOutline,
  personOutline,
  shieldOutline,
  trashOutline,
} from 'ionicons/icons';
import { Player, PrototypeRole } from '../../../core/proto/models';
import type { TournamentVM } from '../../../core/tournaments/tournaments-store';
import { PrototypeStore } from '../../../core/tournaments/tournaments-store';
import { playerFlag, playerFlagTone } from '../../../core/proto/selectors';
import { UiService } from '../../../core/proto/ui';
import { TournamentProfileReturn } from '../../../shared/identity/search-return';
import { Avatar } from '../../../shared/proto/avatar';
import { Pager } from '../../../shared/proto/pager';

function normalizeExplanation(value: string): string {
  return value
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

@Component({
  selector: 'fc-players-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonFooter,
    IonHeader,
    IonIcon,
    IonModal,
    IonTextarea,
    IonTitle,
    IonToolbar,
    Avatar,
    Pager,
  ],
  template: `
    <ul class="player-list">
      @for (member of visible(); track member.id) {
        <li class="player-row">
          <fc-avatar [player]="member" size="md" />
          <div class="player-row__body">
            <span class="player-row__name">
              {{ member.username }}
              @if (flag(member); as label) {
                <span [class]="'player-flag tone-' + flagTone(member)">{{ label }}</span>
              }
              @if (member.id === sessionPlayerId()) {
                <span class="me-tag">Tú</span>
              }
            </span>
            <span class="player-row__meta">
              <span class="player-row__role">{{ roleLabel(member) }}</span>
              · {{ recordLabel(member) }}
            </span>
          </div>
          <span class="player-row__action">
            <ion-button
              fill="clear"
              (click)="openActions(member)"
              [attr.aria-label]="'Acciones para ' + member.username"
            >
              <ion-icon slot="icon-only" [icon]="more" aria-hidden="true" />
            </ion-button>
          </span>
        </li>
      } @empty {
        <li class="match-empty">
          <ion-icon [icon]="person" aria-hidden="true" />
          Aún no hay jugadores.
        </li>
      }
    </ul>

    <fc-pager
      [page]="page()"
      [total]="sorted().length"
      label="jugadores"
      (pageChange)="page.set($event)"
    />

    <ion-modal [isOpen]="expelOpen()" (didDismiss)="closeExpel()" class="expel-modal">
      <ng-template>
        <ion-header class="app-header">
          <ion-toolbar class="app-toolbar">
            <ion-title>Expulsar a {{ expelTarget()?.username ?? 'jugador' }}</ion-title>
            <ion-buttons slot="end">
              <ion-button
                fill="clear"
                class="icon-button"
                (click)="closeExpel()"
                aria-label="Cerrar"
              >
                <ion-icon slot="icon-only" [icon]="close" aria-hidden="true" />
              </ion-button>
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content>
          <div class="page-body dispute-form">
            <div class="dispute-context">
              <p class="dispute-context__label">Expulsión del torneo</p>
              <p class="meta">
                Los resultados ya confirmados se conservan en el historial. Los partidos pendientes
                se cancelan o se resuelven por W.O.; no se crean marcadores ficticios.
              </p>
            </div>
            <div>
              <h2 class="field-label">Explicación de la expulsión *</h2>
              <ion-textarea
                fill="outline"
                [autoGrow]="true"
                [counter]="true"
                maxlength="500"
                placeholder="Indica el motivo de la expulsión."
                aria-label="Explicación de la expulsión"
                [value]="expelText()"
                [class.field-invalid]="expelError()"
                [attr.aria-invalid]="expelError()"
                [attr.aria-describedby]="expelError() ? 'expel-help expel-error' : 'expel-help'"
                (ionInput)="onExpelInput($event)"
                (ionBlur)="expelTouched.set(true)"
              />
              <p id="expel-help" class="field-help">
                Entre 1 y 500 caracteres. Queda registrada en la auditoría del torneo.
              </p>
              @if (expelError()) {
                <p id="expel-error" class="field-error" role="alert">
                  <ion-icon [icon]="alert" aria-hidden="true" />{{ expelError() }}
                </p>
              }
            </div>
          </div>
        </ion-content>
        <ion-footer class="modal-footer">
          <ion-button fill="clear" class="quiet-action" (click)="closeExpel()">Volver</ion-button>
          <ion-button class="danger-solid" [disabled]="expelBusy()" (click)="submitExpel()">
            <ion-icon slot="start" [icon]="trash" aria-hidden="true" />Expulsar del torneo
          </ion-button>
        </ion-footer>
      </ng-template>
    </ion-modal>
  `,
})
export class PlayersSection implements OnInit {
  readonly tournament = input.required<TournamentVM>();
  readonly role = input.required<PrototypeRole>();
  readonly sessionPlayerId = input<string | null>(null);
  private readonly store = inject(PrototypeStore);
  private readonly ui = inject(UiService);
  private readonly router = inject(Router);
  private readonly returnTo = inject(TournamentProfileReturn);
  private readonly actionSheet = inject(ActionSheetController);
  readonly page = signal(1);
  ngOnInit(): void {
    try {
      const raw = sessionStorage.getItem('fcmatch:players-return');
      if (raw) {
        const parsed = JSON.parse(raw) as { id?: string; page?: number };
        if (parsed.id && parsed.id === this.tournament().id && parsed.page)
          this.page.set(parsed.page);
        sessionStorage.removeItem('fcmatch:players-return');
      }
    } catch {
      /* almacenamiento no disponible */
    }
  }
  readonly more = ellipsisHorizontal;
  readonly person = personOutline;
  readonly personIcon = personOutline;
  readonly people = peopleOutline;
  readonly shield = shieldOutline;
  readonly trash = trashOutline;
  readonly leave = logOutOutline;
  readonly close = closeOutline;
  readonly alert = alertCircleOutline;
  readonly expelOpen = signal(false);
  readonly expelTarget = signal<Player | null>(null);
  readonly expelText = signal('');
  readonly expelTouched = signal(false);
  readonly expelBusy = signal(false);
  readonly expelError = computed(() => {
    if (!this.expelTouched()) return '';
    const text = normalizeExplanation(this.expelText());
    if (!text) return 'Escribe una explicación para continuar.';
    if (text.length > 500) return 'La explicación admite como máximo 500 caracteres.';
    return '';
  });

  readonly sorted = computed(() => {
    const t = this.tournament();
    const list = t.roster.length ? t.roster : t.participants;
    const weight = (p: Player) =>
      p.id === t.organizerId ? 0 : t.collaboratorIds.includes(p.id) ? 1 : 2;
    return [...list].sort((a, b) => weight(a) - weight(b));
  });

  readonly visible = computed(() => {
    const start = (this.page() - 1) * 4;
    return this.sorted().slice(start, start + 4);
  });

  constructor() {
    effect(() => {
      const max = Math.max(1, Math.ceil(this.sorted().length / 4));
      if (this.page() > max) this.page.set(max);
    });
  }

  readonly canManage = computed(
    () =>
      this.role() === 'organizer' &&
      this.tournament().status !== 'finished' &&
      this.tournament().status !== 'cancelled',
  );
  readonly canExpel = computed(
    () => this.tournament().status !== 'finished' && this.tournament().status !== 'cancelled',
  );

  roleLabel(member: Player): string {
    if (member.id === this.tournament().organizerId) return 'Organizador';
    if (this.tournament().collaboratorIds.includes(member.id)) return 'Colaborador';
    return 'Participante';
  }

  isCollaborator(member: Player): boolean {
    return this.tournament().collaboratorIds.includes(member.id);
  }

  flag(member: Player): string {
    return playerFlag(this.tournament(), member.id);
  }

  flagTone(member: Player): string {
    return playerFlagTone(this.tournament(), member.id);
  }

  recordLabel(member: Player): string {
    if (!this.isActive(member)) return 'Sin registro activo';
    const record = this.tournament().records[member.id];
    return record ? `${record.pj} PJ · ${record.g} G` : 'Sin partidos';
  }

  isActive(member: Player): boolean {
    return member.participationStatus
      ? member.participationStatus === 'active' && member.status === 'active'
      : member.status === 'active';
  }

  canWithdraw(member: Player): boolean {
    if (member.id !== this.sessionPlayerId()) return false;
    if (!this.isActive(member)) return false;
    return !['finished', 'cancelled'].includes(this.tournament().status);
  }

  async openActions(member: Player): Promise<void> {
    const buttons: Array<{
      text: string;
      role: string;
      icon?: string;
    }> = [{ text: 'Ver perfil', role: 'profile', icon: this.personIcon }];

    const active = this.isActive(member);
    if (this.canManage() && member.id !== this.tournament().organizerId) {
      const collaborator = this.isCollaborator(member);
      if (collaborator) {
        buttons.push({
          text: 'Quitar colaborador',
          role: 'remove-collaborator',
          icon: this.people,
        });
      } else if (active) {
        buttons.push({
          text: 'Hacer colaborador',
          role: 'add-collaborator',
          icon: this.people,
        });
      }
      if (active && this.canExpel()) {
        buttons.push({
          text: 'Expulsar del torneo',
          role: 'expel',
          icon: this.trash,
        });
      }
    }

    if (this.canWithdraw(member)) {
      buttons.push({ text: 'Retirarme del torneo', role: 'withdraw', icon: this.leave });
    }

    const sheet = await this.actionSheet.create({
      header: member.username,
      buttons: [...buttons, { text: 'Cancelar', role: 'cancel' }],
    });
    await sheet.present();
    const { role } = await sheet.onDidDismiss();
    if (role === 'profile') this.viewProfile(member);
    else if (role === 'add-collaborator') this.addCollaborator(member);
    else if (role === 'remove-collaborator') await this.removeCollaborator(member);
    else if (role === 'expel') this.openExpel(member);
    else if (role === 'withdraw') await this.withdraw();
  }

  viewProfile(member: Player): void {
    const origin = `/torneos/${this.tournament().id}?ver=jugadores`;
    this.returnTo.save(member.publicId, origin);
    try {
      sessionStorage.setItem(
        'fcmatch:players-return',
        JSON.stringify({ id: this.tournament().id, page: this.page() }),
      );
      const scroll = sessionStorage.getItem('fcmatch:tournament-scroll');
      sessionStorage.setItem('fcmatch:restore-scroll', scroll ?? '0');
    } catch {
      /* almacenamiento no disponible */
    }
    void this.router.navigate(['/usuarios', member.publicId]);
  }

  async addCollaborator(member: Player): Promise<void> {
    try {
      await this.store.addCollaborator(this.tournament().id, member.id);
      void this.ui.notify(`${member.username} ahora colabora`, 'success');
    } catch (error) {
      this.store.notifyError(error, 'No se pudo asignar el apoyo.');
    }
  }

  async removeCollaborator(member: Player): Promise<void> {
    const confirmed = await this.ui.confirm({
      title: `Quitar a ${member.username} de la organización`,
      message: `${member.username} dejará de ser colaborador del torneo.`,
      details: [
        'Perderá el acceso a la gestión de partidos y a las evidencias.',
        'Su participación como jugador no cambia.',
        'Si está retirado, necesitará volver a inscribirse para recibir el apoyo de nuevo.',
      ],
      confirmText: 'Quitar colaborador',
      cancelText: 'Volver',
      icon: this.people,
      tone: 'warning',
    });
    if (!confirmed) return;
    try {
      await this.store.removeCollaborator(this.tournament().id, member.id);
      void this.ui.notify(`Se retiró el apoyo a ${member.username}`);
    } catch (error) {
      this.store.notifyError(error, 'No se pudo retirar el apoyo.');
    }
  }

  openExpel(member: Player): void {
    this.expelTarget.set(member);
    this.expelText.set('');
    this.expelTouched.set(false);
    this.expelBusy.set(false);
    this.expelOpen.set(true);
  }

  onExpelInput(event: CustomEvent<{ value?: string | null }>): void {
    this.expelText.set(event.detail?.value ?? '');
    if (normalizeExplanation(this.expelText())) this.expelTouched.set(false);
  }

  closeExpel(): void {
    if (this.expelBusy()) return;
    this.expelOpen.set(false);
    this.expelTarget.set(null);
    this.expelText.set('');
    this.expelTouched.set(false);
  }

  async submitExpel(): Promise<void> {
    const member = this.expelTarget();
    if (!member) return;
    this.expelTouched.set(true);
    const explanation = normalizeExplanation(this.expelText());
    if (!explanation || explanation.length > 500) return;
    this.expelBusy.set(true);
    try {
      await this.store.expelPlayer(this.tournament().id, member.id, 'expelled', explanation);
      this.expelBusy.set(false);
      this.closeExpel();
      this.page.set(1);
      void this.ui.notify(`${member.username} salió del torneo`);
    } catch (error) {
      this.expelBusy.set(false);
      this.store.notifyError(error, 'No se pudo expulsar al jugador.');
    }
  }

  async withdraw(): Promise<void> {
    const tournament = this.tournament();
    const inProgress = tournament.status === 'in_progress';
    const role = this.role();
    const roleName =
      role === 'organizer' ? 'organizador' : role === 'collaborator' ? 'colaborador' : null;
    const details: string[] = [];

    let message: string;
    if (!inProgress) {
      message = 'Liberarás tu cupo en el torneo.';
      details.push('Tu inscripción quedará marcada como retirada y no contará para el cupo.');
      details.push('Tu nombre e identidad se conservan en la lista de Jugadores.');
      details.push('Los partidos todavía no han comenzado.');
    } else if (tournament.format === 'knockout') {
      message = 'Tus cruces pendientes se resolverán por W.O. a favor del rival.';
      details.push('Los partidos ya jugados conservan su resultado real.');
      details.push('No se crearán marcadores ficticios.');
    } else if (tournament.format === 'groups') {
      message = 'Tus resultados dejarán de contar en la tabla de tu grupo.';
      details.push('Los partidos pendientes se cancelarán y saldrán del calendario.');
      details.push('Los resultados confirmados se conservan en el historial.');
    } else {
      message = 'Tus resultados dejarán de contar en la tabla.';
      details.push('Los partidos pendientes se cancelarán y saldrán del calendario.');
      details.push('Los resultados confirmados se conservan en el historial.');
    }

    if (roleName) {
      details.push(`Conservarás tu rol de ${roleName} y el acceso a la gestión.`);
    } else {
      details.push('El torneo continuará sin tu participación.');
    }

    const confirmed = await this.ui.confirm({
      title: 'Retirarme como jugador',
      message,
      details,
      confirmText: 'Retirarme',
      cancelText: 'Volver',
      icon: this.leave,
      tone: 'danger',
      irreversible: inProgress,
    });
    if (!confirmed) return;
    try {
      await this.store.withdraw(tournament.id);
      this.page.set(1);
      void this.ui.notify('Te retiraste del torneo');
    } catch (error) {
      this.store.notifyError(error, 'No se pudo completar el retiro.');
    }
  }
}
