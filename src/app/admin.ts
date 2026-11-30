import { Component, inject, signal } from '@angular/core';
import { AsyncPipe, CurrencyPipe } from '@angular/common';
import { FormBuilder, FormsModule, NgForm, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Categoria, CategoriaService, Producto, ProductoService } from './api';
import { mensajeValidacion } from './errores';

// Ruta padre: /admin  → hijas: /admin/productos y /admin/categorias (rutas anidadas, S12)
@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <section class="pagina">
      <h1>Administración</h1>
      <nav class="subnav" aria-label="Administración">
        <a routerLink="productos" routerLinkActive="activo">Productos</a>
        <a routerLink="categorias" routerLinkActive="activo">Categorías</a>
      </nav>
      <router-outlet />
    </section>
  `,
})
export class AdminComponent {}

// Formulario REACTIVO (validadores como funciones en la clase)
@Component({
  selector: 'app-admin-productos',
  standalone: true,
  imports: [ReactiveFormsModule, AsyncPipe, CurrencyPipe],
  template: `
    <h2>{{ editandoId() ? 'Editar producto' : 'Nuevo producto' }}</h2>
    <form class="form" [formGroup]="form" (ngSubmit)="crear()" novalidate>
      <div class="campo">
        <label for="nombre">Nombre</label>
        <input id="nombre" formControlName="nombre" />
        @if (invalido('nombre')) { <small class="error">Mínimo 3 caracteres.</small> }
      </div>
      <div class="campo">
        <label for="descripcion">Descripción</label>
        <input id="descripcion" formControlName="descripcion" />
      </div>
      <div class="campo">
        <label for="imagenUrl">Foto (enlace de la imagen)</label>
        <input id="imagenUrl" formControlName="imagenUrl" placeholder="https://..." />
        @if (invalido('imagenUrl')) { <small class="error">Debe empezar con http://, https:// o /img/</small> }
        @if (form.controls.imagenUrl.value && !invalido('imagenUrl')) {
          <img class="miniatura miniatura--grande" [src]="form.controls.imagenUrl.value" alt="Vista previa" (error)="ocultar($event)" />
        }
      </div>
      <div class="campo">
        <label for="precio">Precio (S/)</label>
        <input id="precio" type="number" step="0.01" formControlName="precio" />
        @if (invalido('precio')) { <small class="error">El precio debe ser mayor a 0.</small> }
      </div>
      <div class="campo">
        <label for="stock">Stock</label>
        <input id="stock" type="number" formControlName="stock" />
        @if (invalido('stock')) { <small class="error">Escribe un número entero, 0 o más.</small> }
      </div>
      <div class="campo">
        <label for="categoriaId">Categoría</label>
        <select id="categoriaId" formControlName="categoriaId">
          <option [ngValue]="0">Elige una categoría</option>
          @for (c of categorias$ | async; track c.id) {
            <option [ngValue]="c.id">{{ c.nombre }}</option>
          }
        </select>
        @if (invalido('categoriaId')) { <small class="error">Elige una categoría.</small> }
      </div>
      <button class="btn" type="submit">{{ editandoId() ? 'Guardar cambios' : 'Guardar producto' }}</button>
      @if (editandoId()) { <button class="enlace" type="button" (click)="cancelarEdicion()">Cancelar</button> }
    </form>

    @if (mensaje()) { <p class="aviso">{{ mensaje() }}</p> }
    @if (error()) { <p class="aviso aviso--error">{{ error() }}</p> }

    <div class="tabla-wrap">
      <table class="tabla">
        <thead>
          <tr><th>Foto</th><th>Nombre</th><th>Categoría</th><th>Precio</th><th>Stock</th><th></th></tr>
        </thead>
        <tbody>
          @for (p of productos(); track p.id) {
            <tr>
              <td>@if (p.imagenUrl) { <img class="miniatura" [src]="p.imagenUrl" [alt]="p.nombre" (error)="ocultar($event)" /> }</td>
              <td>{{ p.nombre }}</td>
              <td>{{ p.categoriaNombre }}</td>
              <td>{{ p.precio | currency: 'PEN' : 'S/ ' }}</td>
              <td>{{ p.stock }}</td>
              <td>
                <button class="enlace" type="button" (click)="editar(p)">Editar</button>
                <button class="btn--peligro" type="button" (click)="eliminar(p)">Eliminar</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class AdminProductosComponent {
  private fb = inject(FormBuilder);
  private svc = inject(ProductoService);
  private cats = inject(CategoriaService);

  categorias$ = this.cats.listar().pipe(catchError(() => of([] as Categoria[])));
  productos = signal<Producto[]>([]);
  editandoId = signal<number | null>(null);
  mensaje = signal('');
  error = signal('');

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    descripcion: [''],
    precio: [0, [Validators.required, Validators.min(0.01)]],
    stock: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    categoriaId: [0, Validators.min(1)],
    imagenUrl: ['', Validators.pattern(/^(https?:\/\/\S+|\/img\/\S+)?$/)],
  });

  constructor() {
    this.cargar();
  }

  ocultar(ev: Event) { (ev.target as HTMLImageElement).style.display = 'none'; }

  invalido(campo: 'nombre' | 'precio' | 'stock' | 'categoriaId' | 'imagenUrl') {
    const c = this.form.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  cargar() {
    this.svc.listar().subscribe({
      next: (lista) => this.productos.set(lista),
      error: () => undefined, // el aviso lo muestra errorInterceptor
    });
  }

  crear() {
    this.mensaje.set('');
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const datos = { ...v, imagenUrl: v.imagenUrl.trim() || null };
    const id = this.editandoId();
    const peticion = id ? this.svc.actualizar(id, datos) : this.svc.crear(datos);
    peticion.subscribe({
      next: (p) => {
        this.mensaje.set(`Producto "${p.nombre}" ${id ? 'actualizado' : 'creado'}.`);
        this.cancelarEdicion();
        this.cargar();
      },
      error: (e) => this.error.set(mensajeValidacion(e)),
    });
  }

  editar(p: Producto) {
    this.mensaje.set('');
    this.error.set('');
    this.editandoId.set(p.id);
    this.form.setValue({
      nombre: p.nombre,
      descripcion: p.descripcion ?? '',
      precio: p.precio,
      stock: p.stock,
      categoriaId: p.categoriaId ?? 0,
      imagenUrl: p.imagenUrl ?? '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelarEdicion() {
    this.editandoId.set(null);
    this.form.reset();
  }

  eliminar(p: Producto) {
    if (!confirm(`¿Eliminar "${p.nombre}"?`)) return;
    this.svc.eliminar(p.id).subscribe({
      next: () => this.cargar(),
      error: () => undefined,
    });
  }
}

// Formulario BASADO EN PLANTILLAS (ngModel + atributos de validación HTML)
@Component({
  selector: 'app-admin-categorias',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h2>{{ editandoId() ? 'Editar categoría' : 'Nueva categoría' }}</h2>
    <form class="form" #f="ngForm" (ngSubmit)="guardar(f)" novalidate>
      <div class="campo">
        <label for="nombre">Nombre</label>
        <input id="nombre" name="nombre" [(ngModel)]="nueva.nombre" required minlength="3" #nombre="ngModel" />
        @if (nombre.invalid && (nombre.dirty || nombre.touched)) {
          @if (nombre.errors?.['required']) { <small class="error">El nombre es obligatorio.</small> }
          @else if (nombre.errors?.['minlength']) { <small class="error">Mínimo 3 caracteres.</small> }
        }
      </div>
      <div class="campo">
        <label for="descripcion">Descripción</label>
        <input id="descripcion" name="descripcion" [(ngModel)]="nueva.descripcion" />
      </div>
      <button class="btn" type="submit">{{ editandoId() ? 'Guardar cambios' : 'Guardar categoría' }}</button>
      @if (editandoId()) { <button class="enlace" type="button" (click)="cancelar(f)">Cancelar</button> }
    </form>

    @if (mensaje()) { <p class="aviso">{{ mensaje() }}</p> }
    @if (error()) { <p class="aviso aviso--error">{{ error() }}</p> }

    <div class="tabla-wrap">
      <table class="tabla">
        <thead><tr><th>Nombre</th><th>Descripción</th><th></th></tr></thead>
        <tbody>
          @for (c of categorias(); track c.id) {
            <tr>
              <td>{{ c.nombre }}</td>
              <td>{{ c.descripcion }}</td>
              <td>
                <button class="enlace" type="button" (click)="editar(c, f)">Editar</button>
                <button class="btn--peligro" type="button" (click)="eliminar(c)">Eliminar</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class AdminCategoriasComponent {
  private svc = inject(CategoriaService);

  nueva = { nombre: '', descripcion: '' };
  editandoId = signal<number | null>(null);
  categorias = signal<Categoria[]>([]);
  mensaje = signal('');
  error = signal('');

  constructor() {
    this.cargar();
  }

  cargar() {
    this.svc.listar().subscribe({
      next: (lista) => this.categorias.set(lista),
      error: () => undefined,
    });
  }

  guardar(f: NgForm) {
    this.mensaje.set('');
    this.error.set('');
    if (f.invalid) return;
    const id = this.editandoId();
    const peticion = id ? this.svc.actualizar(id, this.nueva) : this.svc.crear(this.nueva);
    peticion.subscribe({
      next: (c) => {
        this.mensaje.set(`Categoría "${c.nombre}" ${id ? 'actualizada' : 'creada'}.`);
        this.cancelar(f);
        this.cargar();
      },
      error: (e) => this.error.set(mensajeValidacion(e)), // el 409 (nombre repetido) lo avisa errorInterceptor
    });
  }

  editar(c: Categoria, f: NgForm) {
    this.mensaje.set('');
    this.error.set('');
    this.editandoId.set(c.id);
    this.nueva = { nombre: c.nombre, descripcion: c.descripcion ?? '' };
    f.resetForm(this.nueva);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelar(f: NgForm) {
    this.editandoId.set(null);
    this.nueva = { nombre: '', descripcion: '' };
    f.resetForm(this.nueva);
  }

  eliminar(c: Categoria) {
    if (!confirm(`¿Eliminar la categoría "${c.nombre}"?`)) return;
    this.svc.eliminar(c.id).subscribe({
      next: () => {
        this.mensaje.set(`Categoría "${c.nombre}" eliminada.`);
        this.cargar();
      },
      error: () => undefined, // si tiene productos, el backend responde 409 y errorInterceptor lo avisa
    });
  }
}
