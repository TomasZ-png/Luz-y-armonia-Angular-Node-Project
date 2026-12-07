import { prisma } from "../prisma";

const includeItems = {
    Feria: { select: { id: true, nombre: true, direccion: true, localidad: true, horario: true } },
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
        subtotal: compra.subtotal ?? compra.total,
        costoEnvio: compra.costoEnvio,
        tipoEnvio: compra.tipoEnvio,
        estadoEnvio: compra.estadoEnvio,
        direccionEnvio: compra.direccionEnvio,
        telefonoEnvio: compra.telefonoEnvio,
        empresaEnvio: compra.empresaEnvio,
        numeroSeguimiento: compra.numeroSeguimiento,
        notaEnvio: compra.notaEnvio,
        fechaDespacho: compra.fechaDespacho,
        fechaRetiro: compra.fechaRetiro,
        feria: compra.Feria,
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

    /**
     * Pasa a EXPIRADA las compras sin pagar:
     *  - 24 h desde que se crearon, o 72 h desde que se cotizó el envío (si hubo que cotizar);
     *  - 7 días si siguen esperando que se cotice el envío.
     */
    async expirarComprasViejas(idUsuario?: number){
        const hace = (horas: number) => new Date(Date.now() - horas * 60 * 60 * 1000);
        const dueno = idUsuario ? { idUsuario } : {};
        const [normales, cotizadas, sinCotizar] = await Promise.all([
            prisma.compra.updateMany({
                where: { ...dueno, estado: { in: ['CREADA', 'PENDIENTE_PAGO'] }, fechaCotizado: null, fecha: { lt: hace(24) } },
                data: { estado: 'EXPIRADA' }
            }),
            prisma.compra.updateMany({
                where: { ...dueno, estado: { in: ['CREADA', 'PENDIENTE_PAGO'] }, fechaCotizado: { lt: hace(72) } },
                data: { estado: 'EXPIRADA' }
            }),
            prisma.compra.updateMany({
                where: { ...dueno, estado: 'ESPERANDO_ENVIO', fecha: { lt: hace(24 * 7) } },
                data: { estado: 'EXPIRADA' }
            }),
        ]);
        return normales.count + cotizadas.count + sinCotizar.count;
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
