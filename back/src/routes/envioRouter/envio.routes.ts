import { Router } from "express";
import { EnvioController } from "../../controllers/envio.controller";
import { isAdmin, isAuthenticated } from "../../middlewares/jwt.middleware";

const envioRouter = Router();
const c = new EnvioController();

// Público: monto de envío gratis, retiro y ferias disponibles.
envioRouter.get("/config", c.config.bind(c));

// Cliente
envioRouter.get("/direccion", isAuthenticated, c.getDireccion.bind(c));
envioRouter.put("/direccion", isAuthenticated, c.guardarDireccion.bind(c));
// :id = id de la compra
envioRouter.put("/compra/:id", isAuthenticated, c.elegirEnvio.bind(c));
envioRouter.patch("/compra/:id/recibido", isAuthenticated, c.recibido.bind(c));

// Administración
envioRouter.get("/config/admin", isAdmin, c.configAdmin.bind(c));
envioRouter.put("/config", isAdmin, c.guardarConfig.bind(c));
envioRouter.get("/pedidos", isAdmin, c.pedidos.bind(c));
envioRouter.patch("/pedidos/:id/cotizar", isAdmin, c.cotizar.bind(c));
envioRouter.patch("/pedidos/:id/despacho", isAdmin, c.despachar.bind(c));
envioRouter.patch("/pedidos/:id/estado", isAdmin, c.cambiarEstado.bind(c));

export default envioRouter;
