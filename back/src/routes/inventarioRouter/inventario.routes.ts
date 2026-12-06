import { Router } from "express";
import { InventarioController } from "../../controllers/inventario.controller";
import { isAdmin } from "../../middlewares/jwt.middleware";

const inventarioRouter = Router();
const controller = new InventarioController();

// Todo el inventario es solo para la administración.
inventarioRouter.use(isAdmin);

inventarioRouter.get("/", controller.listar.bind(controller));
inventarioRouter.post("/precios/vista-previa", controller.vistaPrevia.bind(controller));
inventarioRouter.post("/precios/aplicar", controller.aplicarPrecios.bind(controller));
inventarioRouter.patch("/variantes", controller.guardarCambios.bind(controller));

export default inventarioRouter;
