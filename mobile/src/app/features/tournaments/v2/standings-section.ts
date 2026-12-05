import { ChangeDetectionStrategy, Component, inject, computed, input, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { shuffleOutline, checkmarkCircleOutline, createOutline } from 'ionicons/icons';
import type { StandingRow } from '../../../core/proto/models';
import { hasKnockoutPhase, playerById } from '../../../core/proto/selectors';
import type { TournamentVM } from '../../../core/tournaments/tournaments-store';
import { PrototypeStore } from '../../../core/tournaments/tournaments-store';
import { UiService } from '../../../core/proto/ui';
import { Avatar } from '../../../shared/proto/avatar';

interface TableBlock {
  id: string;
  name: string;
  rows: StandingRow[];
  qualified: number;
}

@Component({
  selector: 'fc-standings-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Avatar, IonButton, IonIcon],
  template: `
    @if (isOrganizer() && tournament().format === 'groups') {
      @if (tournament().status === 'open') {
        <section class="admin-card">
          <header class="admin-card__head">
            <h2 class="admin-card__title">Grupos</h2>
            <span class="meta meta--tight">{{ groupCountLabel() }}</span>
          </header>
          @if (tournament().needsRedistribution) {
            <p class="meta invite-note">
              La inscripción cambió después de preparar los grupos. Vuelve a sortearlos.
            </p>
          }
          <div class="invite-actions">
            @if (!editing()) {
              @if (!hasDraft()) {
                <ion-button class="outline-action" (click)="draw()" [disabled]="busy()">
                  <ion-icon slot="start" [icon]="shuffle" aria-hidden="true" />Sortear grupos
                </ion-button>
              }
              <ion-button
                class="outline-action"
                (click)="startEditing()"
                [disabled]="busy() || !tournament().groups.length"
              >
                <ion-icon slot="start" [icon]="edit" aria-hidden="true" />{{
                  hasDraft() ? 'Continuar distribución' : 'Editar distribución'
                }}
              </ion-button>
            }
          </div>
          @if (hasDraft() && !editing()) {
            <p class="meta meta--tight invite-note">
              Tienes una distribución manual sin guardar. Continúa o cancélala para volver a
              sortear.
            </p>
          }
          @if (editing()) {
            <p class="meta meta--tight">
              Toca un jugador y luego otro de un grupo distinto para intercambiarlos. Los tamaños de
              grupo se conservan.
            </p>
            <div class="group-edit">
              @for (group of draft(); track group.key; let index = $index) {
                <div class="group-block">
                  <header class="group-title">
                    <h3>Grupo {{ letter(index + 1) }}</h3>
                    <span class="meta">{{ group.memberIds.length }} jugadores</span>
                  </header>
                  <div class="group-edit__players">
                    @for (memberId of group.memberIds; track memberId) {
                      <button
                        type="button"
                        class="group-edit__player"
                        [class.is-selected]="selected() === memberId"
                        (click)="select(memberId)"
                      >
                        {{ name(memberId) }}
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
            <div class="invite-actions">
              <ion-button class="action" (click)="save()" [disabled]="busy()">
                Guardar distribución
              </ion-button>
              <ion-button class="quiet-action" fill="clear" (click)="viewDistribution()">
                Ver distribución
              </ion-button>
              <ion-button class="quiet-action" fill="clear" (click)="cancelEditing()">
                Cancelar
              </ion-button>
            </div>
          }
        </section>
      }
      @if (tournament().groupStatus === 'awaiting_validation') {
        <section class="admin-card">
          <header class="admin-card__head">
            <h2 class="admin-card__title">Cruces</h2>
            <span class="meta meta--tight">Fase regular cerrada</span>
          </header>
          <p class="meta invite-note">
            Los cruces se generarán al confirmarlos. Mientras el Backend no automatice este paso, la
            organización debe validarlos.
          </p>
          <ion-button class="action" (click)="validate()" [disabled]="busy()">
            <ion-icon slot="start" [icon]="check" aria-hidden="true" />Validar cruces
          </ion-button>
        </section>
      }
    }

    @if (blocks().length) {
      @for (block of blocks(); track block.id) {
        <section class="group-block">
          @if (tournament().format === 'groups') {
            <header class="group-title">
              <h3>{{ block.name }}</h3>
              <span class="meta">{{ block.qualified }} clasifican</span>
            </header>
          }
          <div class="table-wrap">
            <table class="standings">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Jugador</th>
                  <th scope="col">PJ</th>
                  <th scope="col">DG</th>
                  <th scope="col">Pts</th>
                </tr>
              </thead>
              <tbody>
                @for (row of block.rows; track row.playerId; let index = $index) {
                  <tr
                    [class.is-qualified]="isQualified(row, index, block.qualified)"
                    [class.is-eliminated]="!isQualified(row, index, block.qualified) && row.pj > 0"
                  >
                    <td class="standings__pos">{{ index + 1 }}</td>
                    <td>
                      <span class="standings__player">
                        @if (player(row.playerId); as member) {
                          <fc-avatar [player]="member" size="sm" />
                          {{ member.username }}
                        }
                      </span>
                    </td>
                    <td>{{ row.pj }}</td>
                    <td>{{ row.dg > 0 ? '+' + row.dg : row.dg }}</td>
                    <td class="standings__pts">{{ row.pts }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
      <p class="standings-legend">{{ legendLabel() }}</p>
    } @else if (tournament().format !== 'groups' || tournament().groups.length === 0) {
      <div class="match-empty">Aún no hay jugadores en la tabla.</div>
    }
  `,
})
export class StandingsSection {
  readonly tournament = input.required<TournamentVM>();
  private readonly store = inject(PrototypeStore);
  private readonly ui = inject(UiService);

  readonly shuffle = shuffleOutline;
  readonly edit = createOutline;
  readonly check = checkmarkCircleOutline;
  readonly editing = signal(false);
  readonly selected = signal<string | null>(null);
  readonly draft = signal<Array<{ key: string; memberIds: string[] }>>([]);
  readonly busy = signal(false);
  readonly hasDraft = computed(() => this.draft().length > 0);

  readonly isOrganizer = computed(() => this.store.role() === 'organizer');
  readonly groupCountLabel = computed(() => {
    const count = this.tournament().groupTables.length;
    return count === 1 ? '1 grupo' : `${count} grupos`;
  });

  readonly blocks = computed<TableBlock[]>(() => {
    const t = this.tournament();
    if (t.format === 'groups') {
      return t.groupTables.map((group) => ({
        id: group.id,
        name: group.name,
        rows: group.rows,
        qualified: 2,
      }));
    }
    if (!t.participants.length) return [];
    return [
      {
        id: 'league',
        name: 'Tabla',
        rows: t.standingsRows,
        qualified: t.qualificationSlots || (t.participants.length > 12 ? 8 : 4),
      },
    ];
  });

  readonly legendLabel = computed(() => {
    const t = this.tournament();
    const frozen = hasKnockoutPhase(t);
    if (t.format === 'groups') {
      return frozen
        ? 'Clasificaron los 2 primeros de cada grupo. La tabla quedó congelada.'
        : 'Clasifican los 2 primeros de cada grupo.';
    }
    const first = this.blocks()[0];
    return frozen
      ? `Clasificaron los ${first?.qualified ?? 0} primeros. La tabla quedó congelada.`
      : `Clasifican los ${first?.qualified ?? 0} primeros.`;
  });

  isQualified(row: StandingRow, index: number, slots: number): boolean {
    const qualified = this.tournament().qualifiedIds;
    if (qualified.length) return qualified.includes(row.playerId);
    return index < slots;
  }

  player(id: string) {
    return playerById(this.tournament(), id);
  }

  name(publicId: string): string {
    return this.tournament().participants.find((player) => player.id === publicId)?.username ?? '';
  }

  letter(index: number): string {
    return String.fromCharCode(64 + index);
  }

  async draw(): Promise<void> {
    const t = this.tournament();
    const confirmed = await this.ui.confirm({
      title: 'Sortear grupos',
      message: 'Se generará una distribución equilibrada de grupos de 3 o 4 jugadores.',
      details: [
        'La distribución anterior se reemplazará.',
        'Podrás revisarla antes de comenzar el torneo.',
      ],
      confirmText: 'Sortear',
      cancelText: 'Volver',
      icon: this.shuffle,
      tone: 'warning',
    });
    if (!confirmed) return;
    this.busy.set(true);
    try {
      await this.store.drawGroups(t.id);
      this.editing.set(false);
      this.draft.set([]);
      void this.ui.notify('Grupos sorteados', 'success');
    } catch (error) {
      this.store.notifyError(error, 'No se pudieron sortear los grupos.');
    } finally {
      this.busy.set(false);
    }
  }

  startEditing(): void {
    const t = this.tournament();
    if (!this.hasDraft()) {
      this.draft.set(t.groups.map((group) => ({ key: group.id, memberIds: [...group.playerIds] })));
    }
    this.selected.set(null);
    this.editing.set(true);
  }

  viewDistribution(): void {
    this.editing.set(false);
    this.selected.set(null);
  }

  cancelEditing(): void {
    this.editing.set(false);
    this.selected.set(null);
    this.draft.set([]);
  }

  select(memberId: string): void {
    const selected = this.selected();
    if (!selected) {
      this.selected.set(memberId);
      return;
    }
    if (selected === memberId) {
      this.selected.set(null);
      return;
    }
    const groups = this.draft().map((group) => ({ ...group, memberIds: [...group.memberIds] }));
    const from = groups.findIndex((group) => group.memberIds.includes(selected));
    const to = groups.findIndex((group) => group.memberIds.includes(memberId));
    if (from < 0 || to < 0 || from === to) {
      this.selected.set(memberId);
      return;
    }
    groups[from]!.memberIds = groups[from]!.memberIds.map((id) =>
      id === selected ? memberId : id,
    );
    groups[to]!.memberIds = groups[to]!.memberIds.map((id) => (id === memberId ? selected : id));
    this.draft.set(groups);
    this.selected.set(null);
  }

  async save(): Promise<void> {
    const t = this.tournament();
    const confirmed = await this.ui.confirm({
      title: 'Guardar distribución',
      message: 'La nueva distribución se aplicará al iniciar el torneo.',
      details: ['Los grupos mantienen tamaños de 3 o 4 jugadores.', 'Podrás volver a editarlos.'],
      confirmText: 'Guardar',
      cancelText: 'Volver',
      icon: this.check,
      tone: 'primary',
    });
    if (!confirmed) return;
    this.busy.set(true);
    try {
      await this.store.setGroups(
        t.id,
        this.draft().map((group) => group.memberIds),
      );
      this.editing.set(false);
      this.draft.set([]);
      void this.ui.notify('Distribución guardada', 'success');
    } catch (error) {
      this.store.notifyError(error, 'No se pudo guardar la distribución.');
    } finally {
      this.busy.set(false);
    }
  }

  async validate(): Promise<void> {
    const t = this.tournament();
    const confirmed = await this.ui.confirm({
      title: 'Validar cruces',
      message: 'Se generará el cuadro eliminatorio con los clasificados.',
      details: [
        'La tabla de grupos queda congelada.',
        'Los cruces y pases directos se crearán a ida y vuelta.',
        'Este paso será automático cuando el Backend lo actualice.',
      ],
      confirmText: 'Validar cruces',
      cancelText: 'Volver',
      icon: this.check,
      tone: 'primary',
    });
    if (!confirmed) return;
    this.busy.set(true);
    try {
      await this.store.validateGroupSeeding(t.id);
      void this.ui.notify('Cruces validados', 'success');
    } catch (error) {
      this.store.notifyError(error, 'No se pudieron validar los cruces.');
    } finally {
      this.busy.set(false);
    }
  }
}
