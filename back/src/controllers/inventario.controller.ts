import { type Request, type Response } from "express";
import { InventarioRepository } from "../repository/inventario.repository";
import { InventarioService, parsearAjuste } from "../services/inventario.service";
import { respuestaDeError } from "../services/producto.service";

const inventarioService = new InventarioService(new InventarioRepository());

function responder(res: Response, accion: () => Promise<unknown>) {
    return accion()
        .then(datos => res.json(datos))
        .catch(error => {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        });
}

export class InventarioController {

    listar(_req: Request, res: Response) {
        return responder(res, () => inventarioService.listar());
    }

    vistaPrevia(req: Request, res: Response) {
        return responder(res, async () => inventarioService.vistaPrevia(parsearAjuste(req.body)));
    }

    aplicarPrecios(req: Request, res: Response) {
        return responder(res, async () => inventarioService.aplicarAjuste(parsearAjuste(req.body)));
    }

    guardarCambios(req: Request, res: Response) {
        return responder(res, () => inventarioService.guardarCambios(req.body));
    }
}
