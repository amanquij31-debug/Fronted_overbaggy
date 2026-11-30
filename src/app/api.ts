import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

// Ajustar estos modelos a CategoriaResponse.java / ProductoResponse.java si algún campo se llama distinto.
export interface Categoria {
  id: number;
  nombre: string;
  descripcion?: string;
}

export interface Producto {
  id: number;
  nombre: string;
  descripcion: string;
  precio: number;
  stock: number;
  categoriaId?: number;
  categoriaNombre?: string;
  imagenUrl?: string | null;
}

export interface ProductoRequest {
  nombre: string;
  descripcion: string;
  precio: number;
  stock: number;
  categoriaId: number;
  imagenUrl?: string | null;
}

export interface CategoriaRequest {
  nombre: string;
  descripcion: string;
}

@Injectable({ providedIn: 'root' })
export class ProductoService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/productos`;

  listar(): Observable<Producto[]> {
    return this.http.get<Producto[]>(this.url);
  }
  porCategoria(categoriaId: number): Observable<Producto[]> {
    return this.http.get<Producto[]>(`${environment.apiUrl}/categorias/${categoriaId}/productos`);
  }
  obtener(id: number): Observable<Producto> {
    return this.http.get<Producto>(`${this.url}/${id}`);
  }
  crear(p: ProductoRequest): Observable<Producto> {
    return this.http.post<Producto>(this.url, p);
  }
  actualizar(id: number, p: ProductoRequest): Observable<Producto> {
    return this.http.put<Producto>(`${this.url}/${id}`, p);
  }
  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}

@Injectable({ providedIn: 'root' })
export class CategoriaService {
  private http = inject(HttpClient);
  private url = `${environment.apiUrl}/categorias`;

  listar(): Observable<Categoria[]> {
    return this.http.get<Categoria[]>(this.url);
  }
  crear(c: CategoriaRequest): Observable<Categoria> {
    return this.http.post<Categoria>(this.url, c);
  }
  actualizar(id: number, c: CategoriaRequest): Observable<Categoria> {
    return this.http.put<Categoria>(`${this.url}/${id}`, c);
  }
  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
