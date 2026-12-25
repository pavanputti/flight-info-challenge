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
  'reservations',
  'partners',
  'activity',
  'profile',
].map((path) => ({
  path: 'admin/' + path,
  canActivate: [requireAdmin],
  loadComponent: () => import('./admin/admin').then((m) => m.Admin),
  title: 'Admin | Monster',
}));
export const routes: Routes = [
  { path: 'admin', pathMatch: 'full', redirectTo: 'admin/dashboard' },
  ...adminRoutes,
  {
    path: 'transport/guest',
    canMatch: [() => ['localhost', '127.0.0.1'].includes(location.hostname)],
    loadComponent: transport,
    title: 'Guest pickup demo | Monster',
  },
  {
    path: 'transport',
    canMatch: [() => ['localhost', '127.0.0.1'].includes(location.hostname)],
    loadComponent: transport,
    title: 'Driver demo | Monster',
  },
  {
    path: '',
    canActivate: [redirectAdmin],
    pathMatch: 'full',
    loadComponent: page,
    title: 'Monster | Guest arrivals',
  },
  {
    path: 'itineraries',
    canActivate: [requireGuest],
    loadComponent: () => import('./trip-list').then((m) => m.TripList),
    title: 'List of itineraries | Monster',
  },
  {
    path: 'itineraries/:id/edit',
    canActivate: [requireGuest],
    loadComponent: () => import('./flight').then((m) => m.Flight),
    title: 'Edit itinerary | Monster',
  },
  {
    path: 'itineraries/:id',
    canActivate: [requireGuest],
    loadComponent: () => import('./trip-detail').then((m) => m.TripDetail),
    title: 'Itinerary details | Monster',
  },
  {
    path: 'profile',
    canActivate: [requireGuest],
    loadComponent: page,
    title: 'Profile | Monster',
  },
  { path: 'support', loadComponent: page, title: 'Support | Monster' },
  { path: 'about', loadComponent: page, title: 'About | Monster' },
  { path: 'blog', loadComponent: page, title: 'Blog | Monster' },
  { path: 'contact', loadComponent: page, title: 'Contact | Monster' },
  { path: 'signup', loadComponent: account, title: 'Create account | Monster' },
  {
    path: 'forgot-password',
    loadComponent: account,
    title: 'Reset password | Monster',
  },
  {
    path: 'verify-email',
    canActivate: [requirePending],
    loadComponent: account,
    title: 'Verify email | Monster',
  },
  {
    path: 'login',
    canActivate: [redirectAdmin],
    loadComponent: () => import('./login').then((m) => m.Login),
    title: 'Sign in | Monster',
  },
  {
    path: 'flight',
    canActivate: [requireGuest],
    loadComponent: () => import('./flight').then((m) => m.Flight),
    title: 'Add itinerary | Monster',
  },
  { path: '**', redirectTo: 'login' },
];
