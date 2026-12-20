import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { sessionGuard } from './core/session/session-guard';

export const routes: Routes = [
  {
    path: 'join/:code',
    title: 'Unirse al torneo · FCMatch',
    loadComponent: () =>
      import('./features/tournaments/integrated-spectator-page').then(
        (m) => m.IntegratedSpectatorPage,
      ),
  },
  {
    path: 'espectador/:code',
    title: 'Torneo · FCMatch',
    data: { spectator: true },
    loadComponent: () =>
      import('./features/tournaments/integrated-spectator-page').then(
        (m) => m.IntegratedSpectatorPage,
      ),
  },
  {
    path: 'iniciar-sesion',
    title: 'Iniciar sesión · FCMatch',
    data: { mode: 'login' },
    loadComponent: () => import('./features/identity/auth-page').then((m) => m.AuthPage),
  },
  {
    path: 'registro',
    title: 'Crear cuenta · FCMatch',
    data: { mode: 'register' },
    loadComponent: () => import('./features/identity/auth-page').then((m) => m.AuthPage),
  },
  {
    path: 'recuperar-contrasena',
    title: 'Recuperar contraseña · FCMatch',
    data: { mode: 'forgot' },
    loadComponent: () => import('./features/identity/auth-page').then((m) => m.AuthPage),
  },
  {
    path: 'verificar-correo',
    title: 'Verificar correo · FCMatch',
    data: { mode: 'verification' },
    loadComponent: () => import('./features/identity/action-page').then((m) => m.ActionPage),
  },
  {
    path: 'restablecer-contrasena',
    title: 'Restablecer contraseña · FCMatch',
    data: { mode: 'reset' },
    loadComponent: () => import('./features/identity/action-page').then((m) => m.ActionPage),
  },
  {
    path: 'confirmar-cambio-correo',
    title: 'Confirmar correo · FCMatch',
    data: { mode: 'email-change' },
    loadComponent: () => import('./features/identity/action-page').then((m) => m.ActionPage),
  },
  {
    path: 'editar-perfil',
    title: 'Editar perfil · FCMatch',
    data: { mode: 'profile' },
    canActivate: [sessionGuard],
    loadComponent: () =>
      import('./features/identity/account-form-page').then((m) => m.AccountFormPage),
  },
  {
    path: 'cambiar-contrasena',
    title: 'Cambiar contraseña · FCMatch',
    data: { mode: 'password' },
    canActivate: [sessionGuard],
    loadComponent: () =>
      import('./features/identity/account-form-page').then((m) => m.AccountFormPage),
  },
  {
    path: 'cambiar-correo',
    title: 'Cambiar correo · FCMatch',
    data: { mode: 'email' },
    canActivate: [sessionGuard],
    loadComponent: () =>
      import('./features/identity/account-form-page').then((m) => m.AccountFormPage),
  },
  {
    path: 'usuarios/:publicId',
    title: 'Perfil · FCMatch',
    data: { publicView: true },
    loadComponent: () => import('./features/identity/profile-page').then((m) => m.ProfilePage),
  },
  {
    path: 'estado',
    title: 'Conexión · FCMatch',
    loadComponent: () => import('./features/infrastructure/status-page').then((m) => m.StatusPage),
  },
  { path: 'inicio', redirectTo: 'torneos', pathMatch: 'full' },
  {
    path: '',
    loadComponent: () => import('./features/identity-tabs').then((m) => m.IdentityTabs),
    children: [
      {
        path: 'torneos',
        title: 'Mis torneos · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () =>
          import('./features/tournaments/v2/tournament-list-page').then(
            (m) => m.TournamentListPage,
          ),
      },
      {
        path: 'torneos/crear',
        title: 'Crear torneo · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () =>
          import('./features/tournaments/v2/tournament-form-page').then(
            (m) => m.TournamentFormPage,
          ),
      },
      {
        path: 'torneos/:id/editar',
        title: 'Editar torneo · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () =>
          import('./features/tournaments/v2/tournament-form-page').then(
            (m) => m.TournamentFormPage,
          ),
      },
      {
        path: 'torneos/:id/iniciar',
        title: 'Iniciar torneo · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () =>
          import('./features/tournaments/v2/tournament-start-page').then(
            (m) => m.TournamentStartPage,
          ),
      },
      {
        path: 'torneos/:id/partidos/:matchId',
        title: 'Partido · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () =>
          import('./features/tournaments/v2/match-detail-page').then((m) => m.MatchDetailPage),
      },
      {
        path: 'partidos/:id',
        title: 'Partido · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () =>
          import('./features/tournaments/v2/match-detail-page').then((m) => m.MatchDetailPage),
      },
      {
        path: 'torneos/:id',
        title: 'Torneo · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () =>
          import('./features/tournaments/v2/tournament-page').then((m) => m.TournamentPage),
      },
      {
        path: 'amigos',
        title: 'Amigos · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () => import('./features/identity/amigos-page').then((m) => m.AmigosPage),
      },
      {
        path: 'avisos',
        title: 'Avisos · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () =>
          import('./features/notifications/notifications-page').then((m) => m.NotificationsPage),
      },
      {
        path: 'notificaciones',
        pathMatch: 'full',
        redirectTo: 'avisos',
      },
      {
        path: 'perfil',
        title: 'Mi perfil · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () => import('./features/identity/profile-page').then((m) => m.ProfilePage),
      },
      {
        path: 'buscar',
        pathMatch: 'full',
        redirectTo: () =>
          inject(Router).createUrlTree(['/amigos'], { queryParams: { vista: 'buscar' } }),
      },
      {
        path: 'ajustes',
        title: 'Ajustes · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () =>
          import('./features/identity/settings-page').then((m) => m.SettingsPage),
      },
      {
        path: 'ajustes/bloqueados',
        title: 'Usuarios bloqueados · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () =>
          import('./features/identity/bloqueados-page').then((m) => m.BloqueadosPage),
      },
      { path: '', pathMatch: 'full', redirectTo: 'torneos' },
    ],
  },
  { path: '**', redirectTo: 'perfil' },
];
