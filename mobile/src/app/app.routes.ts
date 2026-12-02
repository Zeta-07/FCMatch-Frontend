import { Routes } from '@angular/router';
import { sessionGuard } from './core/session/session-guard';

export const routes: Routes = [
  {
    path: 'join/:code',
    title: 'Unirse al torneo · FCMatch',
    loadComponent: () =>
      import('./features/tournaments/join-tournament-page').then((m) => m.JoinTournamentPage),
  },
  {
    path: 'espectador/:code',
    title: 'Torneo · FCMatch',
    data: { spectator: true },
    loadComponent: () =>
      import('./features/tournaments/join-tournament-page').then((m) => m.JoinTournamentPage),
  },
  {
    path: 'torneos/crear',
    title: 'Crear torneo · FCMatch',
    canActivate: [sessionGuard],
    loadComponent: () =>
      import('./features/tournaments/tournament-form-page').then((m) => m.TournamentFormPage),
  },
  {
    path: 'torneos/:id/editar',
    title: 'Editar torneo · FCMatch',
    canActivate: [sessionGuard],
    loadComponent: () =>
      import('./features/tournaments/tournament-form-page').then((m) => m.TournamentFormPage),
  },
  {
    path: 'torneos/:id',
    title: 'Torneo · FCMatch',
    canActivate: [sessionGuard],
    loadComponent: () =>
      import('./features/tournaments/tournament-page').then((m) => m.TournamentPage),
  },
  {
    path: 'partidos/:id',
    title: 'Partido — FCMatch',
    canActivate: [sessionGuard],
    loadComponent: () => import('./features/tournaments/match-page').then((m) => m.MatchPage),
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
          import('./features/tournaments/tournaments-page').then((m) => m.TournamentsPage),
      },
      {
        path: 'notificaciones',
        title: 'Notificaciones · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () =>
          import('./features/notifications/notifications-page').then((m) => m.NotificationsPage),
      },
      {
        path: 'perfil',
        title: 'Mi perfil · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () => import('./features/identity/profile-page').then((m) => m.ProfilePage),
      },
      {
        path: 'buscar',
        title: 'Buscar usuarios · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () => import('./features/identity/search-page').then((m) => m.SearchPage),
      },
      {
        path: 'ajustes',
        title: 'Ajustes · FCMatch',
        canActivate: [sessionGuard],
        loadComponent: () =>
          import('./features/identity/settings-page').then((m) => m.SettingsPage),
      },
      { path: '', pathMatch: 'full', redirectTo: 'torneos' },
    ],
  },
  { path: '**', redirectTo: 'perfil' },
];
