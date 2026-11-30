import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, tap, throwError } from 'rxjs';
import { environment } from '../environments/environment';

const CLAVE_TOKEN = 'overbaggy_token';
const CLAVE_ROL = 'overbaggy_rol';

export interface Credenciales { username: string; password: string }
export interface RegistroDatos extends Credenciales { email: string }
// Postman usa response.json().token; "rol" es opcional (si el backend lo manda, se aprovecha).
export interface AuthResponse { token: string; rol?: unknown; role?: unknown }

function leerPayload(token: string | null): Record<string, unknown> | null {
  if (!token) return null;
  try {
    const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(b64));
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private base = `${environment.apiUrl}/auth`;

  private _token = signal<string | null>(localStorage.getItem(CLAVE_TOKEN));
  private _rol = signal<string>(localStorage.getItem(CLAVE_ROL) ?? '');

  readonly token = this._token.asReadonly();

  readonly logueado = computed(() => {
    const p = leerPayload(this._token());
    if (!p) return false;
    const exp = Number(p['exp']);
    return !exp || exp * 1000 > Date.now();
  });

  readonly usuario = computed(() => String(leerPayload(this._token())?.['sub'] ?? ''));

  // El rol puede venir en la respuesta del login o dentro del JWT (rol / role / roles / authorities).
  readonly esAdmin = computed(() => {
    const p = leerPayload(this._token());
    const claims = p ? JSON.stringify(p['rol'] ?? p['role'] ?? p['roles'] ?? p['authorities'] ?? '') : '';
    return /ADMIN/i.test(this._rol() + claims);
  });

  login(c: Credenciales) {
    return this.http.post<AuthResponse>(`${this.base}/login`, c).pipe(tap((r) => this.guardar(r)));
  }

  registro(d: RegistroDatos) {
    return this.http.post<AuthResponse>(`${this.base}/registro`, d).pipe(tap((r) => this.guardar(r)));
  }

  salir() {
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_ROL);
    this._token.set(null);
    this._rol.set('');
    this.router.navigate(['/login']);
  }

  private guardar(r: AuthResponse) {
    const rol = JSON.stringify(r.rol ?? r.role ?? '');
    localStorage.setItem(CLAVE_TOKEN, r.token);
    localStorage.setItem(CLAVE_ROL, rol);
    this._token.set(r.token);
    this._rol.set(rol);
  }
}

// Interceptor: agrega "Authorization: Bearer <token>" a las llamadas a la API y cierra sesión si llega un 401.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const esAuth = req.url.includes('/auth/');
  const token = auth.token();
  const peticion =
    token && !esAuth && req.url.startsWith(environment.apiUrl)
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(peticion).pipe(
    catchError((e: HttpErrorResponse) => {
      if (e.status === 401 && !esAuth) auth.salir();
      return throwError(() => e);
    }),
  );
};

// Guardias (CanActivate)
export const authGuard: CanActivateFn = (_ruta, estado) =>
  inject(AuthService).logueado()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { volver: estado.url } });

export const adminGuard: CanActivateFn = () =>
  inject(AuthService).esAdmin() ? true : inject(Router).createUrlTree(['/productos']);
