import { Router } from "express";
import { BannerController } from "../../controllers/banner.controller";
import { uploadBanner } from "../../config/multer";
import { verificarImagenes } from "../../middlewares/verificarImagen";
import { isAdmin } from "../../middlewares/jwt.middleware";

const bannerRouter = Router();
const bannerController = new BannerController();

// Público: los banners activos para el slider del inicio.
bannerRouter.get("/", bannerController.getActivos.bind(bannerController));

// Administración (isAdmin antes de multer para no guardar archivos de quien no es admin).
bannerRouter.get("/todos", isAdmin, bannerController.getTodos.bind(bannerController));
bannerRouter.post("/", isAdmin, uploadBanner.single('imagen'), verificarImagenes, bannerController.crear.bind(bannerController));
bannerRouter.put("/orden", isAdmin, bannerController.reordenar.bind(bannerController));
bannerRouter.put("/:id", isAdmin, uploadBanner.single('imagen'), verificarImagenes, bannerController.modificar.bind(bannerController));
bannerRouter.patch("/:id/estado", isAdmin, bannerController.cambiarEstado.bind(bannerController));
bannerRouter.delete("/:id", isAdmin, bannerController.eliminar.bind(bannerController));

export default bannerRouter;
