import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { createOutline, flagOutline, playOutline } from 'ionicons/icons';
import { FORMAT_LABELS, Match, ROLE_LABELS, Tournament } from '../../../core/proto/models';
import { PrototypeStore, type TournamentVM } from '../../../core/tournaments/tournaments-store';
import { UiService } from '../../../core/proto/ui';
import { buildTournamentReportContext, ReportContext } from '../../../core/social/reports-api';
import { ReportModal } from '../../../shared/social/report-modal';
import {
  hasKnockoutPhase,
  matchProgress,
  playersLabel,
  tournamentTone,
} from '../../../core/proto/selectors';
import { Emblem } from '../../../shared/proto/emblem';
import { StatusPill } from '../../../shared/proto/status-pill';
import { PollingSession } from '../../../core/sync/polling';
import { ThemeToggle } from '../../../shared/design/theme-toggle';
import { AdminSection } from './admin-section';
import { BracketSection } from './bracket-section';
import { MatchesSection } from './matches-section';
import { PlayersSection } from './players-section';
import { StandingsSection } from './standings-section';
import { TournamentSection, TournamentSummary } from './summary-section';
import { TournamentViewState } from '../tournament-view-state';

interface SectionOption {
  id: TournamentSection;
  label: string;
}

type MatchFocus = 'all' | 'disputed';

