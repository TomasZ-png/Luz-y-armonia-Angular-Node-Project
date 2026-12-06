import { Router } from "express";
import { UsuarioController } from "../../controllers/usuario.controller";
import { isAuthenticated } from "../../middlewares/jwt.middleware";

const usuarioRouter = Router();
const usuarioController = new UsuarioController();

usuarioRouter.post("/registrarse", usuarioController.signUp.bind(usuarioController));
usuarioRouter.post("/login", usuarioController.login.bind(usuarioController));
usuarioRouter.post("/logout", usuarioController.logout.bind(usuarioController));
// Antes existía GET /usuario/:id público que devolvía cualquier usuario con su hash.
usuarioRouter.get("/me", isAuthenticated, usuarioController.me.bind(usuarioController));

export default usuarioRouter;
