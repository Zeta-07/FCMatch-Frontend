import { Injectable, signal } from '@angular/core';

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
export class ConfirmService {
  private resolver: ((value: boolean) => void) | null = null;
  readonly dialog = signal<ConfirmOptions | null>(null);

  confirm(options: ConfirmOptions): Promise<boolean> {
    this.resolver?.(false);
    this.resolver = null;
    this.dialog.set(options);
    return new Promise<boolean>((resolve) => {
      this.resolver = resolve;
    });
  }

  resolve(value: boolean): void {
    const resolver = this.resolver;
    this.resolver = null;
    this.dialog.set(null);
    resolver?.(value);
  }
}
