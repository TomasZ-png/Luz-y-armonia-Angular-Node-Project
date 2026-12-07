import { type Request, type Response} from 'express';
import { CompraRepository } from "../repository/compra.repository";
import { MiCarritoRepository } from "../repository/miCarrito.repository";
import { CompraService } from "../services/compra.service";
import { FirmaInvalidaError, WebHookService } from "../services/webHook.service";

const compraRepository = new CompraRepository()
const carritoRepository = new MiCarritoRepository()
const compraService = new CompraService(compraRepository, carritoRepository);
const webhookService = new WebHookService(compraService);

export class WebhookController {
    async recibir(req:Request, res:Response){
        try {
            await webhookService.procesarEvento(req);
            res.status(200).json('Exito');
        } catch (error:any) {
            if (error instanceof FirmaInvalidaError) {
                return res.status(401).json({ error: 'Firma inválida' });
            }
            // 500 => Mercado Pago reintenta la notificación más tarde.
            console.error('Error webhook:', error.message);
            res.status(500).json({ error: 'Error procesando la notificación' });
        }
    }
}
