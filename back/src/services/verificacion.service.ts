import crypto from 'crypto';
import { UsuarioRepository } from "../repository/usuario.repository";
import { correoConfigurado, enviarCorreo } from "./mail.service";
import { armarCorreo, urlFront } from "./plantillaCorreo";

const VALIDEZ_MS = 24 * 60 * 60 * 1000;
/** No se reenvía más de un correo por minuto a la misma cuenta. */
const ESPERA_REENVIO_MS = 60 * 1000;

/**
 * Se exige confirmar el correo salvo en un servidor de producción sin correo configurado
 * (ahí nadie podría recibir el enlace y no se podría registrar nadie).
 */
export function verificacionActiva(): boolean {
    return correoConfigurado() || process.env.NODE_ENV !== 'production';
}

/** En la base solo se guarda el hash del enlace: quien lea la base no puede activar cuentas. */
function hash(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
}

export class VerificacionService {

    constructor(private repo: UsuarioRepository) {}

    async enviarEnlace(idUsuario: number, correo: string) {
        const token = crypto.randomBytes(32).toString('hex');
        await this.repo.guardarTokenVerificacion(idUsuario, hash(token), new Date(Date.now() + VALIDEZ_MS));

        // Sin el nombre a propósito: lo escribe quien se registra y no debe viajar a un correo ajeno.
        const { html, texto } = armarCorreo({
            titulo: 'Confirmá tu correo',
            saludo: '¡Hola!',
            parrafos: ['Para activar tu cuenta en Luz y Armonía, confirmá que este correo es tuyo. El enlace vence en 24 horas.', 'Si no creaste ninguna cuenta, ignorá este mensaje y no toques el botón.'],
            boton: { texto: 'Confirmar mi correo', url: urlFront(`/login/verificar?token=${token}`) },
        });
        // Sin await: la respuesta no depende de cuánto tarde el servidor de correo.
        enviarCorreo({ para: correo, asunto: 'Confirmá tu correo en Luz y Armonía', html, texto })
            .catch(error => console.error('No se pudo enviar la verificación:', error?.message ?? error));
    }

    async verificar(token: unknown) {
        const valido = typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)
            && await this.repo.marcarVerificado(hash(token));
        if (!valido) throw new Error('El enlace no es válido o ya venció. Si ya confirmaste tu correo, iniciá sesión.');
    }

    /** No dice si la cuenta existe: siempre responde lo mismo. */
    async reenviar(correoCrudo: unknown) {
        const correo = typeof correoCrudo === 'string' ? correoCrudo.trim().toLowerCase() : '';
        if (!correo) return;
        const usuario = await this.repo.getUserByEmail(correo);
        if (!usuario || usuario.verificado || !usuario.tokenVerificacion) return;

        const enviadoHace = usuario.tokenVerificacionExpira ? Date.now() - (usuario.tokenVerificacionExpira.getTime() - VALIDEZ_MS) : Infinity;
        if (enviadoHace < ESPERA_REENVIO_MS) return;
        await this.enviarEnlace(usuario.id, usuario.correo);
    }
}
