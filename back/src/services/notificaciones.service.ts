import { EnvioRepository } from "../repository/envio.repository";
import { enviarCorreo } from "./mail.service";
import { armarCorreo, type Plantilla, urlFront } from "./plantillaCorreo";

/**
 * Único punto por donde se avisa al cliente de lo que pasa con su pedido.
 * Nunca frena ni hace fallar la operación que lo dispara: si el correo falla, se registra y listo
 * (el cliente igual ve el estado en "Mis compras").
 */
export type EventoPedido =
    | 'ENVIO_ELEGIDO' | 'ENVIO_COTIZADO' | 'PAGO_CONFIRMADO'
    | 'PEDIDO_DESPACHADO' | 'LISTO_PARA_RETIRAR' | 'PEDIDO_ENTREGADO';

const repo = new EnvioRepository();

const URL_EMPRESAS: Record<string, string> = {
    'Correo Argentino': 'https://www.correoargentino.com.ar/formularios/e-commerce',
    'Andreani': 'https://www.andreani.com/#!/informacionEnvio',
};

type Pedido = NonNullable<Awaited<ReturnType<EnvioRepository['pedido']>>>;

const moneda = (n: number) => '$' + Math.round(n).toLocaleString('es-AR');

const fechaLarga = (f: Date) =>
    new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(f);

function productos(p: Pedido): string {
    return p.Producto_Compra
        .map(i => `${i.cantidad} × ${i.VarianteProducto.Producto.nombre} (${i.VarianteProducto.Aroma.aroma})`)
        .join(', ');
}

/** Cómo y dónde recibe el pedido (la dirección de retiro solo se incluye si ya está pagado). */
async function datosEntrega(p: Pedido): Promise<[string, string][]> {
    switch (p.tipoEnvio) {
        case 'RETIRO_FERIA':
            return [
                ['Retirás en', p.Feria ? `${p.Feria.nombre} — ${[p.Feria.direccion, p.Feria.localidad].filter(Boolean).join(', ')}` : 'Feria a coordinar'],
                ['Día', p.fechaRetiro ? fechaLarga(p.fechaRetiro) : ''],
                ['Horario', p.Feria?.horario ?? ''],
            ];
        case 'RETIRO_DOMICILIO': {
            if (p.estado !== 'PAGADA') return [['Entrega', 'Pasás a buscarlo']];
            const c = await repo.getConfig();
            return [['Retirás en', c.direccionRetiro ?? ''], ['Horario', c.horarioRetiro ?? ''], ['Indicaciones', c.instruccionesRetiro ?? '']];
        }
        case 'PUNTO_ENCUENTRO':
            return [['Entrega', 'Punto de encuentro: coordinamos por WhatsApp'], ['Zona sugerida', p.direccionEnvio ?? '']];
        case 'ENVIO_DOMICILIO':
            return [['Enviamos a', p.direccionEnvio ?? '']];
        default:
            return [];
    }
}

