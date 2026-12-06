import { inject, Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { environment } from "../../../../environments/environment";
import { AjustePrecios, VarianteInventario, VistaPreviaPrecios } from "../../../modules/inventario/inventario.interface";

/** Precios y stock en bloque (solo administración). */
@Injectable({
  providedIn: 'root'
})
export class InventarioService {

  private url = `${environment.api_url}inventario`;
  private http = inject(HttpClient);

  listar(): Observable<VarianteInventario[]> {
    return this.http.get<VarianteInventario[]>(this.url, { withCredentials: true });
  }

  vistaPreviaPrecios(ajuste: AjustePrecios): Observable<VistaPreviaPrecios> {
    return this.http.post<VistaPreviaPrecios>(`${this.url}/precios/vista-previa`, ajuste, { withCredentials: true });
  }

  aplicarPrecios(ajuste: AjustePrecios): Observable<{ actualizados: number }> {
    return this.http.post<{ actualizados: number }>(`${this.url}/precios/aplicar`, ajuste, { withCredentials: true });
  }

  guardarCambios(cambios: { id: number; precio?: number; stock?: number }[]): Observable<{ actualizados: number }> {
    return this.http.patch<{ actualizados: number }>(`${this.url}/variantes`, { cambios }, { withCredentials: true });
  }
}
