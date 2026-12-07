import { prisma } from "../prisma";

export class ReseniaRepository{

    async getReseniaByProduct(idProducto: number){
        return await prisma.resenia.findMany({
            where: {idProducto},
            orderBy: { fecha: 'desc' },
            include: {
                // Solo datos públicos: antes se devolvía el usuario completo (correo y hash).
                Usuario: {
                    select: { id: true, nombre: true, apellido: true }
                },
            }
        })
    }

    async getReseniaDeUsuario(idUsuario: number, idProducto: number){
        return await prisma.resenia.findFirst({
            where: { idUsuario, idProducto }
        });
    }

    /** Solo puede calificar quien compró (y pagó) el producto. */
    async haComprado(idUsuario: number, idProducto: number){
        const compra = await prisma.compra.findFirst({
            where: {
                idUsuario,
                estado: { in: ['PAGADA', 'PAGADA_SIN_STOCK'] },
                Producto_Compra: { some: { VarianteProducto: { idProducto } } },
            },
            select: { id: true },
        });
        return !!compra;
    }

    /** Crea la reseña y recalcula promedio y cantidad desde la base, en una transacción. */
    async crearYRecalcular(data: { idUsuario: number, idProducto: number, calificacion: number, comentario: string | null }){
        return await prisma.$transaction(async (tx) => {
            const resenia = await tx.resenia.create({ data });

            const stats = await tx.resenia.aggregate({
                where: { idProducto: data.idProducto },
                _avg: { calificacion: true },
                _count: { _all: true }
            });

            await tx.producto.update({
                where: { id: data.idProducto },
                data: {
                    puntuacionTotal: stats._avg.calificacion ?? 0,
                    cantidadResenias: stats._count._all
                }
            });

            return resenia;
        });
    }

}
