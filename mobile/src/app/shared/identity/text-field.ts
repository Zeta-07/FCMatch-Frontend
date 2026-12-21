import {
  afterRenderEffect,
  afterNextRender,
  Component,
  computed,
  effect,
  input,
  inject,
  Injector,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { FormValueControl, ValidationError } from '@angular/forms/signals';
import { IonInput } from '@ionic/angular/ion-input';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { eyeOutline, eyeOffOutline } from 'ionicons/icons';

let nextField = 0;

@Component({
  selector: 'fc-text-field',
  imports: [IonInput, IonButton, IonIcon],
  host: { '[class.invalid]': 'touched() && invalid()' },
  styles: `
    :host ion-input {
      --border-color: var(--ion-border-color);
      --border-radius: var(--arena-radius-control);
      --background: var(--arena-input-surface);
    }
    :host(.invalid) ion-input {
      --border-color: var(--status-danger);
    }
    .password-toggle {
      min-width: 44px;
      min-height: 44px;
      width: 44px;
      height: 44px;
      --padding-start: 0;
      --padding-end: 0;
    }
    .password-toggle::part(native) {
      min-width: 44px;
      min-height: 44px;
    }
    /* IonInput creates this light-DOM input outside Angular's emulated view.
       Scope the exception to this field and only Edge's reveal, not autofill. */
    :host ::ng-deep > ion-input input[type='password']::-ms-reveal {
      display: none;
    }
    .field-hint {
      margin: 0.5rem 0 0;
      font-size: 0.875rem;
      color: var(--text-secondary);
    }
    .field-error {
      color: var(--text-primary);
      border-inline-start: 3px solid var(--status-danger);
      padding-inline-start: 0.5rem;
    }
  `,
  template: `<ion-input
      #control
      fill="outline"
      labelPlacement="stacked"
      [label]="label()"
      [type]="type() === 'password' && visible() ? 'text' : type()"
      [attr.type]="type() === 'password' && visible() ? 'text' : type()"
      [clearOnEdit]="type() === 'password' ? false : undefined"
      [autocomplete]="autocomplete()"
      [value]="value()"
      (ionInput)="value.set($event.detail.value ?? '')"
      (ionBlur)="touch.emit()"
      [disabled]="disabled()"
      [readonly]="readonly()"
      [required]="required()"
      [name]="name()"
      autocapitalize="off"
      [spellcheck]="false"
    >
      @if (type() === 'password') {
        <ion-button
          slot="end"
          class="password-toggle"
          fill="clear"
          type="button"
          (pointerdown)="preserveInputFocus($event)"
          (click)="toggleVisibility()"
          [disabled]="disabled()"
          [attr.aria-pressed]="visible()"
          [attr.aria-label]="(visible() ? 'Ocultar ' : 'Mostrar ') + label().toLowerCase()"
          ><ion-icon slot="icon-only" [icon]="visible() ? eyeOff : eye" aria-hidden="true"
        /></ion-button>
      }
    </ion-input>
    @if (touched() && invalid()) {
      <p class="field-hint field-error" [id]="descriptionId" role="alert">{{ message() }}</p>
    } @else if (helper()) {
      <p class="field-hint" [id]="descriptionId">{{ helper() }}</p>
    }`,
})
export class TextField implements FormValueControl<string> {
  readonly eye = eyeOutline;
  readonly eyeOff = eyeOffOutline;
  readonly value = model('');
  readonly visible = signal(false);
  readonly label = input.required<string>();
  readonly type = input<'text' | 'email' | 'password' | 'search'>('text');
  readonly autocomplete = input<'off' | 'username' | 'email' | 'current-password' | 'new-password'>(
    'off',
  );
  readonly helper = input('');
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly required = input(false);
  readonly name = input('');
  readonly touched = input(false);
  readonly invalid = input(false);
  readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);
  readonly touch = output<void>();
  readonly message = computed(() => this.errors()[0]?.message ?? 'Revisa este campo.');
  readonly descriptionId = `fc-field-description-${++nextField}`;
  private readonly control = viewChild.required<IonInput>('control');
  private readonly injector = inject(Injector);
  private toggleVersion = 0;
  constructor() {
    effect(() => {
      if (!this.value()) this.visible.set(false);
    });
    // Ionic's Angular CVA manages ion-invalid classes for NgControl, not Signal Forms.
    // Render explicit feedback and associate it with the actual native input instead.
    afterRenderEffect(() => {
      const invalid = this.touched() && this.invalid();
      const described = invalid || this.helper();
      void this.control()
        .getInputElement()
        .then((input) => {
          input.setAttribute('aria-invalid', String(invalid));
          if (described) input.setAttribute('aria-describedby', this.descriptionId);
          else input.removeAttribute('aria-describedby');
        });
    });
  }
  focus() {
    void this.control().setFocus();
  }
  preserveInputFocus(event: PointerEvent) {
    // Prevent only the pointer's focus transfer. Keyboard Tab/Space/Enter retain
    // native button behavior, including staying on the button after activation.
    const input = (event.currentTarget as HTMLElement).closest('ion-input')?.querySelector('input');
    if (event.button === 0 && input === document.activeElement) event.preventDefault();
  }
  async toggleVisibility() {
    if (this.disabled() || this.type() !== 'password') return;
    const input = await this.control().getInputElement();
    const selection = [input.selectionStart, input.selectionEnd, input.selectionDirection] as const;
    const active = document.activeElement;
    const value = input.value;
    const version = ++this.toggleVersion;
    this.visible.set(!this.visible());
    // Wait for Angular and Ionic's async property rendering. Never write the
    // value, emit input/change, focus a keyboard user, or restore stale edits.
    afterNextRender(
      () => {
        requestAnimationFrame(() => {
          if (
            version !== this.toggleVersion ||
            !input.isConnected ||
            this.disabled() ||
            input.value !== value ||
            document.activeElement !== active ||
            selection[0] === null ||
            selection[1] === null
          )
            return;
          input.setSelectionRange(selection[0], selection[1], selection[2] ?? undefined);
        });
      },
      { injector: this.injector },
    );
  }
}
