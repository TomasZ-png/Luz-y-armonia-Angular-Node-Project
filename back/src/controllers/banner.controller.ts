import { type Request, type Response } from "express";
import fs from "fs/promises";
import path from "path";
import { BannerRepository } from "../repository/banner.repository";
import { BannerService, parsearTextosBanner } from "../services/banner.service";
import { respuestaDeError, ValidacionError } from "../services/producto.service";
import { UPLOADS_BANNERS_DIR } from "../config/multer";

const bannerService = new BannerService(new BannerRepository());

const urlDeArchivo = (archivo: Express.Multer.File) => `/uploads/banners/${archivo.filename}`;

async function borrarImagen(url: string | null | undefined) {
    if (!url) return;
    try {
        await fs.unlink(path.join(process.cwd(), UPLOADS_BANNERS_DIR, path.basename(url)));
    } catch {
        // Si el archivo ya no estaba, no importa.
    }
}

function parsearId(req: Request): number {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new ValidacionError('El id no es válido.');
    return id;
}

function responderError(res: Response, error: any) {
    const { status, mensaje } = respuestaDeError(error);
    res.status(status).json({ message: mensaje });
}

export class BannerController {

    async getActivos(_req: Request, res: Response) {
        try {
            res.json(await bannerService.getActivos());
        } catch (error) {
            responderError(res, error);
        }
    }

    async getTodos(_req: Request, res: Response) {
        try {
            res.json(await bannerService.getTodos());
        } catch (error) {
            responderError(res, error);
        }
    }

    async crear(req: Request, res: Response) {
        const archivo = req.file;
        try {
            if (!archivo) throw new ValidacionError('Subí una imagen para el banner.');
            const banner = await bannerService.crear(urlDeArchivo(archivo), parsearTextosBanner(req.body));
            res.status(201).json(banner);
        } catch (error) {
            await borrarImagen(archivo && urlDeArchivo(archivo));
            responderError(res, error);
        }
    }

    async modificar(req: Request, res: Response) {
        const archivo = req.file;
        try {
            const id = parsearId(req);
            const { banner, imagenVieja } = await bannerService.modificar(
                id, parsearTextosBanner(req.body), archivo && urlDeArchivo(archivo)
            );
            await borrarImagen(imagenVieja);
            res.json(banner);
        } catch (error) {
            await borrarImagen(archivo && urlDeArchivo(archivo));
            responderError(res, error);
        }
    }

    async cambiarEstado(req: Request, res: Response) {
        try {
            if (typeof req.body?.activo !== 'boolean') throw new ValidacionError('Falta indicar si el banner queda activo.');
            res.json(await bannerService.cambiarEstado(parsearId(req), req.body.activo));
        } catch (error) {
            responderError(res, error);
        }
    }

    async reordenar(req: Request, res: Response) {
        try {
            res.json(await bannerService.reordenar(req.body?.ids));
        } catch (error) {
            responderError(res, error);
        }
    }

    async eliminar(req: Request, res: Response) {
        try {
            const imagen = await bannerService.eliminar(parsearId(req));
            await borrarImagen(imagen);
            res.json({ message: 'Banner eliminado.' });
        } catch (error) {
            responderError(res, error);
        }
    }
}
