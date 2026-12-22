import { requireGuest } from './session';
import { Routes } from '@angular/router';
import { Login } from './login';
const page = () => import('./pages').then((m) => m.Page);
export const routes: Routes = [
  {
    path: '',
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
  { path: 'login', component: Login, title: 'Sign in | Cala' },
  {
    path: 'flight',
    canActivate: [requireGuest],
    loadComponent: () => import('./flight').then((m) => m.Flight),
    title: 'Add itinerary | Cala',
  },
  { path: '**', redirectTo: 'login' },
];
