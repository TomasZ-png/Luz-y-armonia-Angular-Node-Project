import { Router } from "express";
import { CompraController } from "../../controllers/compra.controller";
import { isAuthenticated } from "../../middlewares/jwt.middleware";

const compraRouter = Router();
const compraController = new CompraController();

compraRouter.use(isAuthenticated);

compraRouter.get('/', compraController.getAllByUser.bind(compraController));
compraRouter.get('/:id', compraController.getCompraById.bind(compraController));
// :id = id de la VARIANTE (producto + aroma) que se compra.
compraRouter.post('/producto/:id', compraController.comprarPorUnidad.bind(compraController));
compraRouter.post('/carrito', compraController.comprarCarrito.bind(compraController));

export default compraRouter;
