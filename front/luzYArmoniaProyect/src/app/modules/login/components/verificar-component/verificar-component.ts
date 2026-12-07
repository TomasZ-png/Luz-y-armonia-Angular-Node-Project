import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnInit, PLATFORM_ID } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LoginService } from '../../../../api/services/loginService/loginService.service';

/** Página a la que lleva el enlace del correo: confirma la cuenta. */
@Component({
  selector: 'app-verificar-component',
  imports: [RouterLink],
  template: `
    <section class="verificar tarjeta">
      @switch (estado) {
        @case ('cargando') {
          <span class="material-symbols-outlined" aria-hidden="true">hourglass_top</span>
          <h1>Confirmando tu correo…</h1>
        }
        @case ('ok') {
          <span class="material-symbols-outlined ok" aria-hidden="true">mark_email_read</span>
          <h1>¡Correo confirmado!</h1>
          <p>Tu cuenta ya está activa.</p>
          <a class="btn btn-primario" routerLink="/login">Iniciar sesión</a>
        }
        @case ('error') {
          <span class="material-symbols-outlined mal" aria-hidden="true">link_off</span>
          <h1>No pudimos confirmar</h1>
          <p>{{ mensaje }}</p>
          <a class="btn btn-primario" routerLink="/login">Ir a iniciar sesión</a>
        }
      }
    </section>
  `,
  styles: `
    :host { display: flex; justify-content: center; padding: 48px 16px; }
    .verificar { max-width: 460px; width: 100%; padding: 32px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 12px; }
    h1 { font-family: var(--fuente-titulos); color: var(--cacao); font-size: 1.5rem; margin: 0; }
    p { margin: 0; color: var(--texto-suave); }
    .material-symbols-outlined { font-size: 48px; color: var(--rosa-fuerte); }
    .ok { color: var(--exito); }
    .mal { color: var(--error); }
  `,
})
export class VerificarComponent implements OnInit {

  private route = inject(ActivatedRoute);
  private loginService = inject(LoginService);
  private cdr = inject(ChangeDetectorRef);
  private enNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  estado: 'cargando' | 'ok' | 'error' = 'cargando';
  mensaje = '';

  ngOnInit(): void {
    // Solo en el navegador: el render del servidor no debe gastar el enlace.
    if (!this.enNavegador) return;
    const token = this.route.snapshot.queryParamMap.get('token') ?? '';
    this.loginService.verificarCorreo(token).subscribe({
      next: () => {
        this.estado = 'ok';
        this.cdr.markForCheck();
      },
      error: err => {
        this.estado = 'error';
        this.mensaje = err?.error?.error || 'No se pudo confirmar el correo. Intentá de nuevo.';
        this.cdr.markForCheck();
      },
    });
  }
}
