import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from "@angular/router";
import { LoginService } from '../../../../api/services/loginService/loginService.service';
import { PasswordModule } from 'primeng/password';

@Component({
  selector: 'app-login-component',
  imports: [ReactiveFormsModule, RouterLink, PasswordModule],
  templateUrl: './login-component.html',
  styleUrl: './login-component.css',
})
export class LoginComponent {

  private fb = inject(FormBuilder);
  private loginService = inject(LoginService);
  error = '';
  sinVerificar = false;
  avisoReenvio = '';
  enviando = false;

  formLogin = this.fb.group({
    correo: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  })

  login(){
    if(this.formLogin.invalid){
      this.formLogin.markAllAsTouched();
      return;
    }

    const data = {
      correo: this.formLogin.value.correo!,
      password: this.formLogin.value.password!
    }

    this.error = '';
    this.sinVerificar = false;
    this.avisoReenvio = '';
    this.enviando = true;
    this.loginService.login(data).subscribe({
      next: (res) => {
        this.loginService.guardarUsuarioEnSession(res.usuario);
        // Recarga completa para que el header muestre la sesión.
        window.location.href = '/home';
      },
      error: err => {
        this.sinVerificar = !!err?.error?.sinVerificar;
        // 403: falta confirmar el correo. 429: demasiados intentos.
        this.error = err?.status === 403 || err?.status === 429 ? err.error?.error : 'Correo o contraseña incorrectos.';
        this.enviando = false;
      }
    })
  }

  reenviar(){
    this.loginService.reenviarVerificacion(this.formLogin.value.correo!).subscribe({
      next: res => this.avisoReenvio = res.message,
      error: err => this.avisoReenvio = err?.error?.error || 'No se pudo reenviar. Probá en unos minutos.'
    });
  }

}
