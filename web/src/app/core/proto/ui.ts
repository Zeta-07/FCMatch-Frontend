import { Injectable, Injector, inject, signal } from '@angular/core';

export type ConfirmTone = 'primary' | 'success' | 'warning' | 'danger';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText: string;
  details?: string[];
  cancelText?: string;
  icon?: string;
  tone?: ConfirmTone;
  irreversible?: boolean;
}

@Injectable({ providedIn: 'root' })
export class UiService {
  private readonly injector = inject(Injector);
  private resolver: ((value: boolean) => void) | null = null;

  readonly dialog = signal<ConfirmOptions | null>(null);

  async notify(message: string, color: 'success' | 'danger' | 'medium' = 'medium'): Promise<void> {
    const { ToastController } = await import('@ionic/angular/toast-controller');
    const toast = await this.injector.get(ToastController).create({
      message,
      duration: 2200,
      position: 'bottom',
      color,
      buttons: [{ text: 'Cerrar', role: 'cancel' }],
    });
    await toast.present();
  }

  confirm(options: ConfirmOptions): Promise<boolean> {
    this.resolver?.(false);
    this.resolver = null;
    this.dialog.set(options);
    return new Promise<boolean>((resolve) => {
      this.resolver = resolve;
    });
  }

  resolveConfirm(value: boolean): void {
    const resolver = this.resolver;
    this.resolver = null;
    this.dialog.set(null);
    resolver?.(value);
  }
}
