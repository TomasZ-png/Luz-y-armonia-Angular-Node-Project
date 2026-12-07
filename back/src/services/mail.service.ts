import fs from 'fs/promises';
import path from 'path';
import nodemailer, { type Transporter } from 'nodemailer';

/**
 * Envío de correos por SMTP (por defecto Gmail con una "contraseña de aplicación").
 * Sin MAIL_USER / MAIL_PASS no se manda nada: en desarrollo cada correo queda como archivo HTML
 * en back/mail-preview/ para poder ver cómo se ve.
 */

export interface Correo {
    para: string;
    asunto: string;
    html: string;
    texto: string;
}

const CARPETA_VISTA_PREVIA = 'mail-preview';

let transporte: Transporter | null = null;

export function correoConfigurado(): boolean {
    return !!(process.env.MAIL_USER && process.env.MAIL_PASS);
}

function obtenerTransporte(): Transporter {
    if (!transporte) {
        const puerto = Number(process.env.MAIL_PORT) || 465;
        transporte = nodemailer.createTransport({
            host: process.env.MAIL_HOST || 'smtp.gmail.com',
            port: puerto,
            secure: puerto === 465,
            auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
        });
    }
    return transporte;
}

export async function enviarCorreo(correo: Correo): Promise<void> {
    if (!correoConfigurado()) {
        if (process.env.NODE_ENV === 'production') {
            console.warn(`Correo sin enviar (faltan MAIL_USER / MAIL_PASS): "${correo.asunto}"`);
            return;
        }
        await fs.mkdir(CARPETA_VISTA_PREVIA, { recursive: true });
        const archivo = path.join(CARPETA_VISTA_PREVIA, `${Date.now()}-${correo.asunto.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}.html`);
        await fs.writeFile(archivo, `<!-- Para: ${correo.para.replace(/[<>-]/g, ' ')} -->\n${correo.html}`, 'utf8');
        console.log(`[correo de prueba] "${correo.asunto}" guardado en ${archivo}`);
        return;
    }

    const nombre = process.env.MAIL_FROM_NAME || 'Luz y Armonía';
    await obtenerTransporte().sendMail({
        from: { name: nombre, address: process.env.MAIL_USER! },
        to: correo.para,
        subject: correo.asunto,
        html: correo.html,
        text: correo.texto,
    });
}
