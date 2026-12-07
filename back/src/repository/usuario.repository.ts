import { prisma } from '../prisma';

// Lo único que se le devuelve al front de un usuario. Nunca el hash de la contraseña.
export const usuarioPublicoSelect = {
    id: true,
    nombre: true,
    apellido: true,
    correo: true,
    rol: true
} as const;

export class UsuarioRepository {

    // Campos explícitos: el rol y "verificado" no se pueden mandar desde el registro.
    async createUser(data: { nombre: string, apellido: string, correo: string, password: string }){
        return await prisma.usuario.create({
            data: {
                nombre: data.nombre,
                apellido: data.apellido,
                correo: data.correo,
                password: data.password,
                Mi_Carrito: {
                    create: {}
                }
            },
            select: usuarioPublicoSelect
        });
    }

    async getUserById(id: number){
        return await prisma.usuario.findUnique({
            where: { id },
            select: usuarioPublicoSelect
        });
    }

    async guardarTokenVerificacion(id: number, tokenVerificacion: string, tokenVerificacionExpira: Date){
        await prisma.usuario.update({ where: { id }, data: { tokenVerificacion, tokenVerificacionExpira, verificado: false } });
    }

    /** Atómico: el enlace sirve una sola vez y solo si no venció. */
    async marcarVerificado(tokenVerificacion: string){
        const r = await prisma.usuario.updateMany({
            where: { tokenVerificacion, tokenVerificacionExpira: { gt: new Date() } },
            data: { verificado: true, tokenVerificacion: null, tokenVerificacionExpira: null },
        });
        return r.count === 1;
    }

    async getTokenVersion(id: number){
        const u = await prisma.usuario.findUnique({ where: { id }, select: { tokenVersion: true } });
        return u ? u.tokenVersion : null;
    }

    /** Cierra todas las sesiones abiertas de la cuenta. */
    async revocarSesiones(id: number){
        await prisma.usuario.update({ where: { id }, data: { tokenVersion: { increment: 1 } } });
    }

    /** Incluye el hash de la contraseña: usar solo para validar el login. */
    async getUserByEmail(correo: string){
        return await prisma.usuario.findUnique({
            where: { correo }
        });
    }
}
