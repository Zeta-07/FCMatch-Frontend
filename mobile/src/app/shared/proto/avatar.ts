import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular/ion-icon';
import { personOutline } from 'ionicons/icons';
import { Player } from '../../core/proto/models';

@Component({
  selector: 'fc-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonIcon],
  template: `@if (suppressed()) {
      <span [class]="'avatar avatar-' + size() + ' avatar--suppressed'" aria-hidden="true">
        <ion-icon [icon]="personIcon" />
      </span>
    } @else {
      <span [class]="'avatar avatar-' + size() + ' avatar-tone-' + tone()" aria-hidden="true">{{
        initials()
      }}</span>
    }`,
})
export class Avatar {
  readonly personIcon = personOutline;
  readonly player = input.required<Player>();
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly suppressed = computed(() => Boolean(this.player().avatarSuppressed));
  readonly initials = computed(() => {
    const name = this.player().username;
    const caps = name.match(/[A-Z]/g) ?? [];
    return (caps.length >= 2 ? caps[0] + caps[1] : name.slice(0, 2)).toUpperCase();
  });
  readonly tone = computed(() => ((this.player().tone - 1) % 6) + 1);
}
