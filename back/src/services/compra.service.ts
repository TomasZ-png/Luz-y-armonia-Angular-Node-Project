import { CompraRepository } from "../repository/compra.repository";
import { MiCarritoRepository } from "../repository/miCarrito.repository";
import { prisma } from "../prisma";
import { avisarPedido } from "./notificaciones.service";
import { estadoProducto, estadoVariante, parsearCantidad, varianteActiva } from "./estados";

/** Estados desde los que un pago aprobado todavía se acepta (p. ej. pago en efectivo acreditado tarde). */
const ESTADOS_PAGABLES = ['CREADA', 'PENDIENTE_PAGO', 'CANCELADA', 'EXPIRADA'];

class SinStockError extends Error {}

export class CompraService {

    constructor(
        private compraRepository: CompraRepository,
        private carritoRepository: MiCarritoRepository,
    ){}

    async getCompraById(idCompra: number){
        await this.compraRepository.expirarComprasViejas();
        return await this.compraRepository.getCompraById(idCompra);
    }

    async comprarUnidad (idUsuario: number, idVariante: number, cantidadPedida: any){
        const cantidad = parsearCantidad(cantidadPedida);

        return await prisma.$transaction(async (tx) => {
            const variante = await tx.varianteProducto.findUnique({
                where: { id: idVariante },
                include: { Producto: true }
            });

            if(!variante || !varianteActiva(variante)){
                throw new Error('El producto no está disponible');
            }

            if(variante.stock < cantidad){
                throw new Error('La cantidad supera el stock del producto');
            }

            return await tx.compra.create({
                data: {
                    idUsuario,
                    total: variante.precio * cantidad,
                    subtotal: variante.precio * cantidad,
                    Producto_Compra: {
                        create: { idVariante, cantidad }
                    }
                }
            });
        });
    }

    /** Todo o nada: si algún item no está disponible no se crea la compra ni se vacía el carrito. */
    async comprarCarrito(idUsuario:number){
        const carritoUser = await this.carritoRepository.getCarritoByUserId(idUsuario);

        if(!carritoUser || carritoUser.Mi_Carrito_Producto.length === 0){
            throw new Error('El carrito esta vacio');
        }

        return await prisma.$transaction(async (tx) => {
            let total = 0;

            for(const item of carritoUser.Mi_Carrito_Producto){
                const variante = item.VarianteProducto;
                const nombre = `${variante.Producto.nombre} (${variante.Aroma.aroma})`;

                if(!varianteActiva(variante)){
                    throw new Error(`"${nombre}" ya no está disponible. Quitalo del carrito para continuar.`);
                }

                if(variante.stock < item.cantidad){
                    throw new Error(`No hay stock suficiente de "${nombre}". Disponible: ${variante.stock}.`);
                }

                total += variante.precio * item.cantidad;
            }

            const compra = await tx.compra.create({
                data: {
                    idUsuario,
                    total,
                    subtotal: total,
                    Producto_Compra: {
                        create: carritoUser.Mi_Carrito_Producto.map(item => ({
                            idVariante: item.idVariante,
                            cantidad: item.cantidad
                        }))
                    }
                }
            });

            await tx.mi_Carrito_Producto.deleteMany({ where: { idCarrito: carritoUser.id } });

            return compra;
        });
    }

    async getCompras(idUsuario:number){
        // Primero se expiran las viejas, así la lista ya devuelve el estado correcto.
        await this.compraRepository.expirarComprasViejas(idUsuario);
        return await this.compraRepository.getAllByUser(idUsuario);
    }