@Component({
  selector: 'app-tournament-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonButton,
    IonIcon,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    ThemeToggle,
    Emblem,
    StatusPill,
    TournamentSummary,
    BracketSection,
    StandingsSection,
    MatchesSection,
    PlayersSection,
    AdminSection,
    ReportModal,
  ],
  host: { class: 'app-page' },
  template: `@if (tournament(); as t) {
      <ion-header class="app-header">
        <ion-toolbar class="app-toolbar">
          <ion-buttons slot="start">
            <ion-back-button defaultHref="/torneos" text="" aria-label="Volver a torneos" />
          </ion-buttons>
          <ion-title>{{ t.name }}</ion-title>
          <fc-theme-toggle slot="end" />
        </ion-toolbar>
      </ion-header>

      <ion-content [scrollEvents]="true" (ionScroll)="rememberScroll($event)">
        <div class="page-body">
          <section
            class="identity-band"
            [class.is-compact]="active() !== 'resumen'"
            aria-labelledby="tournament-name"
          >
            <div class="identity-main">
              <fc-emblem [badge]="t.badge" size="md" />
              <div class="identity-copy">
                <fc-status [tone]="tone(t)" [label]="store.statusLabel(t.status)" />
                <h1 id="tournament-name" class="identity-name">{{ t.name }}</h1>
                <div class="identity-meta">
                  <span>{{ formatLabel(t) }}</span>
                  <span aria-hidden="true">·</span>
                  <span>{{ playerCount(t.participants.length) }}</span>
                  <span aria-hidden="true">·</span>
                  <span>{{ roleLabel() }}</span>
                </div>
              </div>
            </div>
            @if ((canEdit(t) && t.status !== 'draft') || canReportTournament()) {
              <div class="identity-actions">
                @if (canEdit(t) && t.status !== 'draft') {
                  <ion-button fill="outline" class="outline-action" size="small" (click)="edit()">
                    <ion-icon slot="start" [icon]="editIcon" aria-hidden="true" />Editar
                  </ion-button>
                }
                @if (canReportTournament()) {
                  <ion-button
                    fill="clear"
                    class="quiet-action"
                    size="small"
                    aria-label="Denunciar torneo"
                    (click)="openTournamentReport(t)"
                  >
                    <ion-icon slot="start" [icon]="flagIcon" aria-hidden="true" />Denunciar
                  </ion-button>
                }
              </div>
            }
          </section>

          @if (active() === 'resumen') {
            <div class="stat-strip">
              <div class="stat">
                <span class="stat__value">{{ t.participants.length }}/{{ t.maxParticipants }}</span>
                <span class="stat__label">Jugadores</span>
              </div>
              <div class="stat">
                <span class="stat__value">{{ progress(t).confirmed }}/{{ progress(t).total }}</span>
                <span class="stat__label">Partidos</span>
              </div>
              <div class="stat">
                <span class="stat__value stat__value--stage">{{ stage(t) }}</span>
                <span class="stat__label">Fase</span>
              </div>
            </div>
          }

          <nav
            class="section-segment"
            [class.is-scrollable]="sections().length > 4"
            [class.is-overflowing]="sectionOverflow() && !sectionAtEnd()"
            aria-label="Secciones del torneo"
          >
            <ion-segment
              #sectionScroller
              [value]="active()"
              [scrollable]="sections().length > 4"
              (ionChange)="selectSection($event)"
            >
              @for (section of sections(); track section.id) {
                <ion-segment-button [value]="section.id">
                  <ion-label>{{ section.label }}</ion-label>
                </ion-segment-button>
              }
            </ion-segment>
          </nav>

          @switch (active()) {
            @case ('resumen') {
              <fc-tournament-summary
                [tournament]="t"
                [role]="store.role()"
                [sessionPlayerId]="sessionId()"
                (openMatch)="openMatch($event)"
                (goSection)="summarySection($event)"
                (start)="start()"
                (edit)="edit()"
                (publish)="publish()"
                (participate)="participate()"
              />
            }
            @case ('competicion') {
              @if (t.format === 'knockout') {
                <fc-bracket-section [tournament]="t" (openMatch)="openMatch($event)" />
              } @else {
                <fc-standings-section [tournament]="t" />
              }
            }
            @case ('eliminatorias') {
              <fc-bracket-section [tournament]="t" (openMatch)="openMatch($event)" />
            }
            @case ('partidos') {
              <fc-matches-section
                [tournament]="t"
                [focus]="matchFocus()"
                (openMatch)="openMatch($event)"
              />
            }
            @case ('jugadores') {
              <fc-players-section
                [tournament]="t"
                [role]="store.role()"
                [sessionPlayerId]="sessionId()"
              />
            }
            @case ('admin') {
              <fc-admin-section
                [tournament]="t"
                [role]="store.role()"
                (start)="start()"
                (goPlayers)="selectSectionValue('jugadores')"
                (reviewDisputes)="reviewDisputes()"
              />
            }
          }
        </div>
      </ion-content>
      @defer (when reportContext()) {
        <fc-report-modal [context]="reportContext()" (closed)="reportContext.set(null)" />
      }
    } @else {
      <ion-header class="app-header">
        <ion-toolbar class="app-toolbar">
          <ion-buttons slot="start">
            <ion-back-button defaultHref="/torneos" text="" aria-label="Volver a torneos" />
          </ion-buttons>
          <fc-theme-toggle slot="end" />
        </ion-toolbar>
      </ion-header>
      <ion-content>
        <div class="page-body">
          @if (store.loading()) {
            <div class="gate-panel" aria-busy="true">
              <h2>Cargando torneo…</h2>
            </div>
          } @else {
            <div class="gate-panel">
              <span class="gate-panel__icon" aria-hidden="true">?</span>
              <h2>{{ store.error() || 'Torneo no encontrado' }}</h2>
              <p>Vuelve a la lista para elegir otro torneo.</p>
              <ion-button class="outline-action" (click)="backToList()">Volver</ion-button>
            </div>
          }
        </div>
      </ion-content>
    }`,
})
export class TournamentPage implements OnDestroy {
  readonly store = inject(PrototypeStore);
  private readonly viewState = inject(TournamentViewState);
  private entryLoad: Promise<unknown> = Promise.resolve();
  private returnScrollTop = 0;
  private readonly router = inject(Router);
  private readonly ui = inject(UiService);
  private readonly route = inject(ActivatedRoute);
  private readonly content = viewChild(IonContent);
  private readonly sectionScroller = viewChild<ElementRef<HTMLElement>>('sectionScroller');
  readonly sectionOverflow = signal(false);
  readonly sectionAtEnd = signal(true);
  private poller: PollingSession | undefined;
  private viewActive = false;

  readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  readonly error = computed(() => this.store.error());
  readonly tournament = computed(() => this.store.byId(this.id));
  readonly sessionId = computed(() => this.store.sessionPlayerId(this.tournament()));
  readonly ready = computed(() => Boolean(this.tournament()) || this.store.loading());
  readonly roleLabel = computed(() => ROLE_LABELS[this.store.role()]);
  readonly editIcon = createOutline;
  readonly flagIcon = flagOutline;
  readonly reportContext = signal<ReportContext | null>(null);
  readonly canReportTournament = computed(() => this.store.role() !== 'organizer');

  openTournamentReport(t: TournamentVM): void {
    this.reportContext.set(
      buildTournamentReportContext({
        id: t.id,
        name: t.name,
        description: t.description,
      }),
    );
  }

