import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { PROTECTED } from '../api/identity-api';
import type { FriendRequestItem, FriendRequestsPage, FriendsPage } from '../api/types.gen';

@Injectable({ providedIn: 'root' })
export class FriendsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  private options() {
    return {
      context: new HttpContext().set(PROTECTED, true),
      timeout: 15000,
      cache: 'no-store' as const,
    };
  }

  listFriends(page = 1, limit = 4): Promise<FriendsPage> {
    return firstValueFrom(
      this.http.get<FriendsPage>(`${this.base}/friends`, {
        ...this.options(),
        params: { page: String(page), limit: String(limit) },
      }),
    );
  }

  removeFriend(publicId: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(
        `${this.base}/friends/${encodeURIComponent(publicId)}`,
        this.options(),
      ),
    );
  }

  listRequests(
    direction: 'received' | 'sent',
    status: 'pending' | 'resolved' = 'pending',
    page = 1,
    limit = 4,
  ): Promise<FriendRequestsPage> {
    return firstValueFrom(
      this.http.get<FriendRequestsPage>(`${this.base}/friends/requests`, {
        ...this.options(),
        params: {
          direction,
          status,
          page: String(page),
          limit: String(limit),
        },
      }),
    );
  }

  getRequest(id: string): Promise<FriendRequestItem> {
    return firstValueFrom(
      this.http.get<FriendRequestItem>(
        `${this.base}/friends/requests/${encodeURIComponent(id)}`,
        this.options(),
      ),
    );
  }

  sendRequest(targetPublicId: string): Promise<FriendRequestItem> {
    return firstValueFrom(
      this.http.post<FriendRequestItem>(
        `${this.base}/friends/requests`,
        { targetPublicId },
        this.options(),
      ),
    );
  }

  acceptRequest(id: string): Promise<FriendRequestItem> {
    return firstValueFrom(
      this.http.post<FriendRequestItem>(
        `${this.base}/friends/requests/${encodeURIComponent(id)}/accept`,
        {},
        this.options(),
      ),
    );
  }

  rejectRequest(id: string): Promise<FriendRequestItem> {
    return firstValueFrom(
      this.http.post<FriendRequestItem>(
        `${this.base}/friends/requests/${encodeURIComponent(id)}/reject`,
        {},
        this.options(),
      ),
    );
  }

  cancelRequest(id: string): Promise<FriendRequestItem> {
    return firstValueFrom(
      this.http.post<FriendRequestItem>(
        `${this.base}/friends/requests/${encodeURIComponent(id)}/cancel`,
        {},
        this.options(),
      ),
    );
  }
}
