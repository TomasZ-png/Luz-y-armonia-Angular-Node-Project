import { EnvioRepository } from "../repository/envio.repository";
import { FeriaRepository } from "../repository/feria.repository";
import { ValidacionError } from "./producto.service";
import { hoyEnArgentina } from "./feria.service";
import { avisarPedido } from "./notificaciones.service";
import { Prisma } from "@prisma/client";

export const TIPOS_ENVIO = ['RETIRO_FERIA', 'RETIRO_DOMICILIO', 'PUNTO_ENCUENTRO', 'ENVIO_DOMICILIO'] as const;
export type TipoEnvio = typeof TIPOS_ENVIO[number];

/** Estados de la compra en los que todavía se puede cambiar la forma de entrega. */
const ESTADOS_EDITABLES = ['CREADA', 'PENDIENTE_PAGO', 'ESPERANDO_ENVIO'];
const ESTADOS_ENVIO_MANUALES = ['PREPARANDO', 'LISTO_PARA_RETIRAR', 'ENTREGADO'];

export const PROVINCIAS = ['CABA', 'Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa',
    'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero',
    'Tierra del Fuego', 'Tucumán'];

function texto(valor: any, campo: string, max: number, obligatorio = false): string | null {
    const t = typeof valor === 'string' ? valor.trim() : '';
    if (!t) {
        if (obligatorio) throw new ValidacionError(`Completá el campo ${campo}.`);
        return null;
    }
    if (t.length > max) throw new ValidacionError(`El campo ${campo} admite como máximo ${max} caracteres.`);
    return t;
}

export interface DireccionDatos {
    telefono: string;
    calle: string;
    numero: string;
    pisoDepto: string | null;
    localidad: string;
    provincia: string;
    codigoPostal: string;
    indicaciones: string | null;
}

export function parsearDireccion(body: any): DireccionDatos {
    const telefono = texto(body?.telefono, 'teléfono', 30, true)!;
    if (!/^[0-9+()\-\s]{6,30}$/.test(telefono)) throw new ValidacionError('El teléfono no es válido.');
    const provincia = texto(body?.provincia, 'provincia', 100, true)!;
    if (!PROVINCIAS.includes(provincia)) throw new ValidacionError('Elegí una provincia de la lista.');
    return {
        telefono,
        calle: texto(body?.calle, 'calle', 120, true)!,
        numero: texto(body?.numero, 'número', 20, true)!,
        pisoDepto: texto(body?.pisoDepto, 'piso / depto', 40),
        localidad: texto(body?.localidad, 'localidad', 100, true)!,
        provincia,
        codigoPostal: texto(body?.codigoPostal, 'código postal', 12, true)!,
        indicaciones: texto(body?.indicaciones, 'indicaciones', 200),
    };
}

/** Texto de la dirección tal como se guarda en el pedido. */
function direccionEnTexto(d: DireccionDatos): string {
    const partes = [`${d.calle} ${d.numero}`, d.pisoDepto, d.localidad, d.provincia].filter(Boolean).join(', ');
    return `${partes} (CP ${d.codigoPostal})${d.indicaciones ? ` · ${d.indicaciones}` : ''}`.slice(0, 300);
}

export function parsearConfig(body: any) {
    const monto = Number(body?.montoEnvioGratis);
    if (!Number.isFinite(monto) || monto < 0 || monto > 100_000_000) throw new ValidacionError('El monto de envío gratis no es válido.');
    return {
        montoEnvioGratis: Math.round(monto),
        direccionRetiro: texto(body?.direccionRetiro, 'dirección de retiro', 200),
        horarioRetiro: texto(body?.horarioRetiro, 'horario de retiro', 120),
        instruccionesRetiro: texto(body?.instruccionesRetiro, 'instrucciones de retiro', 300),
    };
}

export class EnvioService {

    constructor(private repo: EnvioRepository, private feriaRepo: FeriaRepository) {}

    // ---------- Configuración y datos para el checkout ----------

