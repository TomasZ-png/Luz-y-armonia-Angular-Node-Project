import { MiCarritoRepository } from "../repository/miCarrito.repository";
import { VarianteRepository } from '../repository/variante.repository';
import { parsearCantidad, varianteActiva } from "./estados";

export class CarritoService {
    constructor(private carritoRepository: MiCarritoRepository,
                private varianteRepository: VarianteRepository,
            ){}

    private async obtenerOCrearCarrito(idUsuario: number){
        const carrito = await this.carritoRepository.getCarritoByUserId(idUsuario);
        if(carrito) return carrito;

        await this.carritoRepository.createCarrito(idUsuario);
        return (await this.carritoRepository.getCarritoByUserId(idUsuario))!;
    }

    async getCarritoByUserId(idUsuario:number){
        return await this.obtenerOCrearCarrito(idUsuario);
    }

    async agregarProductoAlCarrito(userId: number, varianteId:number, cantidadPedida:any){
        const cantidad = parsearCantidad(cantidadPedida);
        const carrito = await this.obtenerOCrearCarrito(userId);

        const variante = await this.varianteRepository.getVarianteById(varianteId);

        if(!variante || !varianteActiva(variante)) {
            throw new Error('El producto no está disponible');
        }

        const enCarrito = await this.carritoRepository.getItem(carrito.id, varianteId);
        const total = (enCarrito?.cantidad ?? 0) + cantidad;

        if(total > variante.stock){
            throw new Error(`Solo hay ${variante.stock} unidad(es) disponibles de este aroma`);
        }

        return await this.carritoRepository.agregarProductoAlCarrito(carrito.id, varianteId, cantidad);
    }

    /** Fija la cantidad de un producto que ya está en el carrito (no suma: reemplaza). */
    async actualizarCantidad(userId: number, varianteId: number, cantidadPedida: any){
        const cantidad = parsearCantidad(cantidadPedida);
        const carrito = await this.obtenerOCrearCarrito(userId);

        const item = await this.carritoRepository.getItem(carrito.id, varianteId);
        if(!item) throw new Error('Ese producto no está en tu carrito');

        const variante = await this.varianteRepository.getVarianteById(varianteId);
        if(!variante || !varianteActiva(variante)) {
            throw new Error('El producto no está disponible');
        }
        if(cantidad > variante.stock){
            throw new Error(`Solo hay ${variante.stock} unidad(es) disponibles de este aroma`);
        }

        return await this.carritoRepository.actualizarCantidad(carrito.id, varianteId, cantidad);
    }

    async eliminarProductoDelCarrito(userId:number, varianteId:number){
        const carrito = await this.obtenerOCrearCarrito(userId);
        return await this.carritoRepository.eliminarProductoDelCarrito(carrito.id, varianteId);
    }
}
