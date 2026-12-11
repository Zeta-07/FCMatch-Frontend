import { Injectable, inject, signal } from '@angular/core';
import { ToastController } from '@ionic/angular/toast-controller';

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
  private readonly toastController = inject(ToastController);
  private resolver: ((value: boolean) => void) | null = null;

  readonly dialog = signal<ConfirmOptions | null>(null);

  async notify(message: string, color: 'success' | 'danger' | 'medium' = 'medium'): Promise<void> {
    const toast = await this.toastController.create({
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
