import { type Request, type Response } from "express"
import { ProductoRepository } from "../repository/producto.repository";
import {
    ProductoService, parsearIds, parsearProducto, parsearVariantes, respuestaDeError
} from "../services/producto.service";
import { esAdmin } from "../middlewares/jwt.middleware";
import { promises as fs } from 'fs';
import path from 'path';
import { UPLOADS_PRODUCTOS_DIR } from "../config/multer";

const productoRepository = new ProductoRepository();
const productoService = new ProductoService(productoRepository);

function archivosSubidos(req: Request){
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    return files.map(file => ({ url: `/uploads/productos/${file.filename}` }));
}

/** Borra del disco imágenes de productos (solo dentro de uploads/productos). */
async function borrarArchivos(urls: string[]){
    for(const url of urls){
        const filePath = path.join(process.cwd(), UPLOADS_PRODUCTOS_DIR, path.basename(url));
        await fs.unlink(filePath).catch(() => {});
    }
}

function idDeRuta(req: Request): number | null {
    const id = Number(req.params.id);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function parsearActivo(body: any): boolean | null {
    const activo = body?.activo;
    if (activo === true || activo === 'true') return true;
    if (activo === false || activo === 'false') return false;
    return null;
}

export class ProductoController{

    async createProduct(req: Request, res: Response){
        const imagenes = archivosSubidos(req);
        try {
            const productData = parsearProducto(req.body);
            const variantes = parsearVariantes(req.body.variantes);

            const producto = await productoService.createProduct(productData, variantes, imagenes);
            res.status(201).json({ message: 'Producto creado correctamente', producto });
        } catch (error:any) {
            // Si no se guardó el producto, las imágenes subidas quedan huérfanas: se borran.
            await borrarArchivos(imagenes.map(i => i.url));
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }

    async updateProduct(req:Request, res:Response){
        const imagenes = archivosSubidos(req);
        try {
            const id = idDeRuta(req);

            if(!id){
                await borrarArchivos(imagenes.map(i => i.url));
                return res.status(400).json({message: 'El id debe ser numerico.'});
            }

            const productData = parsearProducto(req.body);
            const variantes = parsearVariantes(req.body.variantes);
            const variantesEliminadas = parsearIds(req.body.variantesEliminadas, 'variantesEliminadas');
            const imagenesEliminadas = parsearIds(
                req.body.imagenesEliminadas ?? req.body['imagenesEliminadas[]'],
                'imagenesEliminadas'
            );

            const { producto, urlsBorradas } = await productoService.updateProduct(
                id, productData, variantes, variantesEliminadas, imagenesEliminadas, imagenes
            );

            // Los archivos se borran recién cuando la base quedó guardada.
            await borrarArchivos(urlsBorradas);

            res.status(200).json(producto);
        } catch (error:any) {
            await borrarArchivos(imagenes.map(i => i.url));
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }

    async cambiarEstadoProducto(req: Request, res: Response){
        try {
            const id = idDeRuta(req);
            const activo = parsearActivo(req.body);

            if(!id || activo === null){
                return res.status(400).json({ message: 'Datos inválidos: se espera { activo: true | false }' });
            }

            const producto = await productoService.cambiarEstadoProducto(id, activo);
            res.status(200).json(producto);
        } catch (error:any) {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }

    async cambiarEstadoVariante(req: Request, res: Response){
        try {
            const id = idDeRuta(req);
            const activo = parsearActivo(req.body);

            if(!id || activo === null){
                return res.status(400).json({ message: 'Datos inválidos: se espera { activo: true | false }' });
            }

            const producto = await productoService.cambiarEstadoVariante(id, activo);
            res.status(200).json(producto);
        } catch (error:any) {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }

    async getAllProducts(req: Request, res:Response){
        try {
            // El admin ve también los productos y aromas desactivados.
            const products = await productoService.getAllProducts(await esAdmin(req));
            res.status(200).json(products);
        } catch (error) {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }

    async getProductByNameOrAromaOrProduct(req:Request, res:Response){
        try {
            const { valor } = req.query;

            if (!valor || typeof valor !== 'string' || valor.trim() === '' || valor.length > 100) {
                return res.status(400).json({ message: "El parámetro valor no puede estar vacio" });
            }

            const products = await productoService.getProductByNameOrAromaOrProduct(valor, await esAdmin(req));
            res.status(200).json(products)
        } catch (error) {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }

    async getProductById(req:Request, res:Response){
        try {
            const id = idDeRuta(req);

            if(!id){
                return res.status(400).json({ message: 'El id del producto debe ser numerico.'});
            }

            const product = await productoService.getProductoById(id, await esAdmin(req));

            if(!product){
                return res.status(404).json({message: `Producto con id ${id} no encontrado`});
            }

            res.status(200).json(product);
        } catch (error:any) {
            const { status, mensaje } = respuestaDeError(error);
            res.status(status).json({ message: mensaje });
        }
    }

}
