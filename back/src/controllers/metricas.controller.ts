import { type Request, type Response } from "express";
import { MetricasRepository } from "../repository/metricas.repository";
import { MetricasService, parsearPeriodo } from "../services/metricas.service";
import { respuestaDeError } from "../services/producto.service";

const metricasService = new MetricasService(new MetricasRepository());

export class MetricasController {

    async obtener(req: Request, res: Response) {
        try {
            res.json(await metricasService.obtener(parsearPeriodo(req.query.dias)));
        } catch (error) {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }

    async masElegidos(_req: Request, res: Response) {
        try {
            res.json(await metricasService.masElegidos());
        } catch (error) {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }

    async mejorCalificados(_req: Request, res: Response) {
        try {
            res.json(await metricasService.mejorCalificados());
        } catch (error) {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }
}
