import { type Request, type Response } from "express"
import { AromaRepository } from "../repository/aroma.repository";
import { AromaService } from "../services/aroma.service";
import { respuestaDeError } from "../services/producto.service";

const aromaRepository = new AromaRepository();
const aromaService = new AromaService(aromaRepository);

export class AromaController{

    async getAll(req:Request, res:Response){
        try {
            const aromas = await aromaService.getAll();
            res.status(200).json(aromas);
        } catch (error) {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }

    async create(req:Request, res:Response){
        try {
            const aroma = await aromaService.create(req.body?.aroma);
            res.status(200).json({message: 'Aroma agregado correctamente', aroma: aroma});
        } catch (error:any) {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }

    async delete(req:Request, res:Response){
        try {
            const id = Number(req.params.id);

            if(!Number.isInteger(id)){
                return res.status(400).json({message: 'El id debe ser un numero valido'});
            }

            await aromaService.delete(id);
            res.status(200).json({message: 'Aroma eliminado correctamente'})
        } catch (error:any) {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }
}
