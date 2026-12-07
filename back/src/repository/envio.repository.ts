import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";

export const CONFIG_ID = 1;

const includePedido = {
    Usuario: { select: { id: true, nombre: true, apellido: true, correo: true, telefono: true } },
    Feria: { select: { id: true, nombre: true, direccion: true, localidad: true, horario: true } },
    Producto_Compra: {
        orderBy: { id: 'asc' as const },
        include: { VarianteProducto: { include: { Aroma: true, Producto: { select: { id: true, nombre: true } } } } },
    },
} satisfies Prisma.CompraInclude;

export class EnvioRepository {

    // ---------- Configuración ----------

    /** La fila de configuración; se crea con los valores por defecto la primera vez. */
    async getConfig() {
        return prisma.configuracionEnvio.upsert({ where: { id: CONFIG_ID }, update: {}, create: { id: CONFIG_ID } });
    }

    async guardarConfig(data: { montoEnvioGratis: number; direccionRetiro: string | null; horarioRetiro: string | null; instruccionesRetiro: string | null }) {
        return prisma.configuracionEnvio.upsert({ where: { id: CONFIG_ID }, update: data, create: { id: CONFIG_ID, ...data } });
    }

    // ---------- Dirección del usuario ----------

    async getDireccion(idUsuario: number) {
        return prisma.usuario.findUnique({
            where: { id: idUsuario },
            select: { telefono: true, calle: true, numero: true, pisoDepto: true, localidad: true, provincia: true, codigoPostal: true, indicaciones: true },
        });
    }

    async guardarDireccion(idUsuario: number, data: Prisma.UsuarioUpdateInput) {
        return prisma.usuario.update({
            where: { id: idUsuario },
            data,
            select: { telefono: true, calle: true, numero: true, pisoDepto: true, localidad: true, provincia: true, codigoPostal: true, indicaciones: true },
        });
    }

    // ---------- Compra ----------

    async getCompra(id: number) {
        return prisma.compra.findUnique({ where: { id } });
    }

    async getFeriaActiva(id: number) {
        return prisma.feria.findFirst({ where: { id, activo: true } });
    }

    /** Actualiza solo si la compra sigue en uno de esos estados y sin pago; devuelve si lo logró. */
    async actualizarCompraSi(id: number, estados: string[], data: Prisma.CompraUncheckedUpdateInput, sinPago = false) {
        const r = await prisma.compra.updateMany({
            where: { id, estado: { in: estados }, ...(sinPago ? { paymentId: null } : {}) },
            data,
        });
        return r.count === 1;
    }

    /** Atómico: dueño, pagado y ya despachado o listo para retirar. */
    async marcarRecibido(id: number, idUsuario: number) {
        const r = await prisma.compra.updateMany({
            where: { id, idUsuario, estado: 'PAGADA', estadoEnvio: { in: ['DESPACHADO', 'LISTO_PARA_RETIRAR'] } },
            data: { estadoEnvio: 'ENTREGADO' },
        });
        return r.count === 1;
    }

    async getFechaFeria(idFeria: number, fecha: Date) {
        return prisma.fechaFeria.findFirst({ where: { idFeria, fecha } });
    }

    async actualizarCompra(id: number, data: Prisma.CompraUncheckedUpdateInput) {
        return prisma.compra.update({ where: { id }, data });
    }

    // ---------- Administración de pedidos ----------

    async pedidos(where: Prisma.CompraWhereInput) {
        return prisma.compra.findMany({ where, orderBy: { fecha: 'desc' }, take: 200, include: includePedido });
    }

    async pedido(id: number) {
        return prisma.compra.findUnique({ where: { id }, include: includePedido });
    }

    /** Cantidades para las pestañas y las insignias del panel. */
    async conteos() {
        const [cotizar, revisar, preparar, despachados] = await Promise.all([
            prisma.compra.count({ where: { estado: 'ESPERANDO_ENVIO' } }),
            prisma.compra.count({ where: { estado: { in: ['PAGADA_SIN_STOCK', 'REVISAR_PAGO'] } } }),
            prisma.compra.count({ where: { estado: 'PAGADA', OR: [{ estadoEnvio: null }, { estadoEnvio: { in: ['PREPARANDO', 'LISTO_PARA_RETIRAR'] } }] } }),
            prisma.compra.count({ where: { estado: 'PAGADA', estadoEnvio: 'DESPACHADO' } }),
        ]);
        return { cotizar, revisar, preparar, despachados };
    }
}
