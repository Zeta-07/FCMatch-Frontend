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
import { IonIcon } from '@ionic/angular/ion-icon';
import { ActionSheetController } from '@ionic/angular/action-sheet-controller';
import {
  banOutline,
  ellipsisHorizontal,
  flagOutline,
  logOutOutline,
  peopleOutline,
  personOutline,
  shieldOutline,
  trashOutline,
} from 'ionicons/icons';
import { Player, PrototypeRole } from '../../../core/proto/models';
import type { TournamentVM } from '../../../core/tournaments/tournaments-store';
import { PrototypeStore } from '../../../core/tournaments/tournaments-store';
import { playerById, playerFlag, playerFlagTone } from '../../../core/proto/selectors';
import { UiService } from '../../../core/proto/ui';
import { BlocksApi } from '../../../core/social/blocks-api';
import { blockUserConfirm } from '../../../core/social/confirm-presets';
import { buildUserReportContext, ReportContext } from '../../../core/social/reports-api';
import { socialErrorMessage } from '../../../core/social/social-error';
import { TournamentProfileReturn } from '../../../shared/identity/search-return';
import { Avatar } from '../../../shared/proto/avatar';
import { ExpulsionDialog } from '../../../shared/proto/expulsion-dialog';
import { Pager } from '../../../shared/proto/pager';
import { ReportModal } from '../../../shared/social/report-modal';

@Component({
  selector: 'fc-players-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonButton, IonIcon, Avatar, ExpulsionDialog, Pager, ReportModal],
  template: `
    <ul class="player-list">
      @for (member of visible(); track member.id) {
        <li
          class="player-row"
          [class.player-row--organizer]="member.id === tournament().organizerId"
        >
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

    <fc-expulsion-dialog
      [isOpen]="expelOpen()"
      [targetName]="expelTarget()?.username ?? 'jugador'"
      [tournamentStatus]="tournament().status"
      [format]="tournament().format"
      [busy]="expelBusy()"
      (dismissed)="closeExpel()"
      (confirmed)="submitExpel($event)"
    />

    @defer (when reportContext()) {
      <fc-report-modal [context]="reportContext()" (closed)="reportContext.set(null)" />
    }
  `,
})
export class PlayersSection implements OnInit {
  readonly tournament = input.required<TournamentVM>();
  readonly role = input.required<PrototypeRole>();
  readonly sessionPlayerId = input<string | null>(null);
  private readonly store = inject(PrototypeStore);
  private readonly ui = inject(UiService);
  private readonly blocksApi = inject(BlocksApi);
  private readonly router = inject(Router);
  private readonly returnTo = inject(TournamentProfileReturn);
  private readonly actionSheet = inject(ActionSheetController);
  readonly page = signal(1);
  readonly reportContext = signal<ReportContext | null>(null);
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
  readonly flagIcon = flagOutline;
  readonly banIcon = banOutline;
  readonly expelOpen = signal(false);
  readonly expelTarget = signal<Player | null>(null);
  readonly expelBusy = signal(false);

  readonly sorted = computed(() => {
    const t = this.tournament();
    const list = t.roster.length ? t.roster : t.participants;
    // Solo presentación: no añadir al organizador sin inscripción al conjunto
    // competitivo ni al cupo. Su identidad ya procede del Backend.
    const organizer = playerById(t, t.organizerId);
    const rows =
      organizer && !list.some((p) => p.id === organizer.id) ? [organizer, ...list] : list;
    const weight = (p: Player) =>
      p.id === t.organizerId ? 0 : t.collaboratorIds.includes(p.id) ? 1 : 2;
    return [...rows].sort((a, b) => weight(a) - weight(b));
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
    if (member.id === this.tournament().organizerId) {
      if (member.participationStatus === 'none') return 'No participa como jugador';
      if (this.isActive(member)) return 'Jugador activo';
    }
    return playerFlag(this.tournament(), member.id);
  }

  flagTone(member: Player): string {
    if (member.participationStatus === 'none') return 'locked';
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

    if (member.id !== this.sessionPlayerId()) {
      buttons.push({ text: 'Denunciar', role: 'report', icon: this.flagIcon });
      buttons.push({ text: 'Bloquear usuario', role: 'block', icon: this.banIcon });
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
    else if (role === 'report') this.reportMember(member);
    else if (role === 'block') await this.blockMember(member);
  }

  reportMember(member: Player): void {
    this.reportContext.set(
      buildUserReportContext({
        publicId: member.publicId,
        publicNumber: member.publicId,
        username: member.username,
        hasAvatar: !member.avatarSuppressed,
      }),
    );
  }

  async blockMember(member: Player): Promise<void> {
    const confirmed = await this.ui.confirm(blockUserConfirm(member.username));
    if (!confirmed) return;
    try {
      await this.blocksApi.block(member.publicId);
      void this.ui.notify(`Bloqueaste a @${member.username}.`);
      await this.store.refreshSilent(this.tournament().id);
    } catch (error) {
      void this.ui.notify(socialErrorMessage(error), 'danger');
    }
  }

  viewProfile(member: Player): void {
    const origin = `/torneos/${this.tournament().id}?ver=jugadores`;
    this.returnTo.save(member.publicId, origin);
    try {
      sessionStorage.setItem(
        'fcmatch:players-return',
        JSON.stringify({ id: this.tournament().id, page: this.page() }),
      );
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
    this.expelBusy.set(false);
    this.expelOpen.set(true);
  }

  closeExpel(): void {
    if (this.expelBusy()) return;
    this.expelOpen.set(false);
    this.expelTarget.set(null);
  }

  async submitExpel(explanation: string): Promise<void> {
    const member = this.expelTarget();
    if (!member) return;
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
