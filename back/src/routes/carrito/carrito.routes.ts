import { Router } from "express";
import { CarritoController } from "../../controllers/carrito.controller";
import { isAuthenticated } from "../../middlewares/jwt.middleware";

const carritoRouter = Router();
const carritoController = new CarritoController();

carritoRouter.use(isAuthenticated);

carritoRouter.get("/", carritoController.getCarritoByUserId.bind(carritoController));
// :id = id de la VARIANTE (producto + aroma), no del producto.
carritoRouter.post("/agregar/:id", carritoController.agregarProductoAlCarrito.bind(carritoController));
carritoRouter.patch("/cantidad/:id", carritoController.actualizarCantidad.bind(carritoController));
carritoRouter.delete("/eliminar/:id", carritoController.eliminarProductoAlCarrito.bind(carritoController));

export default carritoRouter;