    /** Público: lo necesario para mostrar los textos de envío y elegir el tipo de entrega. */
    async getConfigPublica() {
        const [config, ferias] = await Promise.all([this.repo.getConfig(), this.feriaRepo.getActivas(hoyEnArgentina())]);
        return {
            montoEnvioGratis: config.montoEnvioGratis,
            // La dirección y el horario de retiro son privados: se muestran recién cuando el pedido está pagado.
            hayRetiroDomicilio: !!config.direccionRetiro,
            ferias: ferias
                .sort((a, b) => (a.fechas[0]?.fecha.getTime() ?? Infinity) - (b.fechas[0]?.fecha.getTime() ?? Infinity))
                .map(f => ({
                    id: f.id,
                    nombre: f.nombre,
                    direccion: f.direccion,
                    localidad: f.localidad,
                    horario: f.horario,
                    diasHabituales: f.diasHabituales,
                    proximaFecha: f.fechas[0]?.fecha ?? null,
                    fechas: f.fechas.slice(0, 6).map(x => ({ fecha: x.fecha, horario: x.horario ?? null })),
                })),
        };
    }

    /** Configuración completa, solo para la administración. */
    async getConfigAdmin() {
        return this.repo.getConfig();
    }

    async guardarConfig(body: any) {
        return this.repo.guardarConfig(parsearConfig(body));
    }

    // ---------- Dirección del usuario ----------

    async getDireccion(idUsuario: number) {
        return this.repo.getDireccion(idUsuario);
    }

    async guardarDireccion(idUsuario: number, body: any) {
        return this.repo.guardarDireccion(idUsuario, parsearDireccion(body));
    }

    // ---------- El cliente elige cómo recibir su pedido ----------

    /**
     * Fija el tipo de envío de una compra sin pagar. El costo se calcula acá, nunca lo manda el cliente:
     *  - retiros: gratis;
     *  - domicilio con subtotal >= monto gratis: gratis;
     *  - domicilio por debajo: la compra queda "esperando envío" hasta que la administradora lo cotice.
     */
    async elegirEnvio(idUsuario: number, idCompra: number, body: any) {
        const compra = await this.repo.getCompra(idCompra);
        if (!compra || compra.idUsuario !== idUsuario) throw new ValidacionError('La compra no existe.');
        if (compra.paymentId || !ESTADOS_EDITABLES.includes(compra.estado)) {
            throw new ValidacionError('Este pedido ya no se puede modificar.');
        }

        const tipo = body?.tipo as TipoEnvio;
        if (!TIPOS_ENVIO.includes(tipo)) throw new ValidacionError('Elegí cómo querés recibir tu pedido.');

        const config = await this.repo.getConfig();
        const subtotal = compra.subtotal ?? compra.total;

        const datos: Prisma.CompraUncheckedUpdateInput = {
            tipoEnvio: tipo,
            subtotal,
            idFeria: null,
            direccionEnvio: null,
            telefonoEnvio: null,
            empresaEnvio: null,
            numeroSeguimiento: null,
            notaEnvio: null,
            fechaCotizado: null,
            fechaRetiro: null,
        };

        if (tipo === 'RETIRO_FERIA') {
            const idFeria = Number(body?.idFeria);
            const feria = Number.isInteger(idFeria) ? await this.repo.getFeriaActiva(idFeria) : null;
            if (!feria) throw new ValidacionError('Elegí una feria para retirar tu pedido.');
            datos.idFeria = feria.id;
            const diaTxt = typeof body?.fechaRetiro === 'string' ? body.fechaRetiro.slice(0, 10) : '';
            const dia = /^\d{4}-\d{2}-\d{2}$/.test(diaTxt) ? new Date(diaTxt + 'T00:00:00.000Z') : null;
            const fechaFeria = dia && !isNaN(dia.getTime()) ? await this.repo.getFechaFeria(feria.id, dia) : null;
            if (!fechaFeria || diaTxt < hoyEnArgentina().toISOString().slice(0, 10)) throw new ValidacionError('Elegí el día en que vas a retirar tu pedido.');
            datos.fechaRetiro = fechaFeria.fecha;
        }

        if (tipo === 'PUNTO_ENCUENTRO') {
            // Se coordina por WhatsApp: hace falta un teléfono y, si quiere, una zona sugerida.
            const telefono = texto(body?.telefono, 'teléfono', 30, true)!;
            if (!/^[0-9+()\-\s]{6,30}$/.test(telefono)) throw new ValidacionError('El teléfono no es válido.');
            datos.telefonoEnvio = telefono;
            datos.direccionEnvio = texto(body?.zona, 'zona sugerida', 200);
        }

        if (tipo === 'RETIRO_DOMICILIO' && !config.direccionRetiro) {
            throw new ValidacionError('El retiro en domicilio todavía no está disponible.');
        }

        if (tipo === 'ENVIO_DOMICILIO') {
            // Si el cliente manda la dirección se guarda en su cuenta para la próxima compra.
            const direccion = body?.direccion ? parsearDireccion(body.direccion) : await this.direccionGuardada(idUsuario);
            if (body?.direccion) await this.repo.guardarDireccion(idUsuario, direccion);
            datos.direccionEnvio = direccionEnTexto(direccion);
            datos.telefonoEnvio = direccion.telefono;
        }

        const aCotizar = tipo === 'ENVIO_DOMICILIO' && subtotal < config.montoEnvioGratis;
        datos.costoEnvio = aCotizar ? null : 0;
        datos.total = subtotal;
        datos.estado = aCotizar ? 'ESPERANDO_ENVIO' : 'CREADA';
        datos.estadoEnvio = aCotizar ? 'A_COTIZAR' : 'PREPARANDO';

        // Atómico: si en el medio se pagó o cambió de estado, no se pisa.
        const ok = await this.repo.actualizarCompraSi(idCompra, ESTADOS_EDITABLES, datos, true);
        if (!ok) throw new ValidacionError('Este pedido ya no se puede modificar.');
        avisarPedido('ENVIO_ELEGIDO', idCompra);
        return { ok: true };
    }

