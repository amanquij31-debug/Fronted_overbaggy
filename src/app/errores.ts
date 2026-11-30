import { Component, Injectable, inject, signal } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

// ---------- S16: manejo global de errores (lado Angular) ----------
// Espejo del JSON que arma ApiExceptionHandler.java en el backend. Si cambias uno, cambia el otro.
export interface ApiError {
  timestamp: string;
  status: number;
  mensaje: string;
}

/** Convierte un HttpErrorResponse en un texto entendible para la persona usuaria. */
export function mensajeDeError(e: HttpErrorResponse, porDefecto = 'Ocurrió un error inesperado.'): string {
  const delBackend = (e.error as Partial<ApiError> | null)?.mensaje;
  switch (true) {
    case e.status === 0:
      return 'No hay conexión con el servidor. Revisa que el backend esté encendido y que CORS permita http://localhost:4200.';
    case e.status === 401:
      return 'Tu sesión expiró o no es válida. Ingresa de nuevo.';
    case e.status === 403:
      return 'No tienes permiso para realizar esta acción.';
    case e.status >= 500:
      return 'Error en el servidor. Intenta de nuevo en unos minutos.';
    case e.status === 404:
      return typeof delBackend === 'string' ? delBackend : 'No se encontró el recurso (revisa la ruta de la API).';
    case e.status === 409:
      return typeof delBackend === 'string' ? delBackend : 'Ya existe un registro con esos datos.';
    case e.status === 400:
      return typeof delBackend === 'string' ? delBackend : 'Datos inválidos. Revisa los campos.';
    default:
      return porDefecto;
  }
}

/** Solo para formularios: el 400 (validación) se muestra dentro del formulario; lo demás lo avisa el interceptor. */
export function mensajeValidacion(e: HttpErrorResponse): string {
  return e.status === 400 ? mensajeDeError(e) : '';
}

// ---------- Avisos (toasts) ----------
export interface Aviso { id: number; texto: string; tipo: 'error' | 'ok' }

@Injectable({ providedIn: 'root' })
export class NotificacionService {
  private siguiente = 1;
  readonly lista = signal<Aviso[]>([]);

  mostrar(texto: string, tipo: Aviso['tipo'] = 'error') {
    const id = this.siguiente++;
    // Evita apilar el mismo mensaje varias veces (p. ej. 3 peticiones fallando a la vez).
    if (this.lista().some((a) => a.texto === texto)) return;
    this.lista.update((l) => [...l, { id, texto, tipo }]);
    setTimeout(() => this.quitar(id), 6000);
  }

  quitar(id: number) {
    this.lista.update((l) => l.filter((a) => a.id !== id));
  }
}

@Component({
  selector: 'app-avisos',
  standalone: true,
  template: `
    <div class="avisos" aria-live="polite">
      @for (a of svc.lista(); track a.id) {
        <div class="aviso-flotante" [class.aviso-flotante--ok]="a.tipo === 'ok'">
          <span>{{ a.texto }}</span>
          <button class="enlace" type="button" (click)="svc.quitar(a.id)" aria-label="Cerrar aviso">×</button>
        </div>
      }
    </div>
  `,
})
export class AvisosComponent {
  svc = inject(NotificacionService);
}

// Interceptor de errores: un solo lugar para avisar fallos de la API.
// - /auth/* lo manejan los formularios de login/registro.
// - 400 (validación) lo muestra cada formulario junto a sus campos.
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const avisos = inject(NotificacionService);
  const esAuth = req.url.includes('/auth/');
  return next(req).pipe(
    catchError((e: HttpErrorResponse) => {
      if (!esAuth && e.status !== 400) avisos.mostrar(mensajeDeError(e));
      return throwError(() => e);
    }),
  );
};
