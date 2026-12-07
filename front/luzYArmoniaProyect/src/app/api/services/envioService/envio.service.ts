import { inject, Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { environment } from "../../../../environments/environment";
import { ConfigEnvio, ConfigEnvioAdmin, Direccion, ElegirEnvio, ListaPedidos, Pedido } from "../../../modules/envios/envio.interface";

@Injectable({
  providedIn: 'root'
})
export class EnvioService {

  private url = `${environment.api_url}envio`;
  private http = inject(HttpClient);

  config(): Observable<ConfigEnvio> {
    return this.http.get<ConfigEnvio>(`${this.url}/config`);
  }

  configAdmin(): Observable<ConfigEnvioAdmin> {
    return this.http.get<ConfigEnvioAdmin>(`${this.url}/config/admin`, { withCredentials: true });
  }

  guardarConfig(config: ConfigEnvioAdmin): Observable<unknown> {
    return this.http.put(`${this.url}/config`, config, { withCredentials: true });
  }

  direccion(): Observable<Direccion> {
    return this.http.get<Direccion>(`${this.url}/direccion`, { withCredentials: true });
  }

  confirmarRecepcion(idCompra: number): Observable<unknown> {
    return this.http.patch(`${this.url}/compra/${idCompra}/recibido`, {}, { withCredentials: true });
  }

  elegirEnvio(idCompra: number, datos: ElegirEnvio): Observable<unknown> {
    return this.http.put(`${this.url}/compra/${idCompra}`, datos, { withCredentials: true });
  }

  // ---------- Administración ----------

  pedidos(estado: string): Observable<ListaPedidos> {
    return this.http.get<ListaPedidos>(`${this.url}/pedidos`, { params: { estado }, withCredentials: true });
  }

  cotizar(id: number, costo: number): Observable<Pedido> {
    return this.http.patch<Pedido>(`${this.url}/pedidos/${id}/cotizar`, { costo }, { withCredentials: true });
  }

  despachar(id: number, datos: { empresa: string; numeroSeguimiento?: string; nota?: string }): Observable<Pedido> {
    return this.http.patch<Pedido>(`${this.url}/pedidos/${id}/despacho`, datos, { withCredentials: true });
  }

  cambiarEstado(id: number, estado: string): Observable<Pedido> {
    return this.http.patch<Pedido>(`${this.url}/pedidos/${id}/estado`, { estado }, { withCredentials: true });
  }
}
