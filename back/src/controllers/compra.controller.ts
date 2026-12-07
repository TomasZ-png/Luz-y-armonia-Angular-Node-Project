import { mensajePublico } from "../services/errores";
import { type Request, type Response } from "express"

import { CompraRepository } from "../repository/compra.repository";
import { MiCarritoRepository } from "../repository/miCarrito.repository";
import { EnvioRepository } from "../repository/envio.repository";
import { CompraService } from "../services/compra.service";

const compraRepository = new CompraRepository();
const carritoRepository = new MiCarritoRepository();

const compraService = new CompraService(compraRepository, carritoRepository);

// Todas las rutas de compra pasan por isAuthenticated, así que req.user siempre existe.
export class CompraController {

    async getCompraById(req: Request, res: Response){
        try {
            const idCompra = Number(req.params.id);

            if(!Number.isInteger(idCompra) || idCompra <= 0){
                return res.status(404).json({error: 'El id no es valido o no existe.'});
            }

            const compra = await compraService.getCompraById(idCompra);

            // Misma respuesta si no existe o si es de otro usuario: no se revela qué ids existen.
            if(!compra || compra.idUsuario !== req.user!.id){
                return res.status(404).json({ error: "Compra no encontrada" });
            }

            // La dirección de retiro solo se entrega a quien ya pagó y eligió retirar ahí.
            if(compra.tipoEnvio === 'RETIRO_DOMICILIO' && compra.estado === 'PAGADA'){
                const c = await new EnvioRepository().getConfig();
                return res.status(200).json({ ...compra, datosRetiro: { direccion: c.direccionRetiro, horario: c.horarioRetiro, instrucciones: c.instruccionesRetiro } });
            }

            res.status(200).json(compra);
        } catch (error:any) {
            res.status(400).json({message: mensajePublico(error)});
        }
    }


    async comprarPorUnidad(req:Request, res:Response){
        try {
            const idVariante = Number(req.params.id);

            if(!Number.isInteger(idVariante) || idVariante <= 0){
                return res.status(400).json({ error: 'El producto no existe' });
            }

            const compra = await compraService.comprarUnidad(req.user!.id, idVariante, req.body?.cantidad);
            res.status(200).json(compra);
        } catch (error:any) {
            res.status(400).json({message: mensajePublico(error)});
        }
    }

    async comprarCarrito(req:Request, res:Response){
        try {
            const compra = await compraService.comprarCarrito(req.user!.id);
            res.status(200).json(compra);
        } catch (error:any) {
            res.status(400).json({message: mensajePublico(error)});
        }
    }

    async getAllByUser(req:Request, res:Response){
        try {
            const compras = await compraService.getCompras(req.user!.id);
            res.status(200).json(compras);
        } catch (error:any) {
            res.status(400).json({message: mensajePublico(error)});
        }
    }

}
