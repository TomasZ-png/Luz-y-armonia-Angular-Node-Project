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
  error = false;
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

    this.error = false;
    this.enviando = true;
    this.loginService.login(data).subscribe({
      next: (res) => {
        this.loginService.guardarUsuarioEnSession(res.usuario);
        // Recarga completa para que el header muestre la sesión.
        window.location.href = '/home';
      },
      error: () => {
        this.error = true;
        this.enviando = false;
      }
    })
  }

}
