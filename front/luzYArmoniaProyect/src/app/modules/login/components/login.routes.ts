import { Routes } from "@angular/router";
import { LoginComponent } from "./login-component/login-component";
import { SignupComponent } from "./signup-component/signup-component";
import { VerificarComponent } from "./verificar-component/verificar-component";

export const loginRoutes: Routes = [
  {
    path: '',
    children: [
      {
        path: '',
        component: LoginComponent
      },
      {
        path: 'registrarse',
        component: SignupComponent
      },
      {
        path: 'verificar',
        component: VerificarComponent
      }
    ]
  }
]