    /**
     * Marca la compra como pagada y descuenta stock UNA sola vez, aunque Mercado Pago
     * mande la notificación repetida o en paralelo (el cambio de estado es condicional y atómico).
     */
    async marcarCompraComoPagada(compraId:number, paymentId: string, montoPagado: number){
        try {
            // Solo se avisa la primera vez que la compra pasa a pagada (MP repite notificaciones).
            if(await this.aplicarPago(compraId, paymentId, montoPagado)){
                avisarPedido('PAGO_CONFIRMADO', compraId);
            }
        } catch (error) {
            if(!(error instanceof SinStockError)) throw error;
            // Se cobró pero no alcanza el stock: queda para que el admin lo resuelva a mano.
            await prisma.compra.updateMany({
                where: { id: compraId, estado: { in: ESTADOS_PAGABLES } },
                data: { estado: 'PAGADA_SIN_STOCK', paymentId }
            });
        }
    }

    private async aplicarPago(compraId:number, paymentId: string, montoPagado: number): Promise<boolean> {
        return await prisma.$transaction(async (tx) => {
            const compra = await tx.compra.findUnique({ where: { id: compraId } });

            if(!compra){
                throw new Error(`La compra ${compraId} no existe`);
            }

            if(compra.estado === 'ESPERANDO_ENVIO'){
                // Pagó con un link viejo después de cambiar la entrega: el dinero entró, lo resuelve la admin a mano.
                console.error(`Compra ${compraId}: pago ${paymentId} recibido mientras esperaba cotización de envío`);
                await tx.compra.update({ where: { id: compraId }, data: { estado: 'REVISAR_PAGO', paymentId } });
                return false;
            }

            if(!ESTADOS_PAGABLES.includes(compra.estado)){
                if(compra.paymentId && compra.paymentId !== paymentId){
                    console.error(`Compra ${compraId}: segundo pago (${paymentId}) además del ${compra.paymentId}. Revisar si hay que devolver uno.`);
                }
                return false; // Ya procesada (PAGADA u otra): nada que hacer.
            }

            if(Math.abs(montoPagado - compra.total) > 0.01){
                console.error(`Compra ${compraId}: monto pagado ${montoPagado} distinto del total ${compra.total}`);
                await tx.compra.update({ where: { id: compraId }, data: { estado: 'REVISAR_PAGO', paymentId } });
                return false;
            }

            const tomada = await tx.compra.updateMany({
                where: { id: compraId, estado: { in: ESTADOS_PAGABLES } },
                data: { estado: 'PAGADA', paymentId }
            });

            if(tomada.count !== 1){
                return false; // Otra notificación ganó la carrera.
            }

            const items = await tx.producto_Compra.findMany({
                where: {idCompra: compraId},
                include: {VarianteProducto: true}
            });

            const productosAfectados = new Set<number>();

            for(const item of items){
                // Descuento condicional: si otra compra se llevó el stock, no queda negativo.
                const descontado = await tx.varianteProducto.updateMany({
                    where: { id: item.idVariante, stock: { gte: item.cantidad } },
                    data: { stock: { decrement: item.cantidad } }
                });

                if(descontado.count !== 1){
                    throw new SinStockError(); // revierte toda la transacción
                }

                const actualizada = await tx.varianteProducto.findUniqueOrThrow({ where: { id: item.idVariante } });

                await tx.varianteProducto.update({
                    where: { id: item.idVariante },
                    data: { estado: estadoVariante(actualizada.stock, actualizada.estado) }
                });

                productosAfectados.add(actualizada.idProducto);
            }

            for(const idProducto of productosAfectados){
                const producto = await tx.producto.findUniqueOrThrow({ where: { id: idProducto } });
                const variantes = await tx.varianteProducto.findMany({ where: { idProducto } });

                await tx.producto.update({
                    where: { id: idProducto },
                    data: { estadoProducto: estadoProducto(variantes, producto.estadoProducto) }
                });
            }

            return true;
        });
    }

    /** Pago cancelado / devuelto por MP: solo afecta compras que todavía no se pagaron. */
    async marcarCompraComoCancelada(compraId:number){
        await prisma.compra.updateMany({
            where: { id: compraId, estado: { in: ['CREADA', 'PENDIENTE_PAGO'] } },
            data: { estado: 'CANCELADA' }
        });
    }
}
