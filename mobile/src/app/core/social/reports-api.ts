import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url';
import { PROTECTED } from '../api/identity-api';
import type {
  CreateSafetyReportRequest,
  SafetyReportCategory,
  SafetyReportReceipt,
  SafetyReportTargetType,
} from '../api/types.gen';

export interface ReportCategoryOption {
  readonly code: SafetyReportCategory;
  readonly label: string;
}

export const REPORT_CATEGORIES: readonly ReportCategoryOption[] = [
  { code: 'harassment_discrimination_threats', label: 'Acoso, discriminación o amenazas' },
  { code: 'sexual_or_child_safety', label: 'Contenido sexual o riesgo para menores' },
  { code: 'impersonation_or_privacy', label: 'Suplantación o vulneración de privacidad' },
  { code: 'violence_or_offensive', label: 'Contenido violento u ofensivo' },
  { code: 'spam_or_other', label: 'Spam u otros motivos' },
];

export interface ReportTargetOption {
  readonly targetType: SafetyReportTargetType;
  readonly targetId: string;
  readonly label: string;
  readonly summary: string;
}

export interface ReportContext {
  readonly heading: string;
  readonly subject: string;
  readonly options: readonly ReportTargetOption[];
}

export function buildUserReportContext(user: {
  publicId: string;
  publicNumber: string;
  username: string;
  hasAvatar?: boolean;
}): ReportContext {
  const id = user.publicId || user.publicNumber;
  const options: ReportTargetOption[] = [
    {
      targetType: 'user',
      targetId: id,
      label: 'Usuario',
      summary: `@${user.username} · ID ${user.publicNumber}`,
    },
    {
      targetType: 'profile',
      targetId: id,
      label: 'Contenido del perfil',
      summary: `Nombre de usuario y liga de @${user.username}`,
    },
  ];
  if (user.hasAvatar !== false) {
    options.push({
      targetType: 'avatar',
      targetId: id,
      label: 'Avatar',
      summary: `Foto de perfil de @${user.username}`,
    });
  }
  return {
    heading: 'Denunciar usuario',
    subject: `@${user.username} · ID ${user.publicNumber}`,
    options,
  };
}

export function buildTournamentReportContext(tournament: {
  id: string;
  name: string;
  description?: string | null;
}): ReportContext {
  const options: ReportTargetOption[] = [
    {
      targetType: 'tournament_name',
      targetId: tournament.id,
      label: 'Nombre del torneo',
      summary: tournament.name,
    },
  ];
  if (tournament.description?.trim()) {
    options.push({
      targetType: 'tournament_description',
      targetId: tournament.id,
      label: 'Descripción del torneo',
      summary: `Descripción de «${tournament.name}»`,
    });
  }
  return {
    heading: 'Denunciar torneo',
    subject: tournament.name,
    options,
  };
}

export function buildEvidenceReportContext(evidence: {
  id: string;
  matchLabel: string;
}): ReportContext {
  return {
    heading: 'Denunciar evidencia',
    subject: evidence.matchLabel,
    options: [
      {
        targetType: 'match_evidence',
        targetId: evidence.id,
        label: 'Evidencia del partido',
        summary: `Imagen adjunta en ${evidence.matchLabel}`,
      },
    ],
  };
}

@Injectable({ providedIn: 'root' })
export class ReportsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  private options() {
    return {
      context: new HttpContext().set(PROTECTED, true),
      timeout: 15000,
      cache: 'no-store' as const,
    };
  }

  submit(body: CreateSafetyReportRequest): Promise<SafetyReportReceipt> {
    return firstValueFrom(
      this.http.post<SafetyReportReceipt>(`${this.base}/reports`, body, this.options()),
    );
  }
}
