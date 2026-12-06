import { prisma } from "../prisma";
import { ESTADO } from "../services/estados";

export class FavoritoRepository {

    async misFavoritos(idUsuario: number){
        const favoritos = await prisma.favorito.findMany({
            where: {
                idUsuario,
                // Los productos desactivados no se muestran.
                Producto: { estadoProducto: { not: ESTADO.INACTIVO } }
            },
            include: {
                Producto: {
                    include: {
                        ImagenProducto: { orderBy: { id: 'asc' } },
                        VarianteProducto: {
                            where: { estado: { not: ESTADO.INACTIVO } },
                            include: { Aroma: true }
                        },
                        Tipo_de_productos: true
                    }
                }
            }
        });

        // Retornar solo los productos, no los objetos de favorito
        return favoritos.map(favorito => favorito.Producto);
    }

    async agregarAFavoritos(data: {idUsuario: number, idProducto: number}){
        return await prisma.favorito.create({
            data
        });
    }

    async eliminarDeFavoritos(idUsuario: number, idProducto: number){
        return await prisma.favorito.deleteMany({
            where: { idUsuario, idProducto }
        })
    }

    async buscarProducto(idUsuario: number, idProducto: number){
        return await prisma.favorito.findUnique({
            where: {
                idUsuario_idProducto: {
                    idUsuario,
                    idProducto
                }
            }
        })
    }

}
