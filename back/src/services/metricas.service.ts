import { MetricasRepository } from "../repository/metricas.repository";
import { ValidacionError } from "./producto.service";

export const PERIODOS_VALIDOS = [7, 30, 90, 365];
/** Hasta este stock (inclusive) una variante se considera "con poco stock". */
export const UMBRAL_STOCK_BAJO = 5;
const ZONA = 'America/Argentina/Buenos_Aires';
const DIA_MS = 86_400_000;

/** "2026-12-13" para una fecha, según la hora de Argentina. */
const diaArgentina = (fecha: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(fecha);

/** Resta días a un "YYYY-MM-DD". */
const restarDias = (dia: string, dias: number) =>
    new Date(new Date(`${dia}T00:00:00Z`).getTime() - dias * DIA_MS).toISOString().slice(0, 10);

/** Variación porcentual contra el período anterior (null si antes no había nada con qué comparar). */
const variacion = (actual: number, anterior: number) =>
    anterior > 0 ? Math.round(((actual - anterior) / anterior) * 100) : null;

const redondear = (n: number) => Math.round(n * 100) / 100;

type Compras = Awaited<ReturnType<MetricasRepository['comprasPagadas']>>;

function resumirCompras(compras: Compras) {
    // El envío no es una venta de productos: se usa el subtotal cuando existe.
    const ingresos = compras.reduce((s, c) => s + (c.subtotal ?? c.total), 0);
    const unidades = compras.reduce((s, c) => s + c.Producto_Compra.reduce((u, p) => u + p.cantidad, 0), 0);
    return { ingresos: redondear(ingresos), pedidos: compras.length, unidades, ticketPromedio: compras.length ? redondear(ingresos / compras.length) : 0 };
}

/**
 * Ordena por calificación dando más peso a los que tienen más reseñas: una sola reseña de 5 estrellas
 * no pasa por delante de 3 reseñas de 4,7. (Promedio ponderado: se "agregan" 2 reseñas con el promedio general.)
 */
function ordenarPorCalificacion<T extends { puntuacionTotal: number | null; cantidadResenias: number | null }>(productos: T[]): T[] {
    const conResenias = productos.filter(p => (p.cantidadResenias ?? 0) > 0);
    const totalResenias = conResenias.reduce((s, p) => s + (p.cantidadResenias ?? 0), 0);
    const promedioGeneral = totalResenias
        ? conResenias.reduce((s, p) => s + (p.puntuacionTotal ?? 0) * (p.cantidadResenias ?? 0), 0) / totalResenias
        : 0;
    const PESO = 2;
    const puntaje = (p: T) => {
        const n = p.cantidadResenias ?? 0;
        return (n * (p.puntuacionTotal ?? 0) + PESO * promedioGeneral) / (n + PESO);
    };
    return conResenias.sort((a, b) => puntaje(b) - puntaje(a));
}

export function parsearPeriodo(valor: any): number {
    if (valor === undefined || valor === null || valor === '') return 30;
    const dias = Number(valor);
    if (!PERIODOS_VALIDOS.includes(dias)) throw new ValidacionError(`El período tiene que ser de ${PERIODOS_VALIDOS.join(', ')} días.`);
    return dias;
}

export class MetricasService {

    constructor(private repo: MetricasRepository) {}

    async obtener(dias: number) {
        const hoy = diaArgentina(new Date());
        const primerDia = restarDias(hoy, dias - 1);
        // Argentina no tiene horario de verano: el día empieza a las 03:00 UTC.
        const desde = new Date(`${primerDia}T03:00:00Z`);
        const hasta = new Date();
        const desdeAnterior = new Date(desde.getTime() - dias * DIA_MS);

        const [compras, comprasAnteriores, estados, porRevisar, productos, itemsCarritos, totales] = await Promise.all([
            this.repo.comprasPagadas(desde, hasta),
            this.repo.comprasPagadas(desdeAnterior, desde),
            this.repo.comprasPorEstado(desde),
            this.repo.comprasPorRevisar(),
            this.repo.productosActivos(),
            this.repo.itemsEnCarritos(),
            this.repo.totales(),
        ]);

        // ---------- Resumen y comparación con el período anterior ----------
        const actual = resumirCompras(compras);
        const anterior = resumirCompras(comprasAnteriores);
        const resumen = {
            ...actual,
            variacion: {
                ingresos: variacion(actual.ingresos, anterior.ingresos),
                pedidos: variacion(actual.pedidos, anterior.pedidos),
                unidades: variacion(actual.unidades, anterior.unidades),
            },
        };

        // ---------- Ventas por día (todos los días del período, aunque no hayan tenido ventas) ----------
        const porDia = new Map<string, { ingresos: number; pedidos: number }>();
        for (let i = 0; i < dias; i++) porDia.set(restarDias(hoy, dias - 1 - i), { ingresos: 0, pedidos: 0 });
        for (const compra of compras) {
            const dia = porDia.get(diaArgentina(compra.fecha));
            if (dia) {
                dia.ingresos += compra.subtotal ?? compra.total;
                dia.pedidos += 1;
            }
        }
        const ventasPorDia = [...porDia.entries()].map(([fecha, v]) => ({ fecha, ingresos: redondear(v.ingresos), pedidos: v.pedidos }));

        // ---------- Ventas por producto, aroma y categoría ----------
        // La compra no guarda el precio de cada ítem: el ingreso por producto es aproximado (precio actual × unidades).
        const vendidosProducto = new Map<number, { id: number; nombre: string; imagen: string | null; unidades: number; ingresos: number }>();
        const vendidosAroma = new Map<string, { aroma: string; unidades: number }>();
        const vendidosCategoria = new Map<string, { categoria: string; unidades: number; ingresos: number }>();

        for (const compra of compras) {
            for (const item of compra.Producto_Compra) {
                const variante = item.VarianteProducto;
                const producto = variante.Producto;
                const monto = variante.precio * item.cantidad;

                const p = vendidosProducto.get(producto.id)
                    ?? { id: producto.id, nombre: producto.nombre, imagen: producto.ImagenProducto[0]?.url ?? null, unidades: 0, ingresos: 0 };
                p.unidades += item.cantidad;
                p.ingresos += monto;
                vendidosProducto.set(producto.id, p);

                const a = vendidosAroma.get(variante.Aroma.aroma) ?? { aroma: variante.Aroma.aroma, unidades: 0 };
                a.unidades += item.cantidad;
                vendidosAroma.set(variante.Aroma.aroma, a);

                const tipo = producto.Tipo_de_productos.tipo;
                const c = vendidosCategoria.get(tipo) ?? { categoria: tipo, unidades: 0, ingresos: 0 };
                c.unidades += item.cantidad;
                c.ingresos += monto;
                vendidosCategoria.set(tipo, c);
            }
        }

        const masVendidos = [...vendidosProducto.values()]
            .sort((a, b) => b.unidades - a.unidades || b.ingresos - a.ingresos)
            .slice(0, 8)
            .map(p => ({ ...p, ingresos: redondear(p.ingresos) }));
        const aromasMasVendidos = [...vendidosAroma.values()].sort((a, b) => b.unidades - a.unidades).slice(0, 8);
        const categorias = [...vendidosCategoria.values()]
            .sort((a, b) => b.ingresos - a.ingresos)
            .map(c => ({ ...c, ingresos: redondear(c.ingresos) }));

        // ---------- Pedidos por estado ----------
        const pedidosPorEstado = estados.map(e => ({ estado: e.estado, cantidad: e._count._all })).sort((a, b) => b.cantidad - a.cantidad);

        // ---------- Productos: calificaciones, interés, stock y ventas bajas ----------
        const carritosPorProducto = new Map<number, Set<number>>();
        for (const item of itemsCarritos) {
            const idProducto = item.VarianteProducto.idProducto;
            if (!carritosPorProducto.has(idProducto)) carritosPorProducto.set(idProducto, new Set());
            carritosPorProducto.get(idProducto)!.add(item.idCarrito);
        }

        const base = (p: (typeof productos)[number]) => ({ id: p.id, nombre: p.nombre, imagen: p.ImagenProducto[0]?.url ?? null });

        const mejorCalificados = ordenarPorCalificacion(productos)
            .slice(0, 8)
            .map(p => ({ ...base(p), puntuacion: redondear(p.puntuacionTotal ?? 0), resenias: p.cantidadResenias ?? 0 }));

        const masSolicitados = productos
            .map(p => ({ ...base(p), favoritos: p._count.favorito, enCarritos: carritosPorProducto.get(p.id)?.size ?? 0 }))
            .filter(p => p.favoritos + p.enCarritos > 0)
            .sort((a, b) => (b.favoritos + b.enCarritos) - (a.favoritos + a.enCarritos) || b.favoritos - a.favoritos)
            .slice(0, 8);

        const stockBajo = productos
            .flatMap(p => p.VarianteProducto
                .filter(v => v.stock <= UMBRAL_STOCK_BAJO)
                .map(v => ({ ...base(p), aroma: v.Aroma.aroma, stock: v.stock })))
            .sort((a, b) => a.stock - b.stock || a.nombre.localeCompare(b.nombre, 'es'))
            .slice(0, 12);

        // "Se venden poco": productos con unos días en la tienda y las menores ventas del período.
        const antiguedadMinima = Date.now() - 14 * DIA_MS;
        const pocoVendidos = productos
            .filter(p => p.fechaCreacion.getTime() <= antiguedadMinima && p.VarianteProducto.length > 0)
            .map(p => ({ ...base(p), unidades: vendidosProducto.get(p.id)?.unidades ?? 0 }))
            .sort((a, b) => a.unidades - b.unidades || a.nombre.localeCompare(b.nombre, 'es'))
            .slice(0, 8);

        return {
            periodo: { dias, desde: primerDia, hasta: hoy },
            umbralStockBajo: UMBRAL_STOCK_BAJO,
            resumen,
            alertas: {
                pedidosPorRevisar: porRevisar,
                variantesAgotadas: productos.reduce((s, p) => s + p.VarianteProducto.filter(v => v.stock === 0).length, 0),
                variantesStockBajo: productos.reduce((s, p) => s + p.VarianteProducto.filter(v => v.stock > 0 && v.stock <= UMBRAL_STOCK_BAJO).length, 0),
            },
            totales: { productosActivos: productos.length, clientes: totales.clientes, resenias: totales.resenias },
            ventasPorDia,
            pedidosPorEstado,
            categorias,
            masVendidos,
            aromasMasVendidos,
            mejorCalificados,
            masSolicitados,
            stockBajo,
            pocoVendidos,
        };
    }

    /**
     * Para la sección "Más elegidos" del inicio (pública): solo los ids, ordenados por popularidad
     * (unidades vendidas en los últimos 180 días y favoritos). No se expone ningún número.
     */
    async masElegidos(limite = 12): Promise<number[]> {
        const hasta = new Date();
        const desde = new Date(hasta.getTime() - 180 * DIA_MS);
        const [compras, productos] = await Promise.all([this.repo.comprasPagadas(desde, hasta), this.repo.productosActivos()]);

        const puntos = new Map<number, number>();
        for (const compra of compras) {
            for (const item of compra.Producto_Compra) {
                const id = item.VarianteProducto.Producto.id;
                puntos.set(id, (puntos.get(id) ?? 0) + item.cantidad * 3);
            }
        }
        for (const p of productos) {
            if (p._count.favorito) puntos.set(p.id, (puntos.get(p.id) ?? 0) + p._count.favorito);
        }

        const visibles = new Set(productos.map(p => p.id));
        return [...puntos.entries()]
            .filter(([id, pts]) => pts > 0 && visibles.has(id))
            .sort((a, b) => b[1] - a[1])
            .slice(0, limite)
            .map(([id]) => id);
    }

    /** Para la sección "Mejor calificados" del inicio (pública): ids de los productos con buena nota, mejores primero. */
    async mejorCalificados(limite = 12): Promise<number[]> {
        const productos = await this.repo.productosActivos();
        return ordenarPorCalificacion(productos)
            .filter(p => (p.puntuacionTotal ?? 0) >= 4)
            .slice(0, limite)
            .map(p => p.id);
    }
}
