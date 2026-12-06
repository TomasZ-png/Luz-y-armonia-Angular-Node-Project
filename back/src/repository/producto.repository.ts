import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { ESTADO } from "../services/estados";

/**
 * Lo que se incluye al devolver un producto.
 * Para el público se ocultan las variantes desactivadas; el admin las ve todas.
 */
function includeProducto(incluirInactivos: boolean) {
    return {
        VarianteProducto: {
            where: incluirInactivos ? {} : { estado: { not: ESTADO.INACTIVO } },
            include: { Aroma: true },
            orderBy: { id: 'asc' as const }
        },
        Tipo_de_productos: true,
        ImagenProducto: { orderBy: { id: 'asc' as const } }
    } satisfies Prisma.ProductoInclude;
}

function filtroVisibles(incluirInactivos: boolean): Prisma.ProductoWhereInput {
    return incluirInactivos ? {} : { estadoProducto: { not: ESTADO.INACTIVO } };
}

export class ProductoRepository{

    async getProductById(id:number, incluirInactivos = true){
        return await prisma.producto.findUnique({
            where: {id},
            include: includeProducto(incluirInactivos)
        })
    }

    async buscarProductosConPalabras(palabras: string[], incluirInactivos = false){
        return await prisma.producto.findMany({
            where: {
                ...filtroVisibles(incluirInactivos),
                AND: palabras.map(palabra => ({
                    OR: [
                        {
                            nombre: {
                                contains: palabra,
                                mode: 'insensitive'
                            }
                        },
                        {
                            VarianteProducto: {
                                some: {
                                    ...(incluirInactivos ? {} : { estado: { not: ESTADO.INACTIVO } }),
                                    Aroma: {
                                        aroma: {
                                            contains: palabra,
                                            mode: 'insensitive'
                                        }
                                    }
                                }
                            }
                        },
                        {
                            Tipo_de_productos: {
                                tipo: {
                                    contains: palabra,
                                    mode: 'insensitive'
                                }
                            }
                        }
                    ]
                }))
            },
            include: includeProducto(incluirInactivos),
            orderBy: { fechaCreacion: 'desc' }
        })
    }

    async getAll(incluirInactivos = false){
        return await prisma.producto.findMany({
            where: filtroVisibles(incluirInactivos),
            include: includeProducto(incluirInactivos),
            orderBy: { fechaCreacion: 'desc' }
        });
    }
}
