import { Router } from 'express';
import { MercadoPagoController } from '../../controllers/pago.controller';
import { isAuthenticated } from '../../middlewares/jwt.middleware';

const mercadoPagoRouter = Router();
const mercadoPagoController = new MercadoPagoController();

mercadoPagoRouter.post('/preferencia', isAuthenticated, mercadoPagoController.crearPreferencia.bind(mercadoPagoController));

export default mercadoPagoRouter;