  private readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  readonly sections = computed<SectionOption[]>(() => {
    const t = this.tournament();
    const list: SectionOption[] = [
      { id: 'resumen', label: 'Resumen' },
      {
        id: 'competicion',
        label: t?.format === 'knockout' ? 'Cuadro' : t?.format === 'groups' ? 'Grupos' : 'Tabla',
      },
    ];
    // La pestaña se conserva al finalizar si el torneo disputó eliminatorias.
    if (t && t.format !== 'knockout' && hasKnockoutPhase(t)) {
      list.push({ id: 'eliminatorias', label: 'Eliminatorias' });
    }
    list.push({ id: 'partidos', label: 'Partidos' }, { id: 'jugadores', label: 'Jugadores' });
    if (this.store.isModerator()) list.push({ id: 'admin', label: 'Gestión' });
    return list;
  });

  readonly active = computed<TournamentSection>(() => {
    const raw = this.params().get('ver') ?? this.params().get('seccion');
    const requested =
      raw === 'partidos'
        ? 'partidos'
        : raw === 'competicion'
          ? 'competicion'
          : raw === 'participantes'
            ? 'jugadores'
            : raw === 'administracion'
              ? 'admin'
              : raw === 'eliminatorias'
                ? 'eliminatorias'
                : raw;
    const found = this.sections().find((section) => section.id === requested);
    return found?.id ?? 'resumen';
  });

  readonly matchFocus = computed<MatchFocus>(() =>
    this.params().get('estado') === 'disputas' ? 'disputed' : 'all',
  );

  ionViewWillEnter(): void {
    this.returnScrollTop = this.viewState.scrollTop(this.id, this.active());
    this.viewActive = true;
    this.entryLoad = this.store
      .ensureProfile()
      .then(() => this.store.loadTournament(this.id))
      .then(() => {
        if (this.viewActive && this.store.byId(this.id)) this.startPolling();
      });
  }

  ionViewWillLeave(): void {
    this.viewActive = false;
    this.stopPolling();
  }

  ngOnDestroy(): void {
    this.viewActive = false;
    this.stopPolling();
  }

  private startPolling(): void {
    if (this.poller) return;
    this.poller = new PollingSession({
      intervalMs: 15_000,
      task: async (isCurrent) => {
        if (!isCurrent()) return;
        await this.store.pollTournament(this.id);
      },
    });
    this.poller.start();
  }

  private stopPolling(): void {
    this.poller?.stop();
    this.poller = undefined;
  }

  async ionViewDidEnter(): Promise<void> {
    const top = this.returnScrollTop;
    await this.entryLoad;
    if (!this.viewActive) return;
    requestAnimationFrame(() => {
      if (this.viewActive) void this.content()?.scrollToPoint(0, top, 0);
    });
  }

  rememberScroll(event: CustomEvent<{ scrollTop?: number }>): void {
    if (this.viewActive)
      this.viewState.rememberScroll(this.id, this.active(), event.detail?.scrollTop ?? 0);
  }