async function armar(evento: EventoPedido, p: Pedido): Promise<{ asunto: string; plantilla: Plantilla } | null> {
    const saludo = `Hola ${p.Usuario.nombre},`;
    const verPedido = urlFront(`/compra/procesar-comprar/${p.id}`);
    const boton = { texto: 'Ver mi pedido', url: verPedido };
    const subtotal = p.subtotal ?? p.total;
    const n = `#${p.id}`;

    switch (evento) {
        case 'ENVIO_ELEGIDO':
            // Solo hace falta avisar cuando queda algo pendiente de nuestro lado.
            if (p.estado !== 'ESPERANDO_ENVIO') return null;
            return {
                asunto: `Recibimos tu pedido ${n}: estamos cotizando el envío`,
                plantilla: {
                    titulo: '¡Recibimos tu pedido!', saludo,
                    parrafos: ['Ya tomamos tu pedido y estamos calculando cuánto sale el envío a tu dirección.', 'Te vamos a avisar por correo apenas tengamos la cotización, para que puedas pagar todo junto.'],
                    datos: [['Pedido', n], ['Productos', productos(p)], ['Subtotal', moneda(subtotal)], ...(await datosEntrega(p))],
                    boton,
                },
            };
        case 'ENVIO_COTIZADO':
            return {
                asunto: `Tu envío del pedido ${n} ya está cotizado`,
                plantilla: {
                    titulo: 'Ya tenemos el costo de tu envío', saludo,
                    parrafos: ['Podés pagar tu pedido cuando quieras desde el botón de abajo. La cotización se mantiene por 72 horas.'],
                    datos: [['Pedido', n], ['Productos', moneda(subtotal)], ['Envío', p.costoEnvio ? moneda(p.costoEnvio) : 'Gratis'], ['Total', moneda(p.total)], ...(await datosEntrega(p))],
                    boton: { texto: 'Pagar mi pedido', url: verPedido },
                },
            };
        case 'PAGO_CONFIRMADO':
            return {
                asunto: `¡Gracias por tu compra! Pedido ${n} confirmado`,
                plantilla: {
                    titulo: '¡Muchas gracias por confiar en nosotros!', saludo,
                    parrafos: ['Recibimos tu pago y ya empezamos a preparar tu pedido.', 'Podés seguir su estado cuando quieras desde la sección "Mis compras".'],
                    datos: [['Pedido', n], ['Productos', productos(p)], ['Total pagado', moneda(p.total)], ...(await datosEntrega(p))],
                    boton,
                },
            };
        case 'PEDIDO_DESPACHADO': {
            const seguimiento = p.empresaEnvio ? URL_EMPRESAS[p.empresaEnvio] : undefined;
            return {
                asunto: `Tu pedido ${n} ya está en camino`,
                plantilla: {
                    titulo: 'Despachamos tu pedido', saludo,
                    parrafos: ['Tu pedido ya salió. Acá van los datos para seguirlo.'],
                    datos: [['Pedido', n], ['Empresa', p.empresaEnvio ?? ''], ['N.º de seguimiento', p.numeroSeguimiento ?? ''], ['Mensaje', p.notaEnvio ?? ''], ...(await datosEntrega(p))],
                    boton,
                    enlaces: seguimiento ? [{ texto: `Seguir el envío en ${p.empresaEnvio} (pegá ahí tu número de seguimiento)`, url: seguimiento }] : [],
                },
            };
        }
        case 'LISTO_PARA_RETIRAR':
            return {
                asunto: `Tu pedido ${n} está listo`,
                plantilla: {
                    titulo: 'Tu pedido está listo para que lo tengas', saludo,
                    parrafos: [p.tipoEnvio === 'PUNTO_ENCUENTRO'
                        ? 'Ya está preparado. Te escribimos por WhatsApp para coordinar dónde y cuándo encontrarnos.'
                        : 'Ya está preparado para que lo retires.'],
                    datos: [['Pedido', n], ['Productos', productos(p)], ...(await datosEntrega(p))],
                    boton,
                },
            };
        case 'PEDIDO_ENTREGADO': {
            const unicos = new Map(p.Producto_Compra.map(i => [i.VarianteProducto.Producto.id, i.VarianteProducto.Producto.nombre]));
            return {
                asunto: `Pedido ${n} entregado: ¿qué te pareció?`,
                plantilla: {
                    titulo: '¡Que lo disfrutes!', saludo,
                    parrafos: ['Tu pedido figura como entregado.', 'Cuando lo hayas probado, contanos qué te pareció: tu opinión nos ayuda a mejorar.'],
                    boton,
                    enlaces: [...unicos].map(([id, nombre]) => ({ texto: `Calificar ${nombre}`, url: urlFront(`/producto/${id}`) })),
                },
            };
        }
    }
}

async function avisar(evento: EventoPedido, idCompra: number): Promise<void> {
    const pedido = await repo.pedido(idCompra);
    if (!pedido) return;
    const mensaje = await armar(evento, pedido);
    if (!mensaje) return;
    await enviarCorreo({ para: pedido.Usuario.correo, asunto: mensaje.asunto, ...armarCorreo(mensaje.plantilla) });
}

export function avisarPedido(evento: EventoPedido, idCompra: number): void {
    avisar(evento, idCompra).catch(error => console.error(`No se pudo avisar (${evento}, pedido ${idCompra}):`, error?.message ?? error));
}
