import {
  requireAdmin,
  redirectAdmin,
  requireGuest,
  requirePending,
} from './session';
import { Routes } from '@angular/router';
const account = () => import('./account').then((m) => m.Account);
const page = () => import('./pages').then((m) => m.Page);
const transport = () => import('./transport').then((m) => m.Transport);
const adminRoutes: Routes = [
  'dashboard',
  'arrivals',
  'guests',
  'guests/:id',
  'transportation',
  'profile',
].map((path) => ({
  path: 'admin/' + path,
  canActivate: [requireAdmin],
  loadComponent: () => import('./admin/admin').then((m) => m.Admin),
  title: 'Monster Reservations | Cala',
}));
export const routes: Routes = [
  { path: 'admin', pathMatch: 'full', redirectTo: 'admin/dashboard' },
  ...adminRoutes,
  {
    path: 'transport/guest',
    loadComponent: transport,
    title: 'Guest pickup demo | Cala',
  },
  { path: 'transport', loadComponent: transport, title: 'Driver demo | Cala' },
  {
    path: '',
    canActivate: [redirectAdmin],
    pathMatch: 'full',
    loadComponent: page,
    title: 'Cala | Guest arrivals',
  },
  {
    path: 'itineraries',
    canActivate: [requireGuest],
    loadComponent: () => import('./trip-list').then((m) => m.TripList),
    title: 'List of itineraries | Cala',
  },
  {
    path: 'itineraries/:id/edit',
    canActivate: [requireGuest],
    loadComponent: () => import('./flight').then((m) => m.Flight),
    title: 'Edit itinerary | Cala',
  },
  {
    path: 'itineraries/:id',
    canActivate: [requireGuest],
    loadComponent: () => import('./trip-detail').then((m) => m.TripDetail),
    title: 'Itinerary details | Cala',
  },
  {
    path: 'profile',
    canActivate: [requireGuest],
    loadComponent: page,
    title: 'Profile | Cala',
  },
  { path: 'support', loadComponent: page, title: 'Support | Cala' },
  { path: 'about', loadComponent: page, title: 'About | Cala' },
  { path: 'blog', loadComponent: page, title: 'Blog | Cala' },
  { path: 'contact', loadComponent: page, title: 'Contact | Cala' },
  { path: 'signup', loadComponent: account, title: 'Create account | Cala' },
  {
    path: 'forgot-password',
    loadComponent: account,
    title: 'Reset password | Cala',
  },
  {
    path: 'verify-email',
    canActivate: [requirePending],
    loadComponent: account,
    title: 'Verify email | Cala',
  },
  {
    path: 'login',
    canActivate: [redirectAdmin],
    loadComponent: () => import('./login').then((m) => m.Login),
    title: 'Sign in | Cala',
  },
  {
    path: 'flight',
    canActivate: [requireGuest],
    loadComponent: () => import('./flight').then((m) => m.Flight),
    title: 'Add itinerary | Cala',
  },
  { path: '**', redirectTo: 'login' },
];
