import { Router } from "express";
import { FavoritoController } from "../../controllers/favorito.controller";
import { isAuthenticated } from "../../middlewares/jwt.middleware";

const favoritoRouter = Router();
const favoritoController = new FavoritoController();

favoritoRouter.use(isAuthenticated);

favoritoRouter.get('/', favoritoController.getFavoritos.bind(favoritoController));
favoritoRouter.post('/agregar/:id', favoritoController.agregarAFavoritos.bind(favoritoController));
favoritoRouter.delete('/eliminar/:id', favoritoController.eliminarDeFavoritos.bind(favoritoController));
favoritoRouter.get('/prodEnFav/:id', favoritoController.productoEnFav.bind(favoritoController));

export default favoritoRouter;
