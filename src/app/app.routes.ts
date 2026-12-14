import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent),
  },
  {
    path: 'goals',
    loadComponent: () => import('./features/goals/goals.component').then(m => m.GoalsComponent),
  },
  {
    // Goals used to live per month; old month links open the single list.
    path: 'goals/:monthKey',
    redirectTo: 'goals',
  },
  {
    path: 'wallet',
    loadComponent: () => import('./features/wallet/wallet-dashboard.component').then(m => m.WalletDashboardComponent),
  },
  {
    path: 'wallet/:monthKey',
    loadComponent: () => import('./features/wallet/wallet-month-detail.component').then(m => m.WalletMonthDetailComponent),
  },
  {
    path: 'english',
    loadComponent: () => import('./features/english/english.component').then(m => m.EnglishComponent),
  },
  {
    path: 'comments',
    loadComponent: () => import('./features/comments/comments.component').then(m => m.CommentsComponent),
  },
  {
    path: '**',
    loadComponent: () => import('./shared/components/not-found/not-found.component').then(m => m.NotFoundComponent),
  },
];
