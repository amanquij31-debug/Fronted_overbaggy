import { Component, inject } from '@angular/core';
import { AsyncPipe, CurrencyPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { Categoria, CategoriaService, Producto, ProductoService } from './api';

interface EstadoLista { lista: Producto[]; cargando: boolean; error: boolean }
interface EstadoDetalle { producto: Producto | null; cargando: boolean; error: boolean }

@Component({
  selector: 'app-producto-lista',
  standalone: true,
  imports: [AsyncPipe, CurrencyPipe, RouterLink],
  template: `
    <section class="pagina">
      <h1>Productos</h1>

      <!-- Query param: /productos?categoria=1 -->
      <nav class="chips" aria-label="Categorías">
        <a routerLink="/productos" [class.activo]="!actual()">Todos</a>
        @for (c of categorias$ | async; track c.id) {
          <a routerLink="/productos" [queryParams]="{ categoria: c.id }" [class.activo]="actual() === '' + c.id">
            {{ c.nombre }}
          </a>
        }
      </nav>

      @if (estado$ | async; as e) {
        @if (e.cargando) {
          <p class="suave">Cargando productos…</p>
        } @else if (e.error) {
          <p class="aviso aviso--error">No se pudieron cargar los productos.</p>
        } @else if (!e.lista.length) {
          <p>No hay productos en esta categoría.</p>
        } @else {
          <div class="grilla">
            @for (p of e.lista; track p.id) {
              <!-- Parámetro de ruta: /productos/:id -->
              <a class="card" [class.card--agotado]="p.stock === 0" [routerLink]="['/productos', p.id]">
                <div class="card__img">
                  @if (p.imagenUrl) {
                    <img [src]="p.imagenUrl" [alt]="p.nombre" loading="lazy" (error)="ocultar($event)" />
                  }
                </div>
                <div class="card__cuerpo">
                  @if (p.categoriaNombre) { <p class="suave">{{ p.categoriaNombre }}</p> }
                  <h3>{{ p.nombre }}</h3>
                  <p class="suave">{{ p.descripcion }}</p>
                  <p class="precio">{{ p.precio | currency: 'PEN' : 'S/ ' }}</p>
                  @if (p.stock === 0) { <p class="suave">Agotado</p> }
                </div>
              </a>
            }
          </div>
        }
      }
    </section>
  `,
})
export class ProductoListaComponent {
  // Si la foto no carga (URL rota), se oculta y queda el recuadro gris.
  ocultar(ev: Event) { (ev.target as HTMLImageElement).style.display = 'none'; }

  private route = inject(ActivatedRoute);
  private productos = inject(ProductoService);
  private categorias = inject(CategoriaService);

  categoria$ = this.route.queryParamMap.pipe(map((q) => q.get('categoria')));
  actual = toSignal(this.categoria$, { initialValue: null });

  categorias$ = this.categorias.listar().pipe(catchError(() => of([] as Categoria[])));

  estado$ = this.categoria$.pipe(
    switchMap((id) =>
      (id ? this.productos.porCategoria(+id) : this.productos.listar()).pipe(
        map((lista): EstadoLista => ({ lista, cargando: false, error: false })),
        catchError(() => of<EstadoLista>({ lista: [], cargando: false, error: true })),
        startWith<EstadoLista>({ lista: [], cargando: true, error: false }),
      ),
    ),
  );
}

@Component({
  selector: 'app-producto-detalle',
  standalone: true,
  imports: [AsyncPipe, CurrencyPipe, RouterLink],
  template: `
    <section class="pagina">
      <p><a routerLink="/productos">← Volver a productos</a></p>
      @if (estado$ | async; as e) {
        @if (e.cargando) {
          <p class="suave">Cargando…</p>
        } @else if (e.producto; as p) {
          <div class="detalle">
            <div class="detalle__img">
              @if (p.imagenUrl) {
                <img [src]="p.imagenUrl" [alt]="p.nombre" (error)="ocultar($event)" />
              }
            </div>
            <div>
              @if (p.categoriaNombre) { <p class="suave">{{ p.categoriaNombre }}</p> }
              <h1>{{ p.nombre }}</h1>
              <p>{{ p.descripcion }}</p>
              <p class="precio">{{ p.precio | currency: 'PEN' : 'S/ ' }}</p>
              <p class="suave">{{ p.stock > 0 ? p.stock + ' unidades disponibles' : 'Agotado' }}</p>
            </div>
          </div>
        } @else {
          <p class="aviso aviso--error">No encontramos ese producto.</p>
        }
      }
    </section>
  `,
})
export class ProductoDetalleComponent {
  ocultar(ev: Event) { (ev.target as HTMLImageElement).style.display = 'none'; }

  private route = inject(ActivatedRoute);
  private productos = inject(ProductoService);

  estado$ = this.route.paramMap.pipe(
    switchMap((p) =>
      this.productos.obtener(Number(p.get('id'))).pipe(
        map((producto): EstadoDetalle => ({ producto, cargando: false, error: false })),
        catchError(() => of<EstadoDetalle>({ producto: null, cargando: false, error: true })),
        startWith<EstadoDetalle>({ producto: null, cargando: true, error: false }),
      ),
    ),
  );
}
