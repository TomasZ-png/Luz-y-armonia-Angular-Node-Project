import { prisma } from "../prisma";

export class MetricasRepository {

    /** Compras pagadas en un rango, con lo necesario para calcular ventas por producto, aroma y categoría. */
    comprasPagadas(desde: Date, hasta: Date) {
        return prisma.compra.findMany({
            where: { estado: 'PAGADA', fecha: { gte: desde, lt: hasta } },
            select: {
                id: true,
                fecha: true,
                total: true,
                subtotal: true,
                Producto_Compra: {
                    select: {
                        cantidad: true,
                        VarianteProducto: {
                            select: {
                                precio: true,
                                Aroma: { select: { aroma: true } },
                                Producto: {
                                    select: {
                                        id: true,
                                        nombre: true,
                                        Tipo_de_productos: { select: { tipo: true } },
                                        ImagenProducto: { take: 1, select: { url: true } },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });
    }

    /** Cantidad de compras por estado desde una fecha. */
    comprasPorEstado(desde: Date) {
        return prisma.compra.groupBy({ by: ['estado'], where: { fecha: { gte: desde } }, _count: { _all: true } });
    }

    /** Compras que necesitan atención de la admin (sin importar cuándo se hicieron). */
    comprasPorRevisar() {
        return prisma.compra.count({ where: { estado: { in: ['PAGADA_SIN_STOCK', 'REVISAR_PAGO'] } } });
    }

    /** Productos visibles (no desactivados) con su stock, calificación y favoritos. */
    productosActivos() {
        return prisma.producto.findMany({
            where: { estadoProducto: { not: 'INACTIVO' } },
            select: {
                id: true,
                nombre: true,
                estadoProducto: true,
                fechaCreacion: true,
                puntuacionTotal: true,
                cantidadResenias: true,
                Tipo_de_productos: { select: { tipo: true } },
                ImagenProducto: { take: 1, select: { url: true } },
                VarianteProducto: {
                    where: { estado: { not: 'INACTIVO' } },
                    select: { stock: true, precio: true, Aroma: { select: { aroma: true } } },
                },
                _count: { select: { favorito: true } },
            },
        });
    }

    /** Unidades de cada producto que están hoy dentro de algún carrito. */
    itemsEnCarritos() {
        return prisma.mi_Carrito_Producto.findMany({
            select: { cantidad: true, idCarrito: true, VarianteProducto: { select: { idProducto: true } } },
        });
    }

    async totales() {
        const [clientes, resenias] = await Promise.all([
            prisma.usuario.count({ where: { rol: 'USER' } }),
            prisma.resenia.count(),
        ]);
        return { clientes, resenias };
    }
}
