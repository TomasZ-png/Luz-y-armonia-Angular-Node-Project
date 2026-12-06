import { InventarioRepository, CambioVariante } from "../repository/inventario.repository";
import { ValidacionError } from "./producto.service";

const MAX_CAMBIOS = 500;
const REDONDEOS = [0, 10, 50, 100];

export interface AlcancePrecios {
    /** Tipos (velas, difusores…) y productos a los que se aplica. Sin ninguno = todos los productos. */
    tipos: number[];
    productos: number[];
    /** Lo que queda afuera aunque esté incluido arriba. */
    excluirTipos: number[];
    excluirProductos: number[];
}

export interface AjustePrecios {
    modo: 'porcentaje' | 'monto';
    /** Positivo sube, negativo baja. */
    valor: number;
    /** Redondea el precio nuevo a múltiplos de 0, 10, 50 o 100. */
    redondeo: number;
    alcance: AlcancePrecios;
}

function listaDeIds(valor: any, campo: string): number[] {
    if (valor === undefined || valor === null) return [];
    if (!Array.isArray(valor) || valor.length > 500) throw new ValidacionError(`El campo ${campo} es inválido.`);
    return valor.map(v => {
        const n = Number(v);
        if (!Number.isInteger(n) || n <= 0) throw new ValidacionError(`El campo ${campo} es inválido.`);
        return n;
    });
}

export function parsearAjuste(body: any): AjustePrecios {
    const modo = body?.modo === 'monto' ? 'monto' : body?.modo === 'porcentaje' ? 'porcentaje' : null;
    if (!modo) throw new ValidacionError('Elegí si el cambio es por porcentaje o por monto.');

    const valor = Number(body?.valor);
    if (!Number.isFinite(valor) || valor === 0) throw new ValidacionError('Ingresá un valor distinto de cero.');
    if (modo === 'porcentaje' && (valor < -90 || valor > 500)) throw new ValidacionError('El porcentaje debe estar entre -90% y 500%.');
    if (modo === 'monto' && Math.abs(valor) > 10_000_000) throw new ValidacionError('El monto es demasiado grande.');

    const redondeo = Number(body?.redondeo ?? 0);
    if (!REDONDEOS.includes(redondeo)) throw new ValidacionError('El redondeo elegido no es válido.');

    const a = body?.alcance ?? {};
    return {
        modo,
        valor,
        redondeo,
        alcance: {
            tipos: listaDeIds(a.tipos, 'tipos'),
            productos: listaDeIds(a.productos, 'productos'),
            excluirTipos: listaDeIds(a.excluirTipos, 'excluirTipos'),
            excluirProductos: listaDeIds(a.excluirProductos, 'excluirProductos'),
        },
    };
}

export function precioNuevo(precio: number, ajuste: AjustePrecios): number {
    let nuevo = ajuste.modo === 'porcentaje' ? precio * (1 + ajuste.valor / 100) : precio + ajuste.valor;
    nuevo = ajuste.redondeo > 0 ? Math.round(nuevo / ajuste.redondeo) * ajuste.redondeo : Math.round(nuevo);
    return Math.max(1, nuevo);
}

export class InventarioService {
    constructor(private repo: InventarioRepository) {}

    async listar() {
        const variantes = await this.repo.variantes();
        return variantes.map(v => ({
            id: v.id,
            idProducto: v.idProducto,
            producto: v.Producto.nombre,
            idTipo: v.Producto.idTipoProducto,
            tipo: v.Producto.Tipo_de_productos.tipo,
            imagen: v.Producto.ImagenProducto[0]?.url ?? null,
            aroma: v.Aroma.aroma,
            precio: v.precio,
            stock: v.stock,
            estado: v.estado,
            productoDesactivado: v.Producto.estadoProducto === 'INACTIVO',
        }));
    }

    /** Qué pasaría con cada precio si se aplica el ajuste (no guarda nada). */
    async vistaPrevia(ajuste: AjustePrecios) {
        const { tipos, productos, excluirTipos, excluirProductos } = ajuste.alcance;
        const variantes = await this.listar();
        const sinFiltro = !tipos.length && !productos.length;

        const cambios = variantes
            .filter(v => sinFiltro || tipos.includes(v.idTipo) || productos.includes(v.idProducto))
            .filter(v => !excluirTipos.includes(v.idTipo) && !excluirProductos.includes(v.idProducto))
            .map(v => ({ ...v, precioNuevo: precioNuevo(v.precio, ajuste) }))
            .filter(v => v.precioNuevo !== v.precio);

        return { cantidad: cambios.length, cambios };
    }

    async aplicarAjuste(ajuste: AjustePrecios) {
        const { cambios } = await this.vistaPrevia(ajuste);
        if (!cambios.length) throw new ValidacionError('Ningún precio cambiaría con esos valores.');
        await this.repo.aplicar(cambios.map(c => ({ id: c.id, precio: c.precioNuevo })));
        return { actualizados: cambios.length };
    }

    /** Guarda cambios sueltos de precio y/o stock (la planilla de edición rápida). */
    async guardarCambios(body: any) {
        const lista = body?.cambios;
        if (!Array.isArray(lista) || !lista.length) throw new ValidacionError('No hay cambios para guardar.');
        if (lista.length > MAX_CAMBIOS) throw new ValidacionError(`Se pueden guardar hasta ${MAX_CAMBIOS} cambios a la vez.`);

        const cambios: CambioVariante[] = lista.map((c: any) => {
            const id = Number(c?.id);
            if (!Number.isInteger(id) || id <= 0) throw new ValidacionError('Hay un cambio con un producto inválido.');
            const cambio: CambioVariante = { id };

            if (c.precio !== undefined) {
                const precio = Number(c.precio);
                if (!Number.isFinite(precio) || precio < 1 || precio > 100_000_000) throw new ValidacionError('Todos los precios deben ser mayores a 0.');
                cambio.precio = Math.round(precio);
            }
            if (c.stock !== undefined) {
                const stock = Number(c.stock);
                if (!Number.isInteger(stock) || stock < 0 || stock > 100_000) throw new ValidacionError('El stock debe ser un número entero, 0 o más.');
                cambio.stock = stock;
            }
            if (cambio.precio === undefined && cambio.stock === undefined) throw new ValidacionError('Hay un cambio vacío.');
            return cambio;
        });

        return { actualizados: await this.repo.aplicar(cambios) };
    }
}
