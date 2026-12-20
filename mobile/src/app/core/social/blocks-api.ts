import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { PROTECTED } from '../api/identity-api';
import type { BlockUserResult, BlockedUsersPage } from '../api/types.gen';

@Injectable({ providedIn: 'root' })
export class BlocksApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  private options() {
    return {
      context: new HttpContext().set(PROTECTED, true),
      timeout: 15000,
      cache: 'no-store' as const,
    };
  }

  listBlocked(page = 1, limit = 4): Promise<BlockedUsersPage> {
    return firstValueFrom(
      this.http.get<BlockedUsersPage>(`${this.base}/blocks`, {
        ...this.options(),
        params: { page: String(page), limit: String(limit) },
      }),
    );
  }

  block(targetPublicId: string): Promise<BlockUserResult> {
    return firstValueFrom(
      this.http.post<BlockUserResult>(`${this.base}/blocks`, { targetPublicId }, this.options()),
    );
  }

  unblock(publicId: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.base}/blocks/${encodeURIComponent(publicId)}`, this.options()),
    );
  }
}
