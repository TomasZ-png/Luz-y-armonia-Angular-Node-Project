import { prisma } from "../prisma";

const includeItems = {
    Producto_Compra: {
        orderBy: { id: 'asc' as const },
        include: {
            VarianteProducto: {
                include: {
                    Aroma: true,
                    Producto: {
                        include: {
                            ImagenProducto: { orderBy: { id: 'asc' as const } },
                            Tipo_de_productos: true
                        }
                    }
                }
            }
        }
    }
};

type CompraConItems = NonNullable<Awaited<ReturnType<typeof buscarCompra>>>;

function buscarCompra(compraId: number){
    return prisma.compra.findUnique({
        where: { id: compraId },
        include: includeItems
    });
}

/** Forma que consume el front: cada item trae el producto (con imágenes) y la variante (aroma y precio). */
function mapearCompra(compra: CompraConItems){
    return {
        id: compra.id,
        idUsuario: compra.idUsuario,
        fecha: compra.fecha,
        total: compra.total,
        estado: compra.estado,
        paymentId: compra.paymentId,
        productos: compra.Producto_Compra.map(pc => ({
            id: pc.id,
            cantidad: pc.cantidad,
            idVariante: pc.idVariante,
            producto: pc.VarianteProducto.Producto,
            variante: {
                id: pc.VarianteProducto.id,
                precio: pc.VarianteProducto.precio,
                Aroma: pc.VarianteProducto.Aroma
            }
        }))
    };
}

export class CompraRepository {

    async getCompraById(compraId: number){
        const compra = await buscarCompra(compraId);
        return compra ? mapearCompra(compra) : null;
    }

    async getAllByUser(idUsuario:number){
        const compras = await prisma.compra.findMany({
            where: {idUsuario},
            orderBy: { fecha: 'desc' },
            include: includeItems
        });

        return compras.map(mapearCompra);
    }

    /** Pasa a EXPIRADA las compras sin pagar de más de 24 h (una sola consulta). */
    async expirarComprasViejas(idUsuario?: number){
        const hace24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
        return await prisma.compra.updateMany({
            where: {
                ...(idUsuario ? { idUsuario } : {}),
                estado: { in: ['CREADA', 'PENDIENTE_PAGO'] },
                fecha: { lt: hace24h }
            },
            data: { estado: 'EXPIRADA' }
        });
    }

    async actualizarEstadoCompra(idCompra: number, estado: string){
        return await prisma.compra.update({
            where: {
                id: idCompra
            },
            data: {
                estado
            }
        })
    }

    async getItemsOfCompraByCompraId(compraId: number){
        return await prisma.producto_Compra.findMany({
            where: {
                idCompra: compraId
            },
            include: {
                VarianteProducto: {
                    include: {
                        Producto: true,
                        Aroma: true
                    }
                }
            }
        })
    }
}
