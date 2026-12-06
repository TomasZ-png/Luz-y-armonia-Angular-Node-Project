import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';

export const UPLOADS_PRODUCTOS_DIR = 'uploads/productos';
export const UPLOADS_BANNERS_DIR = 'uploads/banners';
fs.mkdirSync(UPLOADS_PRODUCTOS_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_BANNERS_DIR, { recursive: true });

// La extensión se decide según el tipo de imagen, nunca según el nombre que manda el cliente
// (antes se podía subir un .html y quedaba servido desde el mismo dominio de la API).
const EXTENSIONES: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
};

function crearUpload(carpeta: string, maxArchivos: number, maxMB: number) {
    return multer({
        storage: multer.diskStorage({
            destination: carpeta,
            filename: (_req, file, cb) => {
                const ext = EXTENSIONES[file.mimetype] ?? '.jpg';
                cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
            }
        }),
        limits: {
            fileSize: maxMB * 1024 * 1024,
            files: maxArchivos,
        },
        fileFilter: (_req, file, cb) => {
            if(EXTENSIONES[file.mimetype]) cb(null, true);
            else cb(new Error('Solo se permiten imágenes JPG, PNG o WEBP'));
        }
    });
}

/** Fotos de productos: hasta 10 por request, 5 MB cada una. */
export const upload = crearUpload(UPLOADS_PRODUCTOS_DIR, 10, 5);

/** Imagen de un banner promocional: una sola, hasta 8 MB (suelen ser anchas). */
export const uploadBanner = crearUpload(UPLOADS_BANNERS_DIR, 1, 8);
