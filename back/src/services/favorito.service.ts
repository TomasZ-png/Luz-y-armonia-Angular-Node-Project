import { FavoritoRepository } from "../repository/favorito.repository";
import { prisma } from "../prisma";
import { ESTADO } from "./estados";

export class FavoritoService {

    constructor(private favoritoRepository: FavoritoRepository){}

    async misFavoritos(idUsuario: number){
        return await this.favoritoRepository.misFavoritos(idUsuario);
    }

    /** Alterna: si ya estaba en favoritos lo quita, si no lo agrega. */
    async agregarAFavoritos(data:{idUsuario:number, idProducto: number}){
        const existe = await this.favoritoRepository.buscarProducto(data.idUsuario, data.idProducto);

        if(existe){
            return await this.favoritoRepository.eliminarDeFavoritos(data.idUsuario, data.idProducto);
        }

        const producto = await prisma.producto.findUnique({ where: { id: data.idProducto }, select: { estadoProducto: true } });

        if(!producto || producto.estadoProducto === ESTADO.INACTIVO){
            throw new Error('El producto no existe');
        }

        return await this.favoritoRepository.agregarAFavoritos(data);
    }

    async eliminarDeFavoritos(data:{idUsuario:number, idProducto: number}){
        return await this.favoritoRepository.eliminarDeFavoritos(
            data.idUsuario,
            data.idProducto
        );
    }

    async productoEnFav(idUsuario:number, idProducto:number){
        const productoEnFav = await this.favoritoRepository.buscarProducto(idUsuario, idProducto);

        return productoEnFav !== null;
    }
}
