import { Router } from "express";
import { ProductoController } from "../../controllers/producto.controller";
import { upload } from "../../config/multer";
import { limiteBusqueda } from "../../middlewares/limites";
import { verificarImagenes } from "../../middlewares/verificarImagen";
import { isAdmin } from "../../middlewares/jwt.middleware";

const productoRouter = Router();
const productoController = new ProductoController();

// --- Administración (antes no tenían ninguna protección) ---
// isAdmin va antes de multer para no guardar archivos de quien no es admin.
productoRouter.post(
    "/agregar",
    isAdmin,
    upload.array('imagenes', 10),
    verificarImagenes,
    productoController.createProduct.bind(productoController)
);

productoRouter.put(
    "/modificar/:id",
    isAdmin,
    upload.array('imagenes', 10),
    verificarImagenes,
    productoController.updateProduct.bind(productoController)
);

// Desactivar / reactivar en lugar de eliminar. Body: { activo: boolean }
productoRouter.patch("/:id/estado", isAdmin, productoController.cambiarEstadoProducto.bind(productoController));
productoRouter.patch("/variante/:id/estado", isAdmin, productoController.cambiarEstadoVariante.bind(productoController));

// --- Público ---
productoRouter.get("/", productoController.getAllProducts.bind(productoController));
productoRouter.get("/buscar", limiteBusqueda, productoController.getProductByNameOrAromaOrProduct.bind(productoController));
productoRouter.get("/:id", productoController.getProductById.bind(productoController));

export default productoRouter;
