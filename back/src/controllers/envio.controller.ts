import { type Request, type Response } from "express";
import { EnvioRepository } from "../repository/envio.repository";
import { FeriaRepository } from "../repository/feria.repository";
import { EnvioService } from "../services/envio.service";
import { respuestaDeError } from "../services/producto.service";

const envioService = new EnvioService(new EnvioRepository(), new FeriaRepository());

function responder(res: Response, accion: () => Promise<unknown>) {
    return accion()
        .then(datos => res.json(datos))
        .catch(error => {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        });
}

function idDeRuta(req: Request): number {
    const id = Number(req.params.id);
    return Number.isInteger(id) && id > 0 ? id : 0;
}

export class EnvioController {

    config(_req: Request, res: Response) {
        return responder(res, () => envioService.getConfigPublica());
    }

    configAdmin(_req: Request, res: Response) {
        return responder(res, () => envioService.getConfigAdmin());
    }

    guardarConfig(req: Request, res: Response) {
        return responder(res, () => envioService.guardarConfig(req.body));
    }

    getDireccion(req: Request, res: Response) {
        return responder(res, () => envioService.getDireccion(req.user!.id));
    }

    guardarDireccion(req: Request, res: Response) {
        return responder(res, () => envioService.guardarDireccion(req.user!.id, req.body));
    }

    elegirEnvio(req: Request, res: Response) {
        return responder(res, () => envioService.elegirEnvio(req.user!.id, idDeRuta(req), req.body));
    }

    recibido(req: Request, res: Response) {
        return responder(res, () => envioService.confirmarRecepcion(req.user!.id, idDeRuta(req)));
    }

    pedidos(req: Request, res: Response) {
        return responder(res, () => envioService.pedidos(req.query.estado));
    }

    cotizar(req: Request, res: Response) {
        return responder(res, () => envioService.cotizar(idDeRuta(req), req.body));
    }

    despachar(req: Request, res: Response) {
        return responder(res, () => envioService.despachar(idDeRuta(req), req.body));
    }

    cambiarEstado(req: Request, res: Response) {
        return responder(res, () => envioService.cambiarEstadoEnvio(idDeRuta(req), req.body));
    }
}
