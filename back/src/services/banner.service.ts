import { BannerRepository } from "../repository/banner.repository";
import { ValidacionError } from "./producto.service";

export interface BannerTextos {
    titulo: string | null;
    subtitulo: string | null;
    textoBoton: string | null;
    enlace: string | null;
}

function textoOpcional(valor: any, campo: string, max: number): string | null {
    if (valor === undefined || valor === null) return null;
    const texto = String(valor).trim();
    if (!texto) return null;
    if (texto.length > max) throw new ValidacionError(`El campo ${campo} admite hasta ${max} caracteres.`);
    return texto;
}

/**
 * El botón del banner solo puede llevar a una página de la tienda (ej: /producto/5).
 * Así nadie puede cargar un link externo o un "javascript:" que se ejecute al hacer click.
 */
function enlaceInterno(valor: any): string | null {
    const enlace = textoOpcional(valor, 'enlace', 255);
    if (!enlace) return null;
    if (!enlace.startsWith('/') || enlace.startsWith('//') || /[\s<>"'\\]/.test(enlace)) {
        throw new ValidacionError('El enlace tiene que ser una página de la tienda, por ejemplo /producto/5 o /buscar/vainilla.');
    }
    return enlace;
}

export function parsearTextosBanner(body: any): BannerTextos {
    const textos = {
        titulo: textoOpcional(body?.titulo, 'título', 80),
        subtitulo: textoOpcional(body?.subtitulo, 'subtítulo', 160),
        textoBoton: textoOpcional(body?.textoBoton, 'texto del botón', 30),
        enlace: enlaceInterno(body?.enlace),
    };
    if (textos.textoBoton && !textos.enlace) {
        throw new ValidacionError('Si el banner tiene botón, elegí a qué página lleva.');
    }
    return textos;
}

export class BannerService {

    constructor(private bannerRepository: BannerRepository) {}

    getActivos() {
        return this.bannerRepository.getActivos();
    }

    getTodos() {
        return this.bannerRepository.getTodos();
    }

    async crear(imagen: string, textos: BannerTextos) {
        const orden = await this.bannerRepository.siguienteOrden();
        return this.bannerRepository.create({ imagen, ...textos, orden });
    }

    /** Devuelve la imagen vieja si se reemplazó, para borrarla del disco. */
    async modificar(id: number, textos: BannerTextos, imagenNueva?: string) {
        const banner = await this.bannerRepository.getById(id);
        if (!banner) throw new ValidacionError('El banner no existe.');

        const actualizado = await this.bannerRepository.update(id, {
            ...textos,
            ...(imagenNueva ? { imagen: imagenNueva } : {}),
        });
        return { banner: actualizado, imagenVieja: imagenNueva ? banner.imagen : null };
    }

    async cambiarEstado(id: number, activo: boolean) {
        const banner = await this.bannerRepository.getById(id);
        if (!banner) throw new ValidacionError('El banner no existe.');
        return this.bannerRepository.update(id, { activo });
    }

    async eliminar(id: number) {
        const banner = await this.bannerRepository.getById(id);
        if (!banner) throw new ValidacionError('El banner no existe.');
        await this.bannerRepository.delete(id);
        return banner.imagen;
    }

    async reordenar(valor: any) {
        if (!Array.isArray(valor) || !valor.every(n => Number.isInteger(n) && n > 0)) {
            throw new ValidacionError('El orden tiene un formato inválido.');
        }
        const ids = [...new Set<number>(valor)];
        const existentes = await this.bannerRepository.getTodos();
        if (ids.length !== existentes.length || !existentes.every(b => ids.includes(b.id))) {
            throw new ValidacionError('El orden tiene que incluir todos los banners.');
        }
        await this.bannerRepository.reordenar(ids);
        return this.bannerRepository.getTodos();
    }
}
