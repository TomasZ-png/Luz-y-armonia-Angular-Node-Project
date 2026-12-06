import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';

export const UPLOADS_PRODUCTOS_DIR = 'uploads/productos';
fs.mkdirSync(UPLOADS_PRODUCTOS_DIR, { recursive: true });

// La extensión se decide según el tipo de imagen, nunca según el nombre que manda el cliente
// (antes se podía subir un .html y quedaba servido desde el mismo dominio de la API).
const EXTENSIONES: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
};

const storage = multer.diskStorage({
    destination: UPLOADS_PRODUCTOS_DIR,
    filename: (_req, file, cb) => {
        const ext = EXTENSIONES[file.mimetype] ?? '.jpg';
        cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    }
});

export const upload = multer({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB por imagen
        files: 10,
    },
    fileFilter: (_req, file, cb) => {
        if(EXTENSIONES[file.mimetype]) cb(null, true);
        else cb(new Error('Solo se permiten imágenes JPG, PNG o WEBP'));
    }
});
