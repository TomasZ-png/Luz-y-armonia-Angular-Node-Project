import { Router } from "express";
import { AromaController } from "../../controllers/aroma.controller";
import { isAdmin } from "../../middlewares/jwt.middleware";

const aromaRouter = Router();
const aromaController = new AromaController();

aromaRouter.get('/', aromaController.getAll.bind(aromaController));
aromaRouter.post('/agregar', isAdmin, aromaController.create.bind(aromaController));
aromaRouter.delete('/eliminar/:id', isAdmin, aromaController.delete.bind(aromaController));

export default aromaRouter;