  constructor() {
    effect((onCleanup) => {
      const scroller = this.sectionScroller()?.nativeElement;
      if (!scroller) return;
      const check = () => {
        const overflow = scroller.scrollWidth > scroller.clientWidth + 1;
        this.sectionOverflow.set(overflow);
        this.sectionAtEnd.set(
          !overflow || scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 2,
        );
      };
      check();
      const onScroll = () => check();
      const onResize = () => check();
      scroller.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onResize);
      const mutations = new MutationObserver(check);
      mutations.observe(scroller, { childList: true, subtree: true });
      const resizes = new ResizeObserver(check);
      resizes.observe(scroller);
      onCleanup(() => {
        scroller.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onResize);
        mutations.disconnect();
        resizes.disconnect();
      });
    });
  }

  formatLabel(t: Tournament): string {
    return FORMAT_LABELS[t.format];
  }

  playerCount = playersLabel;

  tone(t: Tournament) {
    return tournamentTone(t.status);
  }

  progress(t: Tournament) {
    return matchProgress(t);
  }

  canEdit(t: Tournament): boolean {
    return this.store.canEdit(t);
  }

  stage(t: TournamentVM): string {
    if (t.status === 'draft') return 'Borrador';
    if (t.status === 'open') return 'Inicio';
    if (t.status === 'cancelled') return '—';
    if (t.status === 'finished') return 'Final';
    if (hasKnockoutPhase(t)) {
      for (const round of t.rounds) {
        const roundTies = t.ties.filter((tie) => tie.round === round);
        const pending = roundTies.some((tie) => t.tieViews?.[tie.id]?.status !== 'confirmed');
        if (pending) return round;
      }
      return t.rounds[t.rounds.length - 1] ?? 'Cuadro';
    }
    if (t.format === 'league') {
      const pending = t.matches.find((m) => m.status !== 'confirmed');
      return pending ? pending.round : 'Liga';
    }
    if (t.format === 'groups') return 'Grupos';
    return 'Cuadro';
  }

  selectSection(event: CustomEvent<{ value?: string | number | null }>): void {
    const value = event.detail?.value;
    if (
      value === 'resumen' ||
      value === 'competicion' ||
      value === 'eliminatorias' ||
      value === 'partidos' ||
      value === 'jugadores' ||
      value === 'admin'
    ) {
      this.selectSectionValue(value);
    }
  }

  selectSectionValue(value: TournamentSection): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ver: value, estado: null },
      queryParamsHandling: 'merge',
    });
    void this.content()?.scrollToTop(300);
  }

  summarySection(section: TournamentSection): void {
    if (section === 'partidos') {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { ver: 'partidos', estado: 'disputas' },
        queryParamsHandling: 'merge',
      });
      void this.content()?.scrollToTop(300);
      return;
    }
    this.selectSectionValue(section);
  }

  reviewDisputes(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ver: 'partidos', estado: 'disputas' },
      queryParamsHandling: 'merge',
    });
    void this.content()?.scrollToTop(300);
  }

  openMatch(match: Match): void {
    void this.router.navigate(['/torneos', this.id, 'partidos', match.id], {
      queryParams: { volver: this.active() },
    });
  }

  start(): void {
    const t = this.tournament();
    if (!t) return;
    if (t.format === 'knockout') {
      void this.router.navigate(['/torneos', this.id, 'iniciar']);
      return;
    }
    void this.startDirect(t);
  }

  private async startDirect(t: TournamentVM): Promise<void> {
    const confirmed = await this.ui.confirm({
      title: t.format === 'groups' ? 'Comenzar grupos' : 'Comenzar Liga',
      message: `Se iniciará ${t.name || 'el torneo'} con ${t.participants.length} participantes.`,
      details:
        t.format === 'groups'
          ? [
              'Se cerrarán las inscripciones y se generará el calendario de grupos.',
              'Los cruces se generarán cuando el Backend lo indique.',
            ]
          : [
              'Se generará el calendario completo de la fase regular.',
              'Las inscripciones se cerrarán al iniciar.',
            ],
      confirmText: 'Comenzar torneo',
      cancelText: 'Volver',
      icon: playOutline,
      tone: 'primary',
    });
    if (!confirmed) return;
    try {
      await this.store.startTournament(this.id, []);
      await this.ui.notify('Torneo iniciado', 'success');
      void this.selectSectionValue('competicion');
    } catch (error) {
      this.store.notifyError(error, 'No se pudo iniciar el torneo.');
    }
  }

  edit(): void {
    void this.router.navigate(['/torneos', this.id, 'editar']);
  }

  async publish(): Promise<void> {
    const t = this.tournament();
    if (!t || t.status !== 'draft') return;
    const confirmed = await this.ui.confirm({
      title: 'Publicar el torneo',
      message: 'El torneo pasará a Abierto y se habilitarán las inscripciones.',
      details: [
        'La configuración quedará visible para los jugadores con el enlace.',
        'Podrás iniciar la competición cuando se alcance el mínimo.',
        'Publicar no inicia el torneo.',
      ],
      confirmText: 'Publicar torneo',
      cancelText: 'Volver',
      icon: playOutline,
      tone: 'primary',
    });
    if (!confirmed) return;
    try {
      await this.store.publish(this.id);
      void this.ui.notify('Torneo publicado', 'success');
    } catch (error) {
      this.store.notifyError(error, 'No se pudo publicar el torneo.');
    }
  }

  async participate(): Promise<void> {
    if (!this.tournament()) return;
    try {
      const outcome = await this.store.joinAsPlayer(this.id);
      void this.ui.notify(
        outcome === 'joined'
          ? 'Inscripción confirmada. Ya apareces en Jugadores.'
          : 'No se realizó la inscripción: el torneo está completo.',
        outcome === 'joined' ? 'success' : 'medium',
      );
    } catch (error) {
      this.store.notifyError(error, 'No se pudo completar la inscripción.');
    }
  }

  backToList(): void {
    void this.router.navigate(['/torneos']);
  }
}
