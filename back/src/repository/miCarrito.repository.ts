import { prisma } from "../prisma";
export class MiCarritoRepository{

    async createCarrito(idUsuario:number){
        return await prisma.mi_Carrito.upsert({
            where: { idUsuario },
            update: {},
            create: { idUsuario }
        })
    }

    async getCarritoByUserId(idUsuario:number){
        return await prisma.mi_Carrito.findUnique({
            where: {idUsuario},
            include: {
                Mi_Carrito_Producto:{
                    orderBy: { id: 'asc' },
                    include: {
                        VarianteProducto: {
                            include: {
                                Aroma: true,
                                Producto: {
                                    include: {
                                        ImagenProducto: { orderBy: { id: 'asc' } }
                                    }
                                }
                            }
                        },
                    }
                }
            }
        });
    }

    async getItem(idCarrito:number, idVariante:number){
        return await prisma.mi_Carrito_Producto.findUnique({
            where: { idCarrito_idVariante: { idCarrito, idVariante } }
        });
    }

    async agregarProductoAlCarrito(idCarrito:number, idVariante:number, cantidad:number){
        return await prisma.mi_Carrito_Producto.upsert({
            where: {
                idCarrito_idVariante: {
                    idCarrito,
                    idVariante
                }
            },
            update: {
                cantidad: {
                    increment: cantidad
                }
            },
            create:{
                idCarrito,
                idVariante,
                cantidad
            }
        })
    }

    async actualizarCantidad(idCarrito:number, idVariante:number, cantidad:number){
        return await prisma.mi_Carrito_Producto.update({
            where: { idCarrito_idVariante: { idCarrito, idVariante } },
            data: { cantidad }
        })
    }

    async eliminarProductoDelCarrito(idCarrito:number, idVariante:number){
        return await prisma.mi_Carrito_Producto.deleteMany({
            where: { idCarrito, idVariante }
        })
    }

    async vaciarCarrito(idCarrito: number){
        return await prisma.mi_Carrito_Producto.deleteMany({
            where:{idCarrito}
        })
    }
}
