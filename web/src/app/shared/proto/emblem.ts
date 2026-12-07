import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular/ion-icon';
import { footballOutline, shieldOutline, trophyOutline } from 'ionicons/icons';
import { TournamentBadge } from '../../core/proto/models';

@Component({
  selector: 'fc-emblem',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon],
  template: `<span [class]="'emblem emblem-' + size() + ' badge-' + badge()" aria-hidden="true">
    <ion-icon [icon]="icon()" />
  </span>`,
})
export class Emblem {
  readonly badge = input.required<TournamentBadge>();
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly icon = computed(() => {
    if (this.badge() === 'trophy') return trophyOutline;
    if (this.badge() === 'shield') return shieldOutline;
    return footballOutline;
  });
}
