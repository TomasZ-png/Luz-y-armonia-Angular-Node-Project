import { mensajePublico } from "../services/errores";
import { Request, Response } from 'express';
import { MercadoPagoService } from '../services/pago.service';
import { CompraRepository } from '../repository/compra.repository';

const compraRepository = new CompraRepository();
const mercadoPagoService = new MercadoPagoService(compraRepository);

export class MercadoPagoController{

    async crearPreferencia (req: Request, res: Response) {
        try {
            const id = Number(req.body?.id);

            if(!Number.isInteger(id) || id <= 0){
                return res.status(400).json({ error: 'Compra inválida' });
            }

            const pref = await mercadoPagoService.crearPreferencia(id, req.user!.id);
            res.json(pref);
        } catch (error: any) {
            if(error?.response){
                // Error de la API de Mercado Pago: se registra, pero no se le muestra al cliente.
                console.error('Error de Mercado Pago:', error.response.status, error.response.data);
                return res.status(502).json({ error: 'No se pudo iniciar el pago. Intentá de nuevo.' });
            }
            res.status(400).json({ error: mensajePublico(error) || 'Error creando preferencia' });
        }
    };
}
