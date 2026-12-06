import { inject, Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { environment } from "../../../../environments/environment";
import { FechaDatos, FechaFeria, Feria, FeriaDatos } from "../../../modules/ferias/feria.interface";

@Injectable({
  providedIn: 'root'
})
export class FeriaService {

  private url = `${environment.api_url}feria`;
  private http = inject(HttpClient);
  private conSesion = { withCredentials: true };

  /** Ferias activas con sus próximas fechas (público). */
  getActivas(): Observable<Feria[]> {
    return this.http.get<Feria[]>(this.url);
  }

  /** Todas, incluidas las pausadas y las fechas pasadas (solo admin). */
  getTodas(): Observable<Feria[]> {
    return this.http.get<Feria[]>(`${this.url}/todas`, this.conSesion);
  }

  crear(datos: FeriaDatos): Observable<Feria> {
    return this.http.post<Feria>(this.url, datos, this.conSesion);
  }

  modificar(id: number, datos: FeriaDatos): Observable<Feria> {
    return this.http.put<Feria>(`${this.url}/${id}`, datos, this.conSesion);
  }

  cambiarEstado(id: number, activo: boolean): Observable<Feria> {
    return this.http.patch<Feria>(`${this.url}/${id}/estado`, { activo }, this.conSesion);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`, this.conSesion);
  }

  agregarFecha(idFeria: number, datos: FechaDatos): Observable<FechaFeria> {
    return this.http.post<FechaFeria>(`${this.url}/${idFeria}/fechas`, datos, this.conSesion);
  }

  modificarFecha(idFecha: number, datos: FechaDatos): Observable<FechaFeria> {
    return this.http.put<FechaFeria>(`${this.url}/fechas/${idFecha}`, datos, this.conSesion);
  }

  eliminarFecha(idFecha: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/fechas/${idFecha}`, this.conSesion);
  }
}
