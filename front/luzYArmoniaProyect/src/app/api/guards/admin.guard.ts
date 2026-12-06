import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { LoginService } from "../services/loginService/loginService.service";

/**
 * Solo oculta pantallas de admin. La protección real está en el backend (middleware isAdmin).
 */
export const AdminGuard: CanActivateFn = () =>{

  const router = inject(Router);
  const loginService = inject(LoginService);

  const user = loginService.getUsuarioEnSession();

  if(!user){
    return router.createUrlTree(['/login']);
  }

  return user.rol === 'ADMIN' ? true : router.createUrlTree(['/home']);
}
