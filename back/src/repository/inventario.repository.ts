import { prisma } from "../prisma";
import { estadoProducto, estadoVariante } from "../services/estados";

export interface CambioVariante {
    id: number;
    precio?: number;
    stock?: number;
}

export class InventarioRepository {

    /** Todas las variantes (producto + aroma) con lo necesario para editar precio y stock. */
    async variantes() {
        return await prisma.varianteProducto.findMany({
            include: {
                Aroma: true,
                Producto: { include: { Tipo_de_productos: true, ImagenProducto: { take: 1, orderBy: { id: 'asc' } } } },
            },
            orderBy: [{ idProducto: 'asc' }, { id: 'asc' }],
        });
    }

    /**
     * Aplica todos los cambios juntos: o se guardan todos o ninguno.
     * Después recalcula el estado (disponible/agotado) de cada variante y producto tocados.
     */
    async aplicar(cambios: CambioVariante[]) {
        return await prisma.$transaction(async tx => {
            const productosTocados = new Set<number>();

            for (const cambio of cambios) {
                const actual = await tx.varianteProducto.findUnique({ where: { id: cambio.id } });
                if (!actual) continue;

                const stock = cambio.stock ?? actual.stock;
                await tx.varianteProducto.update({
                    where: { id: cambio.id },
                    data: {
                        ...(cambio.precio !== undefined ? { precio: cambio.precio } : {}),
                        ...(cambio.stock !== undefined ? { stock } : {}),
                        estado: estadoVariante(stock, actual.estado),
                    },
                });
                productosTocados.add(actual.idProducto);
            }

            for (const idProducto of productosTocados) {
                const producto = await tx.producto.findUnique({ where: { id: idProducto }, include: { VarianteProducto: true } });
                if (!producto) continue;
                await tx.producto.update({
                    where: { id: idProducto },
                    data: { estadoProducto: estadoProducto(producto.VarianteProducto, producto.estadoProducto) },
                });
            }

            return cambios.length;
        });
    }
}
