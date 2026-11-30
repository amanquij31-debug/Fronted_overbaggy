import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './auth';
import { LoginComponent, RegistroComponent } from './cuenta';
import { ProductoDetalleComponent, ProductoListaComponent } from './catalogo';
import { AdminCategoriasComponent, AdminComponent, AdminProductosComponent } from './admin';

export const routes: Routes = [
  { path: '', redirectTo: 'productos', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  { path: 'registro', component: RegistroComponent },
  {
    path: 'productos',
    canActivate: [authGuard], // la API exige token incluso para GET /productos
    children: [
      { path: '', component: ProductoListaComponent },
      { path: ':id', component: ProductoDetalleComponent },
    ],
  },
  {
    path: 'admin',
    canActivate: [authGuard, adminGuard],
    component: AdminComponent,
    children: [
      { path: '', redirectTo: 'productos', pathMatch: 'full' },
      { path: 'productos', component: AdminProductosComponent },
      { path: 'categorias', component: AdminCategoriasComponent },
    ],
  },
  { path: '**', redirectTo: 'productos' },
];
