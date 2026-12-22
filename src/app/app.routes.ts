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
    loadComponent: page,
    title: 'Itineraries | Cala',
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
    title: 'Flight details | Cala',
  },
  { path: '**', redirectTo: 'login' },
];
