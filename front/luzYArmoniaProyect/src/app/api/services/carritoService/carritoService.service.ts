import { HttpClient } from "@angular/common/http";
import { inject, Injectable, signal } from "@angular/core";
import { Router } from '@angular/router';
import { environment } from "../../../../environments/environment";
import { Observable, tap } from "rxjs";

@Injectable({
  providedIn: 'root'
})

export class CarritoService{

  http = inject(HttpClient);
  router = inject(Router);
  url = `${environment.api_url}carrito`;

  /** Cantidad de productos distintos en el carrito: el número del menú se actualiza solo con cada cambio. */
  readonly cantidad = signal(0);

  private contar(data: any): void {
    this.cantidad.set(data?.Mi_Carrito_Producto?.length || 0);
  }

  /** Vuelve a leer el carrito para refrescar el número (después de agregar, quitar o comprar). */
  refrescarCantidad(): void {
    this.http.get(`${this.url}/`, { withCredentials: true }).subscribe({
      next: data => this.contar(data),
      error: () => {}
    });
  }

  obtenerCarritoPorUsuario(): Observable<any>{
    // withCredentials: true envía la cookie con el JWT automáticamente
    return this.http.get(`${this.url}/`, { withCredentials: true }).pipe(tap(data => this.contar(data)));
  }

  agregarProductoAlCarrito(id:number, data:{cantidad:number}): Observable<any>{
    // El userId se obtiene del JWT en el servidor, no desde el cliente
    return this.http.post(`${this.url}/agregar/${id}`, data, { withCredentials: true }).pipe(tap(() => this.refrescarCantidad()));
  }

  /** Fija la cantidad (no suma) de un producto que ya está en el carrito. */
  actualizarCantidad(id: number, cantidad: number): Observable<any> {
    return this.http.patch(`${this.url}/cantidad/${id}`, { cantidad }, { withCredentials: true }).pipe(tap(() => this.refrescarCantidad()));
  }

  eliminarProductoAlCarrito(id: number): Observable<any> {
    return this.http.delete(`${this.url}/eliminar/${id}`, { withCredentials: true }).pipe(tap(() => this.refrescarCantidad()));
  }

}
