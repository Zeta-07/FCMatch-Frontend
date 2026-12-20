import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { IonAvatar } from '@ionic/angular/ion-avatar';
import { IonIcon } from '@ionic/angular/ion-icon';
import { personOutline } from 'ionicons/icons';
import { safeAvatar } from '../identity/validators';

@Component({
  selector: 'fc-social-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonAvatar, IonIcon],
  template: `<ion-avatar class="social-avatar" [class.is-generic]="showGeneric()">
    @if (showGeneric()) {
      <ion-icon [icon]="personIcon" aria-hidden="true" />
    } @else if (safeUrl() && !failed()) {
      <img [src]="safeUrl()" alt="" referrerpolicy="no-referrer" (error)="failed.set(true)" />
    } @else {
      <span aria-hidden="true">{{ initials() }}</span>
    }
  </ion-avatar>`,
})
export class SocialAvatar {
  readonly personIcon = personOutline;
  readonly username = input('');
  readonly avatarUrl = input<string | null | undefined>(null);
  readonly suppressed = input(false);
  readonly generic = input(false);
  readonly failed = signal(false);

  readonly showGeneric = computed(() => this.generic() || this.suppressed());
  readonly safeUrl = computed(() =>
    this.showGeneric() ? '' : safeAvatar(this.avatarUrl() ?? undefined),
  );
  readonly initials = computed(() => {
    const clean = this.username().trim();
    return clean ? [...clean].slice(0, 2).join('').toUpperCase() : '?';
  });

  constructor() {
    effect(() => {
      this.avatarUrl();
      this.suppressed();
      this.generic();
      this.failed.set(false);
    });
  }
}
