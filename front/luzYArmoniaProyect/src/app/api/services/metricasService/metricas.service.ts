import { inject, Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { environment } from "../../../../environments/environment";
import { Metricas } from "../../../modules/metricas/metricas.interface";

@Injectable({
  providedIn: 'root'
})
export class MetricasService {

  private url = `${environment.api_url}metricas`;
  private http = inject(HttpClient);

  /** Panel de métricas del negocio (solo admin). */
  obtener(dias: number): Observable<Metricas> {
    return this.http.get<Metricas>(this.url, { params: { dias }, withCredentials: true });
  }

  /** Ids de los productos más elegidos, para el inicio (público). */
  masElegidos(): Observable<number[]> {
    return this.http.get<number[]>(`${this.url}/mas-elegidos`);
  }

  /** Ids de los productos mejor calificados, para el inicio (público). */
  mejorCalificados(): Observable<number[]> {
    return this.http.get<number[]>(`${this.url}/mejor-calificados`);
  }
}
