import { mensajePublico } from "../services/errores";
import { type Request, type Response } from "express"
import { ReseniaRepository } from "../repository/resenia.repository";
import { ReseniaService } from "../services/resenia.service";
import { ProductoRepository } from "../repository/producto.repository";

const reseniaRepository = new ReseniaRepository();
const productoRepository = new ProductoRepository();
const reseniaService = new ReseniaService(reseniaRepository, productoRepository);

export class ReseniaController{

    async createResenia(req: Request, res: Response){
        try {
            const idUsuario = req.user!.id;
            const idProducto = Number(req.params.id);

            if(!Number.isInteger(idProducto)){
                return res.status(400).json({error: 'El id del producto no es válido'});
            }

            const { calificacion, comentario } = req.body ?? {};

            const resenia = await reseniaService.createResenia({ idUsuario, idProducto, calificacion, comentario });
            res.status(200).json(resenia);
        } catch (error: any) {
            res.status(400).json({error: mensajePublico(error)})
        }
    }

    async getReseniaByProduct(req: Request, res: Response){
        try {
            const idProducto = Number(req.params.id);

            if(!Number.isInteger(idProducto)){
                return res.status(400).json({error: 'El id del producto no es válido'});
            }

            const resenias = await reseniaService.getReseniaByProduct(idProducto);

            res.status(200).json(resenias);
        } catch (error: any) {
            res.status(400).json({error: mensajePublico(error)})
        }
    }
}
