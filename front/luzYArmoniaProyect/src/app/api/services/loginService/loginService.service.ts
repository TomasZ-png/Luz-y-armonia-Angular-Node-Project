import { HttpClient } from "@angular/common/http";
import { inject, Injectable, PLATFORM_ID } from "@angular/core";
import { Router } from "@angular/router";
import { Observable } from "rxjs";
import { environment } from "../../../../environments/environment";
import { isPlatformBrowser } from "@angular/common";

export interface UsuarioSesion {
  id: number,
  nombre: string,
  apellido: string,
  correo: string,
  rol: string
}

@Injectable({
  providedIn: 'root'
})

export class LoginService{

  http = inject(HttpClient);
  router = inject(Router);
  platformId = inject(PLATFORM_ID);
  url = `${environment.api_url}usuario`

  private isBrowser = isPlatformBrowser(this.platformId);

  registrarse(data: any): Observable<any>{
    return this.http.post(`${this.url}/registrarse`, data, { withCredentials: true });
  }

  login(data: {correo:string, password:string}): Observable<any>{
    // withCredentials: true permite que el navegador guarde la cookie
    return this.http.post(`${this.url}/login`, data, { withCredentials: true });
  }

  verificarCorreo(token: string): Observable<any>{
    return this.http.post(`${this.url}/verificar`, { token });
  }

  reenviarVerificacion(correo: string): Observable<any>{
    return this.http.post(`${this.url}/reenviar-verificacion`, { correo });
  }

  /**
   * Guarda solo datos para mostrar (nombre, rol). La seguridad real la decide el backend
   * con la cookie: cambiar el rol acá no da permisos.
   */
  guardarUsuarioEnSession(usuario: UsuarioSesion){
    if(this.isBrowser && usuario){
      const { id, nombre, apellido, correo, rol } = usuario;
      localStorage.setItem('USER', JSON.stringify({ id, nombre, apellido, correo, rol }));
    }
  }

  getUsuarioEnSession(): UsuarioSesion | null {
    if(!this.isBrowser){
      return null;
    }
    const usuario = localStorage.getItem('USER');
    try {
      return usuario ? JSON.parse(usuario) : null;
    } catch {
      return null;
    }
  }

  isLoggedIn(){
    return this.getUsuarioEnSession() !== null;
  }

  isAdmin(){
    return this.getUsuarioEnSession()?.rol === 'ADMIN';
  }

  /** Comprueba con el backend que la cookie siga siendo válida; si no, limpia la sesión local. */
  verificarSesion(){
    if(!this.isBrowser || !this.isLoggedIn()) return;

    this.http.get<{ usuario: UsuarioSesion }>(`${this.url}/me`, { withCredentials: true }).subscribe({
      next: (res) => this.guardarUsuarioEnSession(res.usuario),
      error: (err) => {
        if(err.status === 401){
          localStorage.removeItem('USER');
          window.location.href = '/login';
        }
      }
    });
  }

  logout(){
    const limpiar = () => {
      if(this.isBrowser){
        localStorage.removeItem('USER');
        // Recarga completa para que el header y las vistas se reinicien sin sesión.
        window.location.href = '/login';
      }
    };

    // Borra la cookie en el servidor; antes solo se borraba el localStorage y la sesión seguía viva.
    this.http.post(`${this.url}/logout`, {}, { withCredentials: true }).subscribe({
      next: limpiar,
      error: limpiar
    });
  }
}
