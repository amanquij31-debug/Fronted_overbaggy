import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './auth';
import { AvisosComponent } from './errores';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AvisosComponent],
  template: `
    <header class="barra">
      <nav class="contenedor barra__in" aria-label="Principal">
        <a class="marca" routerLink="/productos">Overbaggy</a>
        <ul>
          @if (auth.logueado()) {
            <li><a routerLink="/productos" routerLinkActive="activo">Productos</a></li>
            @if (auth.esAdmin()) {
              <li><a routerLink="/admin" routerLinkActive="activo">Admin</a></li>
            }
            <li><button class="enlace" type="button" (click)="auth.salir()">Salir ({{ auth.usuario() }})</button></li>
          } @else {
            <li><a routerLink="/login" routerLinkActive="activo">Ingresar</a></li>
            <li><a routerLink="/registro" routerLinkActive="activo">Crear cuenta</a></li>
          }
        </ul>
      </nav>
    </header>
    <main class="contenedor"><router-outlet /></main>
    <footer class="pie contenedor"><p>Overbaggy · Lima, Perú</p></footer>
    <app-avisos />
  `,
})
export class AppComponent {
  auth = inject(AuthService);
}
