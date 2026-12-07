import { ProductoRepository } from "../repository/producto.repository";
import { ReseniaRepository } from "../repository/resenia.repository";

export class ReseniaService{

    constructor(private reseniaRepository: ReseniaRepository, private productoRepository: ProductoRepository){}

    async createResenia(data: { idUsuario: number, idProducto: number, calificacion: any, comentario: any }){
        const calificacion = Number(data.calificacion);
        const comentario = typeof data.comentario === 'string' ? data.comentario.trim().slice(0, 1000) : null;

        if(!Number.isInteger(calificacion) || calificacion < 1 || calificacion > 5){
            throw new Error('La calificación debe ser un número entero entre 1 y 5');
        }

        const producto = await this.productoRepository.getProductById(data.idProducto);

        if(!producto || producto.estadoProducto === 'INACTIVO'){
            throw new Error('El producto no existe');
        }

        if(!(await this.reseniaRepository.haComprado(data.idUsuario, data.idProducto))){
            throw new Error('Solo podés calificar los productos que compraste.');
        }

        const yaReseniado = await this.reseniaRepository.getReseniaDeUsuario(data.idUsuario, data.idProducto);

        if(yaReseniado){
            throw new Error('Ya calificaste este producto');
        }

        try {
            return await this.reseniaRepository.crearYRecalcular({
                idUsuario: data.idUsuario,
                idProducto: data.idProducto,
                calificacion,
                comentario: comentario || null
            });
        } catch (error: any) {
            // Dos pedidos a la vez: la base garantiza una sola reseña por persona y producto.
            if(error?.code === 'P2002') throw new Error('Ya calificaste este producto');
            throw error;
        }
    }

    async getReseniaByProduct(idProducto: number){
        return await this.reseniaRepository.getReseniaByProduct(idProducto);
    }
}
