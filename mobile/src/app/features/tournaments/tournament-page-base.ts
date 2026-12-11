import {
  ChangeDetectorRef,
  DestroyRef,
  Directive,
  ElementRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import type { IonContent } from '@ionic/angular/ion-content';
import { Session } from '../../core/session/session';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { TournamentsApi, tournamentError } from '../../core/tournaments/tournaments-api';

@Directive()
export abstract class TournamentPageBase extends AccessiblePage {
  readonly api = inject(TournamentsApi);
  readonly session = inject(Session);
  private readonly detector = inject(ChangeDetectorRef);
  protected readonly pageHost = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly visible = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  protected generation = 0;
  protected active = false;
  protected dismissAlert: (() => Promise<boolean>) | undefined;
  constructor() {
    super();
    inject(DestroyRef).onDestroy(() => {
      this.active = false;
      this.generation++;
      this.reset();
      void this.dismissAlert?.();
    });
    let revision = this.session.revision();
    effect(() => {
      const next = this.session.revision();
      if (next !== revision) {
        revision = next;
        this.generation++;
        this.reset();
        this.busy.set(false);
        this.error.set('');
        this.message.set('');
        void this.dismissAlert?.();
      }
    });
  }
  ionViewWillEnter() {
    this.active = true;
    this.visible.set(true);
    // Ionic reattaches cached views outside the normal render schedule. Render
    // the guarded DOM before its entry/focus lifecycle can query the heading.
    this.detector.detectChanges();
    void this.load();
  }
  override async ionViewDidEnter() {
    const generation = this.generation;
    const revision = this.session.revision();
    this.detector.detectChanges();
    // @if creates ion-content during WillEnter, after Ionic's page-readiness
    // check. A connected heading is not focusable until its content slot exists.
    // This public Ionic method waits for that internal scroll element/render.
    const content = this.pageHost.nativeElement.querySelector<
      HTMLElement & Pick<IonContent, 'getScrollElement'>
    >('ion-content');
    if (content) await content.getScrollElement();
    if (this.current(generation, revision)) super.ionViewDidEnter();
  }
  ionViewWillLeave() {
    this.active = false;
    this.generation++;
    this.visible.set(false);
    this.reset();
    this.busy.set(false);
    this.error.set('');
    this.message.set('');
    void this.dismissAlert?.();
    this.detector.detectChanges();
  }
  protected abstract reset(): void;
  abstract load(): Promise<void>;
  protected mapError(error: unknown): string {
    return tournamentError(error);
  }
  protected current(generation: number, revision: number) {
    return this.active && generation === this.generation && revision === this.session.revision();
  }
  async run(work: (valid: () => boolean) => Promise<void>) {
    if (this.busy() || !this.active) return;
    const generation = this.generation;
    const revision = this.session.revision();
    const valid = () => this.current(generation, revision);
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      await work(valid);
    } catch (error) {
      if (valid()) this.error.set(this.mapError(error));
    } finally {
      if (valid()) this.busy.set(false);
    }
  }
}
