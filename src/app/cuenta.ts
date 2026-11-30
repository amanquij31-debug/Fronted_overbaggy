import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from './auth';
import { mensajeDeError } from './errores';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="pagina">
      <h1>Ingresar</h1>
      <form class="form" [formGroup]="form" (ngSubmit)="enviar()" novalidate>
        <div class="campo">
          <label for="username">Usuario</label>
          <input id="username" formControlName="username" autocomplete="username" />
          @if (invalido('username')) { <small class="error">Escribe tu usuario.</small> }
        </div>
        <div class="campo">
          <label for="password">Contraseña</label>
          <input id="password" type="password" formControlName="password" autocomplete="current-password" />
          @if (invalido('password')) { <small class="error">Mínimo 6 caracteres.</small> }
        </div>
        @if (error()) { <p class="aviso aviso--error">{{ error() }}</p> }
        <button class="btn" type="submit" [disabled]="enviando()">Ingresar</button>
        <p class="suave">¿No tienes cuenta? <a routerLink="/registro">Crear cuenta</a></p>
      </form>
    </section>
  `,
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  error = signal('');
  enviando = signal(false);

  form = this.fb.nonNullable.group({
    username: ['', Validators.required],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  invalido(campo: 'username' | 'password') {
    const c = this.form.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  enviar() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set('');
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl(this.route.snapshot.queryParamMap.get('volver') ?? '/productos'),
      error: (e) => {
        this.enviando.set(false);
        this.error.set(
          e.status === 401 || e.status === 403
            ? 'Usuario o contraseña incorrectos.'
            : mensajeDeError(e),
        );
      },
    });
  }
}

// Validador personalizado: una función que recibe el control (como en la S13).
const coinciden: ValidatorFn = (grupo) =>
  grupo.get('password')?.value === grupo.get('confirmar')?.value ? null : { noCoinciden: true };

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="pagina">
      <h1>Crear cuenta</h1>
      <form class="form" [formGroup]="form" (ngSubmit)="enviar()" novalidate>
        <div class="campo">
          <label for="username">Usuario</label>
          <input id="username" formControlName="username" autocomplete="username" />
          @if (invalido('username')) { <small class="error">Mínimo 3 caracteres.</small> }
        </div>
        <div class="campo">
          <label for="email">Correo</label>
          <input id="email" type="email" formControlName="email" autocomplete="email" />
          @if (invalido('email')) { <small class="error">Escribe un correo válido.</small> }
        </div>
        <div class="campo">
          <label for="password">Contraseña</label>
          <input id="password" type="password" formControlName="password" autocomplete="new-password" />
          @if (invalido('password')) { <small class="error">Mínimo 6 caracteres.</small> }
        </div>
        <div class="campo">
          <label for="confirmar">Repite la contraseña</label>
          <input id="confirmar" type="password" formControlName="confirmar" autocomplete="new-password" />
          @if (form.hasError('noCoinciden') && form.controls.confirmar.touched) {
            <small class="error">Las contraseñas no coinciden.</small>
          }
        </div>
        @if (error()) { <p class="aviso aviso--error">{{ error() }}</p> }
        <button class="btn" type="submit" [disabled]="enviando()">Crear cuenta</button>
        <p class="suave">¿Ya tienes cuenta? <a routerLink="/login">Ingresar</a></p>
      </form>
    </section>
  `,
})
export class RegistroComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  error = signal('');
  enviando = signal(false);

  form = this.fb.nonNullable.group(
    {
      username: ['', [Validators.required, Validators.minLength(3)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmar: ['', Validators.required],
    },
    { validators: coinciden },
  );

  invalido(campo: 'username' | 'email' | 'password') {
    const c = this.form.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  enviar() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set('');
    const { username, email, password } = this.form.getRawValue();
    this.auth.registro({ username, email, password }).subscribe({
      next: () => this.router.navigateByUrl('/productos'),
      error: (e) => {
        this.enviando.set(false);
        this.error.set(mensajeDeError(e, 'No se pudo crear la cuenta. Revisa los datos.'));
      },
    });
  }
}
