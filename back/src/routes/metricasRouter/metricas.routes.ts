import { Router } from "express";
import { MetricasController } from "../../controllers/metricas.controller";
import { isAdmin } from "../../middlewares/jwt.middleware";

const metricasRouter = Router();
const metricasController = new MetricasController();

// Público: solo los ids de los productos más elegidos / mejor calificados (para el inicio).
metricasRouter.get("/mas-elegidos", metricasController.masElegidos.bind(metricasController));
metricasRouter.get("/mejor-calificados", metricasController.mejorCalificados.bind(metricasController));

// Administración: panel de métricas del negocio.
metricasRouter.get("/", isAdmin, metricasController.obtener.bind(metricasController));

export default metricasRouter;
