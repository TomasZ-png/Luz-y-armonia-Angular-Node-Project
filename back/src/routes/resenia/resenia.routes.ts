import { Router } from "express";
import { ReseniaController } from "../../controllers/resenia.controller";
import { isAuthenticated } from "../../middlewares/jwt.middleware";

const reseniaRouter = Router();
const reseniaController = new ReseniaController();

reseniaRouter.get('/:id', reseniaController.getReseniaByProduct.bind(reseniaController));
reseniaRouter.post('/calificar/:id', isAuthenticated, reseniaController.createResenia.bind(reseniaController));

export default reseniaRouter;
