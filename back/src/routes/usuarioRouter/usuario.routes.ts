import { Router } from "express";
import { UsuarioController } from "../../controllers/usuario.controller";
import { limiteLogin, limiteRegistro, limiteVerificacion } from "../../middlewares/limites";
import { isAuthenticated } from "../../middlewares/jwt.middleware";

const usuarioRouter = Router();
const usuarioController = new UsuarioController();

usuarioRouter.post("/registrarse", limiteRegistro, usuarioController.signUp.bind(usuarioController));
usuarioRouter.post("/login", limiteLogin, usuarioController.login.bind(usuarioController));
usuarioRouter.post("/verificar", limiteVerificacion, usuarioController.verificar.bind(usuarioController));
usuarioRouter.post("/reenviar-verificacion", limiteVerificacion, usuarioController.reenviarVerificacion.bind(usuarioController));
usuarioRouter.post("/logout", usuarioController.logout.bind(usuarioController));
// Antes existía GET /usuario/:id público que devolvía cualquier usuario con su hash.
usuarioRouter.get("/me", isAuthenticated, usuarioController.me.bind(usuarioController));

export default usuarioRouter;
