import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { AppRoutes } from './routes/routes';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { jwtMiddleware } from './middlewares/jwt.middleware';
import { limiteGeneral } from './middlewares/limites';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:4200';

app.disable('x-powered-by');

// Detrás de un proxy (Nginx, Render, etc.) hay que indicar cuántos saltos hay; si no, el límite
// de intentos vería a todos los usuarios como la misma IP. Ej: TRUST_PROXY=1
if (process.env.TRUST_PROXY) {
  app.set('trust proxy', Number(process.env.TRUST_PROXY));
}

// Cabeceras de seguridad. Las imágenes se piden desde otro origen (el front), por eso "cross-origin".
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

app.use(cors({
  origin: FRONTEND_URL.split(',').map(o => o.trim()),
  credentials: true
}));

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser());

// Las imágenes se sirven tal cual, sin que el navegador "adivine" otro tipo de archivo.
app.use('/uploads', express.static('uploads', {
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
  }
}));

// La sesión (con su consulta a la base) solo se resuelve para la API, no para cada imagen.
app.use('/api', limiteGeneral, jwtMiddleware, AppRoutes.routes);

// Errores no capturados (por ejemplo, una imagen demasiado grande en multer).
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    const mensaje = err.code === 'LIMIT_FILE_SIZE' ? 'Cada imagen puede pesar como máximo 5 MB' : err.message;
    return res.status(400).json({ error: mensaje });
  }
  // Un JSON mal formado o demasiado grande es culpa del cliente; el resto no se detalla.
  if (err?.type === 'entity.parse.failed' || err?.type === 'entity.too.large') {
    return res.status(400).json({ error: 'La solicitud no es válida.' });
  }
  if (err?.message === 'Solo se permiten imágenes JPG, PNG o WEBP') {
    return res.status(400).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: 'Error interno' });
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
