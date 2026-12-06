import { FeriaRepository } from "../repository/feria.repository";
import { ValidacionError } from "./producto.service";

export interface FeriaDatos {
    nombre: string;
    descripcion: string | null;
    direccion: string;
    localidad: string | null;
    diasHabituales: string | null;
    horario: string | null;
    latitud: number;
    longitud: number;
    instagram: string | null;
    enlace: string | null;
}

export interface FechaDatos {
    fecha: Date;
    horario: string | null;
    nota: string | null;
}

function textoOpcional(valor: any, campo: string, max: number): string | null {
    if (valor === undefined || valor === null) return null;
    const texto = String(valor).trim();
    if (!texto) return null;
    if (texto.length > max) throw new ValidacionError(`El campo ${campo} admite hasta ${max} caracteres.`);
    return texto;
}

function textoObligatorio(valor: any, campo: string, max: number): string {
    const texto = textoOpcional(valor, campo, max);
    if (!texto) throw new ValidacionError(`El campo ${campo} es obligatorio.`);
    return texto;
}

function coordenada(valor: any, campo: string, limite: number): number {
    const numero = Number(valor);
    if (valor === null || valor === undefined || valor === '' || !Number.isFinite(numero) || Math.abs(numero) > limite) {
        throw new ValidacionError('Marcá la ubicación de la feria en el mapa.');
    }
    return numero;
}

/**
 * Links externos (Instagram, web de la feria): solo http/https, para que nadie
 * pueda cargar un "javascript:" que se ejecute al hacer click.
 */
function urlExterna(valor: any, campo: string): string | null {
    let texto = textoOpcional(valor, campo, 255);
    if (!texto) return null;
    // Instagram: aceptar "@usuario" o "usuario" y armar el link.
    if (campo === 'Instagram' && /^@?[A-Za-z0-9._]{1,30}$/.test(texto)) {
        return `https://www.instagram.com/${texto.replace(/^@/, '')}/`;
    }
    if (!/^https?:\/\//i.test(texto)) texto = `https://${texto}`;
    let url: URL;
    try {
        url = new URL(texto);
    } catch {
        throw new ValidacionError(`El link de ${campo} no es válido.`);
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        throw new ValidacionError(`El link de ${campo} tiene que empezar con https://`);
    }
    return url.toString();
}

/** "2026-12-13" → Date a medianoche UTC (la columna es de tipo fecha, sin hora). */
function fechaDia(valor: any): Date {
    const texto = typeof valor === 'string' ? valor.trim() : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) throw new ValidacionError('Elegí una fecha válida.');
    const fecha = new Date(`${texto}T00:00:00Z`);
    if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== texto) {
        throw new ValidacionError('Elegí una fecha válida.');
    }
    return fecha;
}

/** Hoy en Argentina, a medianoche UTC (para comparar con las fechas guardadas). */
export function hoyEnArgentina(): Date {
    const hoy = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date());
    return new Date(`${hoy}T00:00:00Z`);
}

export function parsearFeria(body: any): FeriaDatos {
    return {
        nombre: textoObligatorio(body?.nombre, 'nombre', 100),
        descripcion: textoOpcional(body?.descripcion, 'descripción', 500),
        direccion: textoObligatorio(body?.direccion, 'dirección', 200),
        localidad: textoOpcional(body?.localidad, 'localidad', 100),
        diasHabituales: textoOpcional(body?.diasHabituales, 'días habituales', 120),
        horario: textoOpcional(body?.horario, 'horario', 60),
        latitud: coordenada(body?.latitud, 'latitud', 90),
        longitud: coordenada(body?.longitud, 'longitud', 180),
        instagram: urlExterna(body?.instagram, 'Instagram'),
        enlace: urlExterna(body?.enlace, 'la web'),
    };
}

export function parsearFecha(body: any): FechaDatos {
    return {
        fecha: fechaDia(body?.fecha),
        horario: textoOpcional(body?.horario, 'horario', 60),
        nota: textoOpcional(body?.nota, 'nota', 120),
    };
}

export class FeriaService {

    constructor(private feriaRepository: FeriaRepository) {}

    /** Ferias activas; primero las que tienen una fecha más próxima, después las que no tienen fechas cargadas. */
    async getActivas() {
        const ferias = await this.feriaRepository.getActivas(hoyEnArgentina());
        return ferias.sort((a, b) => {
            const fa = a.fechas[0]?.fecha.getTime() ?? Infinity;
            const fb = b.fechas[0]?.fecha.getTime() ?? Infinity;
            return fa - fb || a.nombre.localeCompare(b.nombre, 'es');
        });
    }

    getTodas() {
        return this.feriaRepository.getTodas();
    }

    crear(datos: FeriaDatos) {
        return this.feriaRepository.create(datos);
    }

    async modificar(id: number, datos: FeriaDatos) {
        await this.existeFeria(id);
        return this.feriaRepository.update(id, datos);
    }

    async cambiarEstado(id: number, activo: boolean) {
        await this.existeFeria(id);
        return this.feriaRepository.update(id, { activo });
    }

    async eliminar(id: number) {
        await this.existeFeria(id);
        await this.feriaRepository.delete(id);
    }

    async agregarFecha(idFeria: number, datos: FechaDatos) {
        await this.existeFeria(idFeria);
        return this.feriaRepository.createFecha({ idFeria, ...datos });
    }

    async modificarFecha(id: number, datos: FechaDatos) {
        await this.existeFecha(id);
        return this.feriaRepository.updateFecha(id, datos);
    }

    async eliminarFecha(id: number) {
        await this.existeFecha(id);
        await this.feriaRepository.deleteFecha(id);
    }

    private async existeFeria(id: number) {
        const feria = await this.feriaRepository.getById(id);
        if (!feria) throw new ValidacionError('La feria no existe.');
        return feria;
    }

    private async existeFecha(id: number) {
        const fecha = await this.feriaRepository.getFecha(id);
        if (!fecha) throw new ValidacionError('La fecha no existe.');
        return fecha;
    }
}
