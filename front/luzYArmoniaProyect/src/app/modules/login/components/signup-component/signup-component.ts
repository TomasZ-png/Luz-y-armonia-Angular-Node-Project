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

  isInvalid(controlFormName:string){
    const control = this.formSignUp.get(controlFormName);
    return control?.touched && control.invalid;
  }

}
