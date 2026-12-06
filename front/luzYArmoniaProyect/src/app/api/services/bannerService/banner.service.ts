import { inject, Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { environment } from "../../../../environments/environment";
import { Banner } from "../../../modules/products/interface/banner.interface";

@Injectable({
  providedIn: 'root'
})
export class BannerService {

  private url = `${environment.api_url}banner`;
  private http = inject(HttpClient);

  /** Banners activos para el slider del inicio (público). */
  getActivos(): Observable<Banner[]> {
    return this.http.get<Banner[]>(this.url);
  }

  /** Todos, incluidos los pausados (solo admin). */
  getTodos(): Observable<Banner[]> {
    return this.http.get<Banner[]>(`${this.url}/todos`, { withCredentials: true });
  }

  crear(datos: FormData): Observable<Banner> {
    return this.http.post<Banner>(this.url, datos, { withCredentials: true });
  }

  modificar(id: number, datos: FormData): Observable<Banner> {
    return this.http.put<Banner>(`${this.url}/${id}`, datos, { withCredentials: true });
  }

  cambiarEstado(id: number, activo: boolean): Observable<Banner> {
    return this.http.patch<Banner>(`${this.url}/${id}/estado`, { activo }, { withCredentials: true });
  }

  reordenar(ids: number[]): Observable<Banner[]> {
    return this.http.put<Banner[]>(`${this.url}/orden`, { ids }, { withCredentials: true });
  }

  eliminar(id: number): Observable<any> {
    return this.http.delete(`${this.url}/${id}`, { withCredentials: true });
  }
}
