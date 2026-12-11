import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { StandingTone } from '../../core/proto/models';

@Component({
  selector: 'fc-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="'status tone-' + tone()"
    ><span class="status-dot" aria-hidden="true"></span>{{ label() }}</span
  >`,
})
export class StatusPill {
  readonly tone = input.required<StandingTone>();
  readonly label = input.required<string>();
}
