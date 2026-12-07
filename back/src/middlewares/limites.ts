import rateLimit from 'express-rate-limit';
import type { Request, Response } from 'express';

/** Respuesta común cuando alguien supera el límite. */
function alExcederse(_req: Request, res: Response) {
    res.status(429).json({ error: 'Demasiados intentos. Esperá unos minutos y volvé a probar.', message: 'Demasiados intentos. Esperá unos minutos y volvé a probar.' });
}

function limite(ventanaMin: number, maximo: number, extra: Parameters<typeof rateLimit>[0] = {}) {
    return rateLimit({
        windowMs: ventanaMin * 60 * 1000,
        limit: maximo,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        handler: alExcederse,
        ...extra,
    });
}

/** Tope general por IP. El webhook de Mercado Pago queda afuera para no perder notificaciones de pago. */
export const limiteGeneral = limite(1, 300, { skip: (req) => req.path.startsWith('/webhook') });

/** Contra la fuerza bruta de contraseñas: solo cuentan los intentos fallidos. */
export const limiteLogin = limite(15, 10, { skipSuccessfulRequests: true });

/** Contra la creación de cuentas en masa. */
export const limiteRegistro = limite(60, 5);

/** Confirmar correo y reenviar el enlace. */
export const limiteVerificacion = limite(60, 10);

/** Reseñas: pocas por hora y por IP. */
export const limiteResenias = limite(60, 20);

/** Búsqueda de texto: recorre el catálogo en cada pedido, así que se acota más. */
export const limiteBusqueda = limite(1, 40);
