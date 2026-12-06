import { type Request, type Response } from "express";
import { FeriaRepository } from "../repository/feria.repository";
import { FeriaService, parsearFecha, parsearFeria } from "../services/feria.service";
import { respuestaDeError, ValidacionError } from "../services/producto.service";

const feriaService = new FeriaService(new FeriaRepository());

function parsearId(valor: any): number {
    const id = Number(valor);
    if (!Number.isInteger(id) || id <= 0) throw new ValidacionError('El id no es válido.');
    return id;
}

function responderError(res: Response, error: any) {
    const { status, mensaje } = respuestaDeError(error);
    res.status(status).json({ message: mensaje });
}

export class FeriaController {

    async getActivas(_req: Request, res: Response) {
        try {
            res.json(await feriaService.getActivas());
        } catch (error) {
            responderError(res, error);
        }
    }

    async getTodas(_req: Request, res: Response) {
        try {
            res.json(await feriaService.getTodas());
        } catch (error) {
            responderError(res, error);
        }
    }

    async crear(req: Request, res: Response) {
        try {
            res.status(201).json(await feriaService.crear(parsearFeria(req.body)));
        } catch (error) {
            responderError(res, error);
        }
    }

    async modificar(req: Request, res: Response) {
        try {
            res.json(await feriaService.modificar(parsearId(req.params.id), parsearFeria(req.body)));
        } catch (error) {
            responderError(res, error);
        }
    }

    async cambiarEstado(req: Request, res: Response) {
        try {
            if (typeof req.body?.activo !== 'boolean') throw new ValidacionError('Indicá si la feria se muestra o no.');
            res.json(await feriaService.cambiarEstado(parsearId(req.params.id), req.body.activo));
        } catch (error) {
            responderError(res, error);
        }
    }

    async eliminar(req: Request, res: Response) {
        try {
            await feriaService.eliminar(parsearId(req.params.id));
            res.status(204).send();
        } catch (error) {
            responderError(res, error);
        }
    }

    async agregarFecha(req: Request, res: Response) {
        try {
            res.status(201).json(await feriaService.agregarFecha(parsearId(req.params.id), parsearFecha(req.body)));
        } catch (error) {
            responderError(res, error);
        }
    }

    async modificarFecha(req: Request, res: Response) {
        try {
            res.json(await feriaService.modificarFecha(parsearId(req.params.idFecha), parsearFecha(req.body)));
        } catch (error) {
            responderError(res, error);
        }
    }

    async eliminarFecha(req: Request, res: Response) {
        try {
            await feriaService.eliminarFecha(parsearId(req.params.idFecha));
            res.status(204).send();
        } catch (error) {
            responderError(res, error);
        }
    }
}
