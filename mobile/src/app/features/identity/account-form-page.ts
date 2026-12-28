import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  disabled,
  email,
  form,
  FormField,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { IonButton } from '@ionic/angular/ion-button';
import { PageFrame } from '../../shared/identity/page-frame';
import { AccessiblePage } from '../../shared/identity/accessible-page';
import { TextField } from '../../shared/identity/text-field';
import { ProfileDetails } from '../../shared/identity/profile-details';
import { AvatarEditor } from '../../shared/identity/avatar-editor';
import { Feedback } from '../../shared/identity/feedback';
import { passwordValid } from '../../shared/identity/validators';
import { IdentityApi, identityError, MAIL_ACCEPTED } from '../../core/api/identity-api';
import { Session } from '../../core/session/session';

@Component({
  imports: [
    PageFrame,
    TextField,
    ProfileDetails,
    AvatarEditor,
    Feedback,
    FormField,
    IonButton,
    RouterLink,
  ],
  selector: 'app-account-form-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<fc-page-frame
    [narrow]="true"
    [profileEditor]="mode === 'profile'"
    [back]="mode === 'profile' ? '/perfil' : '/ajustes'"
  >
    <section class="identity-card account-card" [class.profile-editor-card]="mode === 'profile'">
      <h1>{{ title }}</h1>
      <p class="muted form-intro">
        {{
          mode === 'profile'
            ? 'Tu identidad en la competición.'
            : mode === 'email'
              ? 'Actualiza la dirección con la que accedes a FCMatch.'
              : 'Mantén protegido el acceso a tu cuenta.'
        }}
      </p>
      <fc-feedback [busy]="loading()" [error]="loadError()" />
      @if (loadError()) {
        <ion-button fill="outline" (click)="load()" [disabled]="loading()">Reintentar</ion-button>
      }
      @if (session.profile(); as own) {
        @if (mode === 'profile') {
          <fc-profile-details [profile]="own.profile" [editing]="true" />
          <div class="avatar-actions">
            <input
              #file
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              [disabled]="formDisabled()"
              (change)="upload($event)"
            />
            <ion-button fill="outline" (click)="file.click()" [disabled]="formDisabled()"
              >Cambiar foto</ion-button
            >
            @if (own.profile.avatar) {
              <ion-button fill="outline" (click)="removePhoto()" [disabled]="formDisabled()"
                >Quitar foto</ion-button
              >
            }
            <p class="muted">JPG, PNG o WebP · Máx. 5 MiB</p>
          </div>
          @if (pendingFile(); as photo) {
            <fc-avatar-editor
              [file]="photo"
              [busy]="avatarBusy()"
              [error]="avatarError()"
              (confirm)="saveAvatar($event.crop)"
              (dismiss)="cancelAvatar()"
            />
          }
        }
        <form
          (submit)="save($event)"
          (input)="message.set('')"
          novalidate
          [attr.aria-busy]="loading() || busy()"
        >
          @if (mode === 'profile') {
            <fc-text-field
              label="Usuario"
              autocomplete="username"
              helper="3–30 caracteres: letras, números y _."
              [formField]="fields.username"
            />
            <fc-text-field
              label="Liga (opcional)"
              [helper]="
                own.profile.leagueNameModerated
                  ? 'Tu liga anterior fue moderada. Puedes escribir una nueva o dejarla vacía.'
                  : ''
              "
              [formField]="fields.league"
            />
          } @else {
            @if (mode === 'email') {
              <dl class="account-current-email">
                <dt>Correo actual <span class="muted">· Privado</span></dt>
                <dd>{{ own.email }}</dd>
              </dl>
              <fc-text-field
                label="Nuevo correo"
                type="email"
                autocomplete="email"
                [formField]="fields.email"
              />
            }
            <fc-text-field
              label="Contraseña actual"
              type="password"
              autocomplete="current-password"
              [formField]="fields.current"
            />
            @if (mode === 'password') {
              <fc-text-field
                label="Nueva contraseña"
                type="password"
                autocomplete="new-password"
                helper="12–128 caracteres."
                [formField]="fields.password"
              />
              <fc-text-field
                label="Repetir contraseña"
                type="password"
                autocomplete="new-password"
                [formField]="fields.repeat"
              />
              <p class="form-notice">Se cerrarán todas las sesiones, incluida esta.</p>
            } @else {
              <p class="form-notice">Tu correo actual se mantiene hasta verificar el nuevo.</p>
            }
          }
          <fc-feedback [busy]="busy()" [error]="error()" [message]="message()" />
          <ion-button type="submit" expand="block" [disabled]="formDisabled()">{{
            mode === 'profile'
              ? 'Guardar cambios'
              : mode === 'password'
                ? 'Guardar contraseña'
                : 'Enviar enlace'
          }}</ion-button>
          <ion-button
            expand="block"
            fill="outline"
            [routerLink]="mode === 'profile' ? '/perfil' : '/ajustes'"
            [disabled]="busy()"
            >Cancelar</ion-button
          >
        </form>
      }
    </section>
  </fc-page-frame>`,
})
export class AccountFormPage extends AccessiblePage {
  private readonly api = inject(IdentityApi);
  private readonly router = inject(Router);
  readonly session = inject(Session);
  readonly mode = inject(ActivatedRoute).snapshot.data['mode'] as 'profile' | 'password' | 'email';
  readonly title =
    this.mode === 'profile'
      ? 'Editar perfil'
      : this.mode === 'password'
        ? 'Cambiar contraseña'
        : 'Cambiar correo';
  readonly busy = signal(false);
  readonly loading = signal(false);
  readonly pendingFile = signal<File | null>(null);
  readonly avatarBusy = signal(false);
  readonly avatarError = signal('');
  private readonly ready = signal(false);
  readonly formDisabled = computed(() => this.busy() || this.loading() || !this.ready());
  private active = false;
  private version = 0;
  readonly loadError = signal('');
  readonly error = signal('');
  readonly message = signal('');
  readonly model = signal({
    username: '',
    league: '',
    email: '',
    current: '',
    password: '',
    repeat: '',
  });
  readonly fields = form(this.model, (p) => {
    disabled(p, () => this.formDisabled());
    if (this.mode === 'profile') {
      validate(p.username, ({ value }) =>
        /^[A-Za-z0-9_]{3,30}$/.test(value())
          ? undefined
          : { kind: 'username', message: 'Usa 3–30 letras, números o _.' },
      );
      validate(p.league, ({ value }) =>
        [...value().trim()].length <= 100 && !/[\p{Cc}\p{Cs}<>]/u.test(value())
          ? undefined
          : { kind: 'league', message: 'Usa hasta 100 caracteres de texto.' },
      );
    } else {
      required(p.current, { message: 'Escribe tu contraseña actual.' });
      if (this.mode === 'email') {
        required(p.email, { message: 'Escribe el nuevo correo.' });
        email(p.email, { message: 'Escribe un correo válido.' });
      } else {
        validate(p.password, ({ value }) =>
          passwordValid(value())
            ? undefined
            : { kind: 'password', message: 'Usa entre 12 y 128 caracteres.' },
        );
        validate(p.repeat, ({ value, valueOf }) =>
          value() === valueOf(p.password)
            ? undefined
            : { kind: 'match', message: 'Las contraseñas no coinciden.' },
        );
      }
    }
  });
  async load() {
    // Initialize once per visit. A second load must never replace an editable draft.
    if (!this.active || this.ready() || this.busy() || this.loading()) return;
    const version = ++this.version;
    const revision = this.session.revision();
    this.loading.set(true);
    this.loadError.set('');
    try {
      const own = await this.api.own();
      if (!this.current(version, revision)) return;
      this.session.profile.set(own);
      this.model.set({
        username: own.profile.username,
        league: own.profile.leagueNameModerated ? '' : (own.profile.leagueName ?? ''),
        email: '',
        current: '',
        password: '',
        repeat: '',
      });
      this.ready.set(true);
    } catch (error) {
      if (this.current(version, revision)) this.loadError.set(identityError(error));
    } finally {
      if (this.current(version, revision)) this.loading.set(false);
    }
  }
  ionViewWillEnter() {
    if (this.active) return;
    this.active = true;
    void this.load();
  }
  private current(version: number, revision: number) {
    return this.active && version === this.version && revision === this.session.revision();
  }
  private async run(work: (current: () => boolean) => Promise<unknown>, message: string) {
    if (this.formDisabled()) return;
    const version = this.version;
    const revision = this.session.revision();
    const current = () => this.current(version, revision);
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      const confirmed = await work(current);
      if (current() && confirmed !== false) this.message.set(message);
    } catch (error) {
      if (current())
        this.error.set(
          error instanceof Error && error.message === 'PROFILE_SAVE_MISMATCH'
            ? 'No se confirmaron los cambios enviados. Revisa los datos antes de reintentar.'
            : identityError(error),
        );
    } finally {
      if (current()) this.busy.set(false);
    }
  }
  save(event: Event) {
    event.preventDefault();
    if (this.formDisabled()) return;
    const version = this.version;
    const revision = this.session.revision();
    this.fields().markAsTouched();
    void submit(this.fields, async () => {
      if (!this.current(version, revision) || this.formDisabled()) return;
      const v = { ...this.model() };
      await this.run(
        async (current) => {
          if (this.mode === 'profile') {
            const edit = { username: v.username, leagueName: v.league.trim() || null };
            const saved = await this.api.patch(edit);
            if (!current()) return false;
            if (
              saved.profile.username !== edit.username ||
              saved.profile.leagueName !== edit.leagueName
            )
              throw new Error('PROFILE_SAVE_MISMATCH');
            this.session.profile.set(saved);
            return this.model().username === v.username && this.model().league === v.league;
          } else if (this.mode === 'email')
            await this.api.requestEmail({ newEmail: v.email.trim(), currentPassword: v.current });
          else {
            await this.api.changePassword({ currentPassword: v.current, newPassword: v.password });
            if (!current()) return false;
            this.session.closed();
            this.session.notice.set('Contraseña actualizada.');
            await this.router.navigateByUrl('/iniciar-sesion', { replaceUrl: true });
          }
          return true;
        },
        this.mode === 'email'
          ? MAIL_ACCEPTED
          : this.mode === 'password'
            ? 'Contraseña actualizada.'
            : 'Cambios guardados.',
      );
      if (!this.current(version, revision)) return;
      this.fields.current().reset('');
      this.fields.password().reset('');
      this.fields.repeat().reset('');
    });
  }
  upload(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.formDisabled()) return;
    this.error.set('');
    if (file.size > 5242880) {
      this.error.set('La foto supera los 5 MiB. Elige una imagen más pequeña.');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.error.set('Selecciona una imagen JPG, PNG o WebP.');
      return;
    }
    this.avatarError.set('');
    this.message.set('');
    this.pendingFile.set(file);
  }
  cancelAvatar() {
    this.pendingFile.set(null);
    this.avatarError.set('');
    if (!this.avatarBusy()) this.message.set('Cambio de foto cancelado.');
  }
  async saveAvatar(crop: string) {
    const file = this.pendingFile();
    if (!file || this.avatarBusy()) return;
    this.avatarBusy.set(true);
    this.avatarError.set('');
    const version = this.version;
    const revision = this.session.revision();
    try {
      await this.api.avatar(file, crop);
      if (!this.current(version, revision)) return;
      const own = await this.api.own();
      if (!this.current(version, revision)) return;
      this.session.profile.set(own);
      this.pendingFile.set(null);
      this.message.set('Foto actualizada.');
    } catch (error) {
      if (this.current(version, revision)) this.avatarError.set(identityError(error));
    } finally {
      if (this.current(version, revision)) this.avatarBusy.set(false);
    }
  }
  removePhoto() {
    void this.run(async (current) => {
      await this.api.removeAvatar();
      if (!current()) return;
      const own = await this.api.own();
      if (current()) this.session.profile.set(own);
    }, 'Foto eliminada.');
  }
  ionViewWillLeave() {
    this.active = false;
    ++this.version;
    this.ready.set(false);
    this.loading.set(false);
    this.busy.set(false);
    this.loadError.set('');
    this.model.set({ username: '', league: '', email: '', current: '', password: '', repeat: '' });
    this.error.set('');
    this.message.set('');
    this.pendingFile.set(null);
    this.avatarError.set('');
    this.avatarBusy.set(false);
  }
}
