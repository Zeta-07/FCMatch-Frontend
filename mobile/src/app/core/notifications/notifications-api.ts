import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { PROTECTED } from '../api/identity-api';
import type {
  Notification,
  NotificationsPage,
  UnreadNotificationCount,
  NotificationsUpdated,
  NotificationsDeleted,
} from '../api/types.gen';

export type NotificationFilter = 'all' | 'unread' | 'read';

@Injectable({ providedIn: 'root' })
export class NotificationsApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_BASE_URL)}/notifications`;
  private options() {
    return {
      context: new HttpContext().set(PROTECTED, true),
      timeout: 15000,
      cache: 'no-store' as const,
    };
  }
  list(filter: NotificationFilter, cursor?: string, limit = 20) {
    let params = new HttpParams().set('filter', filter).set('limit', limit);
    if (cursor) params = params.set('cursor', cursor);
    return firstValueFrom(
      this.http.get<NotificationsPage>(this.base, { ...this.options(), params }),
    );
  }
  count() {
    return firstValueFrom(
      this.http.get<UnreadNotificationCount>(`${this.base}/unread-count`, this.options()),
    );
  }
  markRead(id: string) {
    return firstValueFrom(
      this.http.patch<Notification>(
        `${this.base}/${encodeURIComponent(id)}/read`,
        {},
        this.options(),
      ),
    );
  }
  markAllRead() {
    return firstValueFrom(
      this.http.post<NotificationsUpdated>(`${this.base}/read-all`, {}, this.options()),
    );
  }
  deleteRead() {
    return firstValueFrom(
      this.http.delete<NotificationsDeleted>(`${this.base}/read`, this.options()),
    );
  }
}
