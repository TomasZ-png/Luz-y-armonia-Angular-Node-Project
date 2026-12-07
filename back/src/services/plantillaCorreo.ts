/** Diseño común de los correos. Todo lo que viene de usuarios o de la base se escapa antes de ir al HTML. */

export function escapar(valor: unknown): string {
    return String(valor ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function urlFront(ruta: string): string {
    const base = (process.env.FRONTEND_URL || 'http://localhost:4200').split(',')[0].trim().replace(/\/$/, '');
    return `${base}${ruta}`;
}

export interface Plantilla {
    titulo: string;
    saludo: string;
    parrafos: string[];
    /** Pares etiqueta / valor (empresa, número de seguimiento, dirección...). */
    datos?: [string, string][];
    boton?: { texto: string; url: string };
    /** Enlaces extra debajo del botón (por ejemplo, calificar cada producto). */
    enlaces?: { texto: string; url: string }[];
}

export function armarCorreo(p: Plantilla): { html: string; texto: string } {
    const datos = (p.datos ?? []).filter(([, v]) => v);

    const html = `<!doctype html>
<html lang="es"><body style="margin:0;background:#fcf8f4;font-family:Arial,Helvetica,sans-serif;color:#3d2b24">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #eaded3;border-radius:16px">
<tr><td style="padding:28px 28px 8px;font-family:Georgia,serif;font-size:14px;letter-spacing:2px;color:#a8556f">LUZ Y ARMONÍA</td></tr>
<tr><td style="padding:0 28px 28px">
<h1 style="font-family:Georgia,serif;font-size:22px;margin:8px 0 16px">${escapar(p.titulo)}</h1>
<p style="margin:0 0 12px;font-size:15px;line-height:1.5">${escapar(p.saludo)}</p>
${p.parrafos.map(t => `<p style="margin:0 0 12px;font-size:15px;line-height:1.5">${escapar(t)}</p>`).join('\n')}
${datos.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 16px;background:#fcf8f4;border-radius:10px">
${datos.map(([k, v]) => `<tr><td style="padding:10px 14px;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#8a776d;vertical-align:top;width:40%">${escapar(k)}</td><td style="padding:10px 14px;font-size:14px;font-weight:bold">${escapar(v)}</td></tr>`).join('\n')}
</table>` : ''}
${p.boton ? `<p style="margin:20px 0"><a href="${escapar(p.boton.url)}" style="display:inline-block;background:#a8556f;color:#ffffff;text-decoration:none;padding:12px 26px;border-radius:999px;font-weight:bold">${escapar(p.boton.texto)}</a></p>` : ''}
${(p.enlaces ?? []).map(e => `<p style="margin:0 0 8px;font-size:14px"><a href="${escapar(e.url)}" style="color:#a8556f">${escapar(e.texto)}</a></p>`).join('\n')}
<p style="margin:24px 0 0;font-size:12px;color:#8a776d">Si no reconocés este correo, podés ignorarlo.</p>
</td></tr></table></td></tr></table></body></html>`;

    const texto = [
        p.titulo, '', p.saludo, ...p.parrafos,
        ...(datos.length ? ['', ...datos.map(([k, v]) => `${k}: ${v}`)] : []),
        ...(p.boton ? ['', `${p.boton.texto}: ${p.boton.url}`] : []),
        ...(p.enlaces ?? []).map(e => `${e.texto}: ${e.url}`),
    ].join('\n');

    return { html, texto };
}
