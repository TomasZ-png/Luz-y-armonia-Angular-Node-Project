import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";

export class FeriaRepository {

    /** Para el público: ferias activas con sus fechas desde `desde` en adelante. */
    async getActivas(desde: Date) {
        return prisma.feria.findMany({
            where: { activo: true },
            include: { fechas: { where: { fecha: { gte: desde } }, orderBy: { fecha: 'asc' } } },
            orderBy: [{ nombre: 'asc' }],
        });
    }

    /** Para la administración: todas, con todas sus fechas. */
    async getTodas() {
        return prisma.feria.findMany({
            include: { fechas: { orderBy: { fecha: 'asc' } } },
            orderBy: [{ activo: 'desc' }, { nombre: 'asc' }],
        });
    }

    async getById(id: number) {
        return prisma.feria.findUnique({ where: { id }, include: { fechas: { orderBy: { fecha: 'asc' } } } });
    }

    async create(data: Prisma.FeriaCreateInput) {
        return prisma.feria.create({ data, include: { fechas: true } });
    }

    async update(id: number, data: Prisma.FeriaUpdateInput) {
        return prisma.feria.update({ where: { id }, data, include: { fechas: { orderBy: { fecha: 'asc' } } } });
    }

    async delete(id: number) {
        return prisma.feria.delete({ where: { id } });
    }

    async getFecha(id: number) {
        return prisma.fechaFeria.findUnique({ where: { id } });
    }

    async createFecha(data: Prisma.FechaFeriaUncheckedCreateInput) {
        return prisma.fechaFeria.create({ data });
    }

    async updateFecha(id: number, data: Prisma.FechaFeriaUncheckedUpdateInput) {
        return prisma.fechaFeria.update({ where: { id }, data });
    }

    async deleteFecha(id: number) {
        return prisma.fechaFeria.delete({ where: { id } });
    }
}
