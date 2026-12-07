import { mensajePublico } from "../services/errores";
import { type Request, type Response } from "express"
import { MiCarritoRepository } from "../repository/miCarrito.repository";
import { CarritoService } from "../services/carrito.service";
import { VarianteRepository } from "../repository/variante.repository";

const carritoRepository = new MiCarritoRepository();
const varianteRepository = new VarianteRepository();
const carritoService = new CarritoService(carritoRepository, varianteRepository);

function idVarianteDeRuta(req: Request): number | null {
    const id = Number(req.params.id);
    return Number.isInteger(id) && id > 0 ? id : null;
}

// Todas las rutas de carrito pasan por isAuthenticated, así que req.user siempre existe.
export class CarritoController{

    async getCarritoByUserId(req:Request, res:Response){
        try {
            const carrito = await carritoService.getCarritoByUserId(req.user!.id);
            res.status(200).json(carrito);
        } catch (error:any) {
            res.status(400).json({message: mensajePublico(error)});
        }
    }

    async agregarProductoAlCarrito(req:Request, res:Response){
        try {
            const idVariante = idVarianteDeRuta(req);

            if(!idVariante){
                return res.status(400).json({ message: 'Variante inválida' });
            }

            const resultado = await carritoService.agregarProductoAlCarrito(req.user!.id, idVariante, req.body?.cantidad);
            res.status(200).json(resultado);
        } catch (error:any) {
            res.status(400).json({message: mensajePublico(error)});
        }
    }

    async actualizarCantidad(req:Request, res:Response){
        try {
            const idVariante = idVarianteDeRuta(req);

            if(!idVariante){
                return res.status(400).json({ message: 'Variante inválida' });
            }

            const resultado = await carritoService.actualizarCantidad(req.user!.id, idVariante, req.body?.cantidad);
            res.status(200).json(resultado);
        } catch (error:any) {
            res.status(400).json({message: mensajePublico(error)});
        }
    }

    async eliminarProductoAlCarrito(req:Request, res:Response){
        try {
            const idVariante = idVarianteDeRuta(req);

            if(!idVariante){
                return res.status(400).json({ message: 'Variante inválida' });
            }

            const resultado = await carritoService.eliminarProductoDelCarrito(req.user!.id, idVariante);
            res.status(200).json(resultado);
        } catch (error:any) {
            res.status(400).json({message: mensajePublico(error)});
        }
    }
}
