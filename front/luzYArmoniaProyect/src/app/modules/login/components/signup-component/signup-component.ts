import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LoginService } from '../../../../api/services/loginService/loginService.service';
import { RouterLink } from '@angular/router';
import { PasswordModule } from 'primeng/password';

@Component({
  selector: 'app-signup-component',
  imports: [ReactiveFormsModule, RouterLink, PasswordModule],
  templateUrl: './signup-component.html',
  standalone: true,
  styleUrl: './signup-component.css',
})
export class SignupComponent {

  private fb = inject(FormBuilder);
  private loginService = inject(LoginService);
  errorRegistro = '';
  enviando = false;
  /** Correo al que se mandó el enlace; mientras tiene valor se muestra el aviso. */
  correoPendiente = '';
  avisoReenvio = '';

  formSignUp = this.fb.group({
    nombre: ['', Validators.required],
    apellido: ['', Validators.required],
    correo: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  })

  signUp(){
    if(this.formSignUp.invalid){
      this.formSignUp.markAllAsTouched();
      return;
    }

    this.errorRegistro = '';
    this.enviando = true;
    this.loginService.registrarse(this.formSignUp.value).subscribe({
      next: (res) => {
        if (res.requiereVerificacion) {
          this.correoPendiente = this.formSignUp.value.correo!.trim();
          this.enviando = false;
          return;
        }
        this.loginService.guardarUsuarioEnSession(res.usuario);
        // Recarga completa para que el header muestre la sesión.
        window.location.href = '/home';
      },
      error: (error) => {
        this.errorRegistro = error?.error?.error || error?.error?.message || 'No se pudo completar el registro.';
        this.enviando = false;
      }
    })
  }

  reenviar(){
    this.loginService.reenviarVerificacion(this.correoPendiente).subscribe({
      next: res => this.avisoReenvio = res.message,
      error: err => this.avisoReenvio = err?.error?.error || 'No se pudo reenviar. Probá en unos minutos.'
    });
  }

  isInvalid(controlFormName:string){
    const control = this.formSignUp.get(controlFormName);
    return control?.touched && control.invalid;
  }

}
