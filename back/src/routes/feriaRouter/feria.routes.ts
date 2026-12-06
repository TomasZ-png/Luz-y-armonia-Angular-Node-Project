import { Router } from "express";
import { FeriaController } from "../../controllers/feria.controller";
import { isAdmin } from "../../middlewares/jwt.middleware";

const feriaRouter = Router();
const feriaController = new FeriaController();

// Público: ferias activas con sus próximas fechas.
feriaRouter.get("/", feriaController.getActivas.bind(feriaController));

// Administración.
feriaRouter.get("/todas", isAdmin, feriaController.getTodas.bind(feriaController));
feriaRouter.post("/", isAdmin, feriaController.crear.bind(feriaController));
feriaRouter.put("/fechas/:idFecha", isAdmin, feriaController.modificarFecha.bind(feriaController));
feriaRouter.delete("/fechas/:idFecha", isAdmin, feriaController.eliminarFecha.bind(feriaController));
feriaRouter.put("/:id", isAdmin, feriaController.modificar.bind(feriaController));
feriaRouter.patch("/:id/estado", isAdmin, feriaController.cambiarEstado.bind(feriaController));
feriaRouter.delete("/:id", isAdmin, feriaController.eliminar.bind(feriaController));
feriaRouter.post("/:id/fechas", isAdmin, feriaController.agregarFecha.bind(feriaController));

export default feriaRouter;
