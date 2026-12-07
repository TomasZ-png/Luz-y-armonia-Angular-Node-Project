import 'dotenv/config';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma';

declare global {
  namespace Express {
    interface Request {
      user?: { id: number };
    }
  }
}

// Sin un secreto propio cualquiera podría fabricar un token válido: el server no arranca.
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) {
  throw new Error('Falta JWT_SECRET en back/.env (mínimo 32 caracteres aleatorios).');
}
export const JWT_SECRET: string = secret;

export const jwtMiddleware = async (req: Request, _res: Response, next: NextFunction) => {
  const token = req.cookies?.token;

  if (!token) {
    // Si no hay token, continuar (las rutas protegidas verificarán)
    return next();
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as { sub: string | number; v?: number };
    const id = Number(decoded.sub);
    // La sesión vale solo si la cuenta existe y no se cerró sesión después de emitir el token.
    const usuario = await prisma.usuario.findUnique({ where: { id }, select: { tokenVersion: true } });
    if (usuario && usuario.tokenVersion === (decoded.v ?? 0)) {
      req.user = { id };
    }
  } catch {
    // Token inválido o expirado: se sigue sin usuario
  }
  next();
};

export const isAuthenticated = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user?.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }
  next();
};

/** true si el usuario logueado es ADMIN según la base de datos (no según el front). */
export const esAdmin = async (req: Request): Promise<boolean> => {
  if (!req.user?.id) return false;
  const usuario = await prisma.usuario.findUnique({
    where: { id: req.user.id },
    select: { rol: true }
  });
  return usuario?.rol === 'ADMIN';
};

/** Protege rutas de administración. Editar el localStorage no alcanza para pasar. */
export const isAdmin = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ error: 'No autenticado' });
    }
    if (!(await esAdmin(req))) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }
    next();
  } catch {
    res.status(500).json({ error: 'No se pudo verificar el usuario' });
  }
};
