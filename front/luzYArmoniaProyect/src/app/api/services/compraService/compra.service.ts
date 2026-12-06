import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { environment } from "../../../../environments/environment";
import { Observable } from "rxjs";
import { Compra } from "../../../modules/products/interface/compra.interface";

@Injectable({
  providedIn: 'root'
})

export class CompraService{
  http = inject(HttpClient);
  url = `${environment.api_url}compra`;
  pago_url = `${environment.api_url}pagos`;

  obtenerCompras(): Observable<Compra[]> {
    return this.http.get<Compra[]>(`${this.url}`, { withCredentials:true });
  }

  obtenerCompra(idCompra: number): Observable<Compra>{
    return this.http.get<Compra>(`${this.url}/${idCompra}`, { withCredentials: true });
  }

  /** idVariante: la combinación producto + aroma elegida. */
  comprarProducto(idVariante:number, cantidad:number): Observable<Compra> {
    return this.http.post<Compra>(`${this.url}/producto/${idVariante}`, { cantidad }, { withCredentials:true });
  }

  comprarCarrito(): Observable<Compra> {
    return this.http.post<Compra>(`${this.url}/carrito`,{}, { withCredentials:true });
  }

  crearPreferenciaPago(id: number): Observable<{ preferenceId: string, initPoint: string }>{
    return this.http.post<{ preferenceId: string, initPoint: string }>(`${this.pago_url}/preferencia`, {id}, { withCredentials: true })
  }

}
