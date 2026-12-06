import { CommonModule } from '@angular/common';
import { Component, HostListener, inject, OnInit } from '@angular/core';
import { LoginService } from '../../api/services/loginService/loginService.service';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { CarritoService } from '../../api/services/carritoService/carritoService.service';


@Component({
  selector: 'app-header-component',
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './header-component.html',
  styleUrl: './header-component.css',
})
export class HeaderComponent implements OnInit{

  private loginService = inject(LoginService);
  private carritoService = inject(CarritoService);
  private router = inject(Router);
  usuario: string | null = null;
  admin = false;
  get cantidadProductoCarrito(): number {
    return this.carritoService.cantidad();
  }
  menuAbierto: 'agregar' | 'admin' | 'usuario' | null = null;

  get inicial(): string {
    return (this.usuario ?? '?').charAt(0);
  }

  alternarMenu(menu: 'agregar' | 'admin' | 'usuario', evento: Event){
    evento.stopPropagation();
    this.menuAbierto = this.menuAbierto === menu ? null : menu;
  }

  cerrarMenu(){
    this.menuAbierto = null;
  }

  // Click en cualquier otro lado de la página: cierra el menú abierto.
  @HostListener('document:click')
  alClickearAfuera(){
    this.menuAbierto = null;
  }

  ngOnInit(): void {
    const user = this.loginService.getUsuarioEnSession();
    this.usuario = user?.nombre ?? null;
    this.admin = user?.rol === 'ADMIN';

    if(user){
      // Si la cookie venció o se cerró la sesión en el servidor, limpia la sesión local.
      this.loginService.verificarSesion();
      if(!this.admin){
        this.calcularCantidadDeProductoDelCarrito();
      }
    }
  }

  calcularCantidadDeProductoDelCarrito(){
    // El servicio guarda el número y lo actualiza solo.
    this.carritoService.obtenerCarritoPorUsuario().subscribe();
  }

  goToHome(){
    this.router.navigate(['/home']);
  }

  isLogged(){
    return this.loginService.isLoggedIn();
  }

  logout(){
    this.loginService.logout();
  }

}