    private async direccionGuardada(idUsuario: number): Promise<DireccionDatos> {
        const guardada = await this.repo.getDireccion(idUsuario);
        try {
            return parsearDireccion(guardada);
        } catch {
            throw new ValidacionError('Completá tu dirección y teléfono para el envío a domicilio.');
        }
    }

    /** El cliente avisa que ya tiene su pedido (solo si ya salió o estaba listo para retirar). */
    async confirmarRecepcion(idUsuario: number, idCompra: number) {
        const ok = await this.repo.marcarRecibido(idCompra, idUsuario);
        if (!ok) throw new ValidacionError('Este pedido todavía no se puede marcar como recibido.');
        avisarPedido('PEDIDO_ENTREGADO', idCompra);
        return { ok: true };
    }

    // ---------- Administración de pedidos ----------

    async pedidos(filtro: any) {
        const where: Prisma.CompraWhereInput = (() => {
            switch (filtro) {
                case 'cotizar': return { estado: 'ESPERANDO_ENVIO' };
                case 'revisar': return { estado: { in: ['PAGADA_SIN_STOCK', 'REVISAR_PAGO'] } };
                case 'preparar': return { estado: 'PAGADA', OR: [{ estadoEnvio: null }, { estadoEnvio: { in: ['PREPARANDO', 'LISTO_PARA_RETIRAR'] } }] };
                case 'despachados': return { estado: 'PAGADA', estadoEnvio: 'DESPACHADO' };
                case 'entregados': return { estado: 'PAGADA', estadoEnvio: 'ENTREGADO' };
                default: return {};
            }
        })();
        const [lista, conteos] = await Promise.all([this.repo.pedidos(where), this.repo.conteos()]);
        return { conteos, pedidos: lista.map(c => this.armarPedido(c)) };
    }

