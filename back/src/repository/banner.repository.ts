import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";

export class BannerRepository {

    /** Los que ve el público: solo activos, en el orden que eligió la admin. */
    async getActivos() {
        return prisma.banner.findMany({
            where: { activo: true },
            orderBy: [{ orden: 'asc' }, { id: 'asc' }],
        });
    }

    async getTodos() {
        return prisma.banner.findMany({ orderBy: [{ orden: 'asc' }, { id: 'asc' }] });
    }

    async getById(id: number) {
        return prisma.banner.findUnique({ where: { id } });
    }

    async siguienteOrden() {
        const ultimo = await prisma.banner.aggregate({ _max: { orden: true } });
        return (ultimo._max.orden ?? -1) + 1;
    }

    async create(data: Prisma.BannerCreateInput) {
        return prisma.banner.create({ data });
    }

    async update(id: number, data: Prisma.BannerUpdateInput) {
        return prisma.banner.update({ where: { id }, data });
    }

    async delete(id: number) {
        return prisma.banner.delete({ where: { id } });
    }

    /** Guarda el orden nuevo (lista de ids de arriba hacia abajo) en una sola transacción. */
    async reordenar(ids: number[]) {
        return prisma.$transaction(
            ids.map((id, indice) => prisma.banner.update({ where: { id }, data: { orden: indice } }))
        );
    }
}
