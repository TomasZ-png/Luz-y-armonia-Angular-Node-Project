import fs from 'fs';
import type { NextFunction, Request, Response } from 'express';

/** ¿Los primeros bytes son de una imagen JPG, PNG o WEBP de verdad? (el tipo que declara el cliente no alcanza). */
function esImagenReal(ruta: string): boolean {
    const fd = fs.openSync(ruta, 'r');
    try {
        const b = Buffer.alloc(12);
        fs.readSync(fd, b, 0, 12, 0);
        const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
        const png = b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
        const webp = b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP';
        return jpg || png || webp;
    } finally {
        fs.closeSync(fd);
    }
}

/** Va después de multer: si algún archivo no es una imagen real, borra todo lo subido y corta con 400. */
export function verificarImagenes(req: Request, res: Response, next: NextFunction) {
    const archivos: Express.Multer.File[] = [];
    if (req.file) archivos.push(req.file);
    if (Array.isArray(req.files)) archivos.push(...req.files);

    if (archivos.every(a => esImagenReal(a.path))) return next();

    archivos.forEach(a => fs.promises.unlink(a.path).catch(() => {}));
    res.status(400).json({ error: 'Alguno de los archivos no es una imagen válida (JPG, PNG o WEBP).', message: 'Alguno de los archivos no es una imagen válida (JPG, PNG o WEBP).' });
}