    private armarPedido(c: NonNullable<Awaited<ReturnType<EnvioRepository['pedido']>>>) {
        return {
            id: c.id,
            fecha: c.fecha,
            estado: c.estado,
            total: c.total,
            subtotal: c.subtotal ?? c.total,
            costoEnvio: c.costoEnvio,
            tipoEnvio: c.tipoEnvio,
            estadoEnvio: c.estadoEnvio,
            direccionEnvio: c.direccionEnvio,
            telefonoEnvio: c.telefonoEnvio,
            empresaEnvio: c.empresaEnvio,
            numeroSeguimiento: c.numeroSeguimiento,
            notaEnvio: c.notaEnvio,
            fechaDespacho: c.fechaDespacho,
            fechaRetiro: c.fechaRetiro,
            cliente: c.Usuario,
            feria: c.Feria,
            productos: c.Producto_Compra.map(p => ({
                producto: p.VarianteProducto.Producto.nombre,
                aroma: p.VarianteProducto.Aroma.aroma,
                cantidad: p.cantidad,
            })),
        };
    }

    private async pedidoExistente(id: number) {
        const compra = await this.repo.pedido(id);
        if (!compra) throw new ValidacionError('El pedido no existe.');
        return compra;
    }

    /** La administradora fija el costo del envío; el pedido pasa a poder pagarse. */
    async cotizar(id: number, body: any) {
        const compra = await this.pedidoExistente(id);
        if (compra.estado !== 'ESPERANDO_ENVIO') throw new ValidacionError('Este pedido no está esperando cotización.');

        const costo = Number(body?.costo);
        if (!Number.isFinite(costo) || costo < 0 || costo > 1_000_000) throw new ValidacionError('El costo del envío no es válido.');
        const subtotal = compra.subtotal ?? compra.total;

        const ok = await this.repo.actualizarCompraSi(id, ['ESPERANDO_ENVIO'], {
            costoEnvio: Math.round(costo),
            total: subtotal + Math.round(costo),
            estado: 'CREADA',
            estadoEnvio: 'PREPARANDO',
            fechaCotizado: new Date(),
        });
        if (!ok) throw new ValidacionError('Este pedido ya no está esperando cotización (el cliente pudo haberlo cambiado).');
        avisarPedido('ENVIO_COTIZADO', id);
        return this.armarPedido(await this.pedidoExistente(id));
    }

    async despachar(id: number, body: any) {
        const compra = await this.pedidoExistente(id);
        if (compra.estado !== 'PAGADA') throw new ValidacionError('Solo se puede despachar un pedido pagado.');

        const empresa = texto(body?.empresa, 'empresa', 60, true);
        await this.repo.actualizarCompra(id, {
            empresaEnvio: empresa,
            numeroSeguimiento: texto(body?.numeroSeguimiento, 'número de seguimiento', 80),
            notaEnvio: texto(body?.nota, 'nota', 300),
            estadoEnvio: 'DESPACHADO',
            fechaDespacho: new Date(),
        });
        avisarPedido('PEDIDO_DESPACHADO', id);
        return this.armarPedido(await this.pedidoExistente(id));
    }

    async cambiarEstadoEnvio(id: number, body: any) {
        const compra = await this.pedidoExistente(id);
        if (compra.estado !== 'PAGADA') throw new ValidacionError('Solo se puede avanzar un pedido pagado.');

        const estado = body?.estado;
        if (!ESTADOS_ENVIO_MANUALES.includes(estado)) throw new ValidacionError('El estado no es válido.');

        await this.repo.actualizarCompra(id, { estadoEnvio: estado });
        // Solo se avisa si cambió de verdad (tocar dos veces el botón no manda dos correos).
        if (compra.estadoEnvio !== estado) {
            if (estado === 'LISTO_PARA_RETIRAR') avisarPedido('LISTO_PARA_RETIRAR', id);
            if (estado === 'ENTREGADO') avisarPedido('PEDIDO_ENTREGADO', id);
        }
        return this.armarPedido(await this.pedidoExistente(id));
    }
}
