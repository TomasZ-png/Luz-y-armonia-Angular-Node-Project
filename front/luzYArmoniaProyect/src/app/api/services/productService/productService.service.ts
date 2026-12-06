import { HttpClient, HttpParams } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { environment } from "../../../../environments/environment";
import { Observable } from "rxjs";
import { Producto } from "../../../modules/products/interface/product.interface";

@Injectable({
  providedIn: 'root'
})

export class ProductService{

  http = inject(HttpClient);
  url = `${environment.api_url}producto`;

  // withCredentials en todo: así el backend sabe si es admin (ve también los productos desactivados).
  getAll(): Observable<Producto[]>{
    return this.http.get<Producto[]>(`${this.url}`, { withCredentials: true });
  }

  createProduct(data:FormData): Observable<any>{
    return this.http.post(`${this.url}/agregar`, data, { withCredentials: true });
  }

  updateProduct(id:number, data:FormData): Observable<Producto>{
    return this.http.put<Producto>(`${this.url}/modificar/${id}`, data, { withCredentials: true });
  }

  /** En lugar de eliminar: activa o desactiva el producto completo. */
  cambiarEstado(id:number, activo:boolean): Observable<Producto>{
    return this.http.patch<Producto>(`${this.url}/${id}/estado`, { activo }, { withCredentials: true });
  }

  /** Activa o desactiva un aroma puntual del producto. */
  cambiarEstadoVariante(idVariante:number, activo:boolean): Observable<Producto>{
    return this.http.patch<Producto>(`${this.url}/variante/${idVariante}/estado`, { activo }, { withCredentials: true });
  }

  getProduct(id:number | undefined): Observable<Producto>{
    return this.http.get<Producto>(`${this.url}/${id}`, { withCredentials: true });
  }

  searchProduct(value: string): Observable<Producto[]>{
    const params = new HttpParams().set('valor', value);
    return this.http.get<Producto[]>(`${this.url}/buscar`, { params, withCredentials: true })
  }
}
