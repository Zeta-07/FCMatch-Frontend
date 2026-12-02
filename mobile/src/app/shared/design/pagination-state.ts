import { Injectable } from '@angular/core';

/** Conserva la página de cada lista al volver desde un detalle. */
@Injectable({ providedIn: 'root' })
export class PaginationState {
  private readonly pages = new Map<string, number>();
  get(key: string) {
    return this.pages.get(key) ?? 1;
  }
  set(key: string, page: number) {
    this.pages.set(key, Math.max(1, Math.trunc(page)));
  }
}
