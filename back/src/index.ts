import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { AppRoutes } from './routes/routes';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { jwtMiddleware } from './middlewares/jwt.middleware';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:4200';

app.disable('x-powered-by');

app.use(cors({
  origin: FRONTEND_URL.split(',').map(o => o.trim()),
  credentials: true
}));

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser());

app.use(jwtMiddleware);

// Las imágenes se sirven tal cual, sin que el navegador "adivine" otro tipo de archivo.
app.use('/uploads', express.static('uploads', {
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
  }
}));
app.use('/api', AppRoutes.routes);

// Errores no capturados (por ejemplo, una imagen demasiado grande en multer).
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    const mensaje = err.code === 'LIMIT_FILE_SIZE' ? 'Cada imagen puede pesar como máximo 5 MB' : err.message;
    return res.status(400).json({ error: mensaje });
  }
  if (err?.message) {
    return res.status(400).json({ error: err.message });
  }
  res.status(500).json({ error: 'Error interno' });
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
