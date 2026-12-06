import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { HeaderComponent } from "./public/header/header-component";
import { LoginService } from './api/services/loginService/loginService.service';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { FooterComponent } from "./public/footer/footer-component";

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, HeaderComponent, ToastModule, FooterComponent],
  templateUrl: './app.html',
  styleUrls: ['./app.css'],
  providers: [MessageService]
})
export class App {
  protected readonly title = signal('luzYArmoniaProyect');

  private loginService = inject(LoginService);
  private router = inject(Router);

  /** En el login y el registro no se muestra el footer. */
  readonly esPantallaDeLogin = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => e.urlAfterRedirects.startsWith('/login'))
    ),
    { initialValue: this.router.url.startsWith('/login') }
  );

  isLogged(){
    return this.loginService.isLoggedIn();
  }

}
