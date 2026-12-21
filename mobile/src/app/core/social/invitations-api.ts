import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { PROTECTED } from '../api/identity-api';
import type {
  AcceptTournamentInvitationResult,
  EligibleFriendsPage,
  TournamentInvitationItem,
  TournamentInvitationsPage,
} from '../api/types.gen';

@Injectable({ providedIn: 'root' })
export class InvitationsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  private options() {
    return {
      context: new HttpContext().set(PROTECTED, true),
      timeout: 15000,
      cache: 'no-store' as const,
    };
  }

  listMyInvitations(
    status: 'pending' | 'history' = 'pending',
    page = 1,
    limit = 4,
  ): Promise<TournamentInvitationsPage> {
    return firstValueFrom(
      this.http.get<TournamentInvitationsPage>(`${this.base}/invitations`, {
        ...this.options(),
        params: { status, page: String(page), limit: String(limit) },
      }),
    );
  }

  getMyInvitation(id: string): Promise<TournamentInvitationItem> {
    return firstValueFrom(
      this.http.get<TournamentInvitationItem>(
        `${this.base}/invitations/${encodeURIComponent(id)}`,
        this.options(),
      ),
    );
  }

  acceptInvitation(id: string): Promise<AcceptTournamentInvitationResult> {
    return firstValueFrom(
      this.http.post<AcceptTournamentInvitationResult>(
        `${this.base}/invitations/${encodeURIComponent(id)}/accept`,
        {},
        this.options(),
      ),
    );
  }

  rejectInvitation(id: string): Promise<TournamentInvitationItem> {
    return firstValueFrom(
      this.http.post<TournamentInvitationItem>(
        `${this.base}/invitations/${encodeURIComponent(id)}/reject`,
        {},
        this.options(),
      ),
    );
  }

  listTournamentInvitations(
    tournamentId: string,
    status: 'pending' | 'history' = 'pending',
    page = 1,
    limit = 4,
  ): Promise<TournamentInvitationsPage> {
    return firstValueFrom(
      this.http.get<TournamentInvitationsPage>(
        `${this.base}/tournaments/${encodeURIComponent(tournamentId)}/invitations`,
        {
          ...this.options(),
          params: { status, page: String(page), limit: String(limit) },
        },
      ),
    );
  }

  sendTournamentInvitation(
    tournamentId: string,
    targetPublicId: string,
  ): Promise<TournamentInvitationItem> {
    return firstValueFrom(
      this.http.post<TournamentInvitationItem>(
        `${this.base}/tournaments/${encodeURIComponent(tournamentId)}/invitations`,
        { targetPublicId },
        this.options(),
      ),
    );
  }

  listEligibleFriends(
    tournamentId: string,
    query = '',
    page = 1,
    limit = 4,
  ): Promise<EligibleFriendsPage> {
    const trimmed = query.trim();
    return firstValueFrom(
      this.http.get<EligibleFriendsPage>(
        `${this.base}/tournaments/${encodeURIComponent(tournamentId)}/invitations/eligible-friends`,
        {
          ...this.options(),
          params: {
            ...(trimmed ? { query: trimmed } : {}),
            page: String(page),
            limit: String(limit),
          },
        },
      ),
    );
  }

  revokeTournamentInvitation(
    tournamentId: string,
    invitationId: string,
  ): Promise<TournamentInvitationItem> {
    return firstValueFrom(
      this.http.post<TournamentInvitationItem>(
        `${this.base}/tournaments/${encodeURIComponent(tournamentId)}/invitations/${encodeURIComponent(invitationId)}/revoke`,
        {},
        this.options(),
      ),
    );
  }
}
