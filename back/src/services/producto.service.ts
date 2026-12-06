import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { ProductoRepository } from "../repository/producto.repository";
import { ESTADO, estadoProducto, estadoVariante } from "./estados";
import { CampoBuscable, puntuar, tokenizar } from "./busqueda";

export interface VarianteInput {
    id?: number;
    idAroma: number;
    precio: number;
    stock: number;
}

export interface ProductoInput {
    nombre: string;
    descripcion: string;
    miniDescripcion: string;
    duracion: string;
    material: string;
    alto: number | null;
    ancho: number | null;
    mililitros: number | null;
    premium: boolean;
    idTipoProducto: number;
}

/** Errores de validación: el controller los devuelve como 400 con el mensaje. */
export class ValidacionError extends Error {}

const MAX_IMAGENES = 10;

function textoObligatorio(valor: any, campo: string, max?: number): string {
    const texto = typeof valor === 'string' ? valor.trim() : '';
    if (!texto) throw new ValidacionError(`El campo ${campo} es obligatorio.`);
    if (max && texto.length > max) throw new ValidacionError(`El campo ${campo} admite como máximo ${max} caracteres.`);
    return texto;
}

function numeroOpcional(valor: any, campo: string): number | null {
    if (valor === undefined || valor === null || valor === '' || valor === 'null') return null;
    const n = Number(valor);
    if (!Number.isFinite(n) || n < 0) throw new ValidacionError(`El campo ${campo} no es un número válido.`);
    return n;
}

function parsearJSON<T>(valor: any, campo: string, porDefecto: T): T {
    if (valor === undefined || valor === null || valor === '') return porDefecto;
    if (typeof valor !== 'string') return valor as T;
    try {
        return JSON.parse(valor) as T;
    } catch {
        throw new ValidacionError(`El campo ${campo} tiene un formato inválido.`);
    }
}

/** Convierte el body del formulario (multipart: todo llega como texto) a datos tipados y validados. */
export function parsearProducto(body: any): ProductoInput {
    const idTipoProducto = Number(body?.idTipoProducto);
    if (!Number.isInteger(idTipoProducto) || idTipoProducto <= 0) {
        throw new ValidacionError('El tipo de producto es obligatorio.');
    }

    return {
        nombre: textoObligatorio(body?.nombre, 'nombre', 200),
        descripcion: textoObligatorio(body?.descripcion, 'descripción', 5000),
        miniDescripcion: textoObligatorio(body?.miniDescripcion, 'mini descripción', 50),
        duracion: textoObligatorio(body?.duracion, 'duración', 50),
        material: textoObligatorio(body?.material, 'material', 100),
        alto: numeroOpcional(body?.alto, 'alto'),
        ancho: numeroOpcional(body?.ancho, 'ancho'),
        mililitros: numeroOpcional(body?.mililitros, 'mililitros'),
        premium: body?.premium === true || body?.premium === 'true',
        idTipoProducto,
    };
}

export function parsearVariantes(valor: any): VarianteInput[] {
    const lista = parsearJSON<any[]>(valor, 'variantes', []);
    if (!Array.isArray(lista)) throw new ValidacionError('El campo variantes tiene un formato inválido.');

    const aromasVistos = new Set<number>();

    return lista.map(v => {
        const idAroma = Number(v?.idAroma);
        const precio = Number(v?.precio);
        const stock = Number(v?.stock);
        const id = v?.id !== undefined && v?.id !== null ? Number(v.id) : undefined;

        if (!Number.isInteger(idAroma) || idAroma <= 0) throw new ValidacionError('Cada variante debe tener un aroma.');
        if (aromasVistos.has(idAroma)) throw new ValidacionError('Hay dos variantes con el mismo aroma.');
        aromasVistos.add(idAroma);
        if (!Number.isFinite(precio) || precio <= 0) throw new ValidacionError('El precio de cada aroma debe ser mayor a 0.');
        if (!Number.isInteger(stock) || stock < 0) throw new ValidacionError('El stock de cada aroma debe ser un número entero mayor o igual a 0.');
        if (id !== undefined && (!Number.isInteger(id) || id <= 0)) throw new ValidacionError('Variante inválida.');

        return { id, idAroma, precio, stock };
    });
}

export function parsearIds(valor: any, campo: string): number[] {
    const crudo = typeof valor === 'string' && valor.trim().startsWith('[')
        ? parsearJSON<any[]>(valor, campo, [])
        : valor;
    const lista = Array.isArray(crudo) ? crudo : (crudo === undefined || crudo === null || crudo === '' ? [] : [crudo]);
    const ids = lista.map(Number);
    if (ids.some(id => !Number.isInteger(id) || id <= 0)) throw new ValidacionError(`El campo ${campo} tiene ids inválidos.`);
    return ids;
}

export class ProductoService {

    constructor(private productoRepository: ProductoRepository){}

    async createProduct(productoData: ProductoInput, variantes: VarianteInput[], imagenes: { url: string }[]){
        if(variantes.length === 0){
            throw new ValidacionError("El producto debe tener al menos un aroma.");
        }

        if(imagenes.length > MAX_IMAGENES){
            throw new ValidacionError(`Como máximo ${MAX_IMAGENES} imágenes por producto.`);
        }

        return await prisma.$transaction(async (tx) => {
            const tipoProducto = await tx.tipo_de_productos.findUnique({
                where:{id: productoData.idTipoProducto}
            });

            if(!tipoProducto){
                throw new ValidacionError('Tipo de producto no encontrado.');
            }

            const producto = await tx.producto.create({
                data: {
                    ...productoData,
                    estadoProducto: estadoProducto(variantes.map(v => ({ stock: v.stock, estado: ESTADO.DISPONIBLE })))
                }
            });

            if(imagenes.length > 0){
                await tx.imagenProducto.createMany({
                    data: imagenes.map(img => ({
                        url: img.url,
                        idProducto: producto.id
                    }))
                });
            }

            for(const variante of variantes){
                await tx.varianteProducto.create({
                    data: {
                        idProducto: producto.id,
                        idAroma: variante.idAroma,
                        precio: variante.precio,
                        stock: variante.stock,
                        sku: this.generarSKU(tipoProducto.tipo, producto.id, variante.idAroma),
                        estado: estadoVariante(variante.stock)
                    }
                })
            }

            return producto;
        })
    }

    /**
     * Modifica el producto. Las variantes que se quitan NO se borran (pueden estar en compras
     * o carritos): quedan INACTIVAS y se pueden volver a activar marcando el aroma de nuevo.
     * Devuelve las URLs de imágenes borradas para eliminar los archivos recién después de guardar.
     */
    async updateProduct(id:number,
                        productData: ProductoInput,
                        variantes: VarianteInput[],
                        variantesEliminadas: number[],
                        imagenesEliminadas: number[],
                        imagenesNuevas: {url: string}[]
                    ){
        const product = await this.productoRepository.getProductById(id);

        if(!product){
            throw new ValidacionError('El producto con el id solicitado no existe.');
        }

        const urlsBorradas = await prisma.$transaction(async (tx) => {
            const tipoProducto = await tx.tipo_de_productos.findUnique({
                where:{id: productData.idTipoProducto}
            });

            if(!tipoProducto){
                throw new ValidacionError('Tipo de producto no encontrado.');
            }

            await tx.producto.update({
                where:{id},
                data: productData
            });

            // Imágenes: solo se pueden quitar las de este producto.
            const imagenesABorrar = imagenesEliminadas.length
                ? await tx.imagenProducto.findMany({ where: { id: { in: imagenesEliminadas }, idProducto: id } })
                : [];

            if(imagenesABorrar.length){
                await tx.imagenProducto.deleteMany({
                    where: { id: { in: imagenesABorrar.map(i => i.id) } }
                });
            }

            if(imagenesNuevas.length){
                await tx.imagenProducto.createMany({
                    data: imagenesNuevas.map(img => ({ url: img.url, idProducto: id }))
                });
            }

            const totalImagenes = await tx.imagenProducto.count({ where: { idProducto: id } });
            if(totalImagenes > MAX_IMAGENES){
                throw new ValidacionError(`Como máximo ${MAX_IMAGENES} imágenes por producto.`);
            }

            // Variantes quitadas -> INACTIVO (solo las de este producto).
            if(variantesEliminadas.length){
                await tx.varianteProducto.updateMany({
                    where: { id: { in: variantesEliminadas }, idProducto: id },
                    data: { estado: ESTADO.INACTIVO }
                });
            }

            for(const variante of variantes){
                if(variante.id){
                    const existente = await tx.varianteProducto.findFirst({
                        where: { id: variante.id, idProducto: id }
                    });

                    if(!existente){
                        throw new ValidacionError('Una de las variantes no pertenece a este producto.');
                    }

                    // El aroma de una variante existente no se cambia (el SKU depende de él).
                    await tx.varianteProducto.update({
                        where:{id: existente.id},
                        data: {
                            precio: variante.precio,
                            stock: variante.stock,
                            estado: estadoVariante(variante.stock)
                        }
                    });
                } else {
                    const existe = await tx.varianteProducto.findFirst({
                        where:{ idProducto: id, idAroma: variante.idAroma }
                    });

                    if(existe && existe.estado !== ESTADO.INACTIVO && !variantesEliminadas.includes(existe.id)){
                        throw new ValidacionError("Ya existe una variante con el mismo aroma.");
                    }

                    if(existe){
                        // Se había desactivado: se reactiva con los datos nuevos.
                        await tx.varianteProducto.update({
                            where: { id: existe.id },
                            data: {
                                precio: variante.precio,
                                stock: variante.stock,
                                estado: estadoVariante(variante.stock)
                            }
                        });
                    } else {
                        await tx.varianteProducto.create({
                            data: {
                                idProducto: id,
                                idAroma: variante.idAroma,
                                precio: variante.precio,
                                stock: variante.stock,
                                sku: this.generarSKU(tipoProducto.tipo, id, variante.idAroma),
                                estado: estadoVariante(variante.stock)
                            }
                        });
                    }
                }
            }

            const variantesProducto = await tx.varianteProducto.findMany({ where: {idProducto: id} });

            if(!variantesProducto.some(v => v.estado !== ESTADO.INACTIVO)){
                throw new ValidacionError('El producto debe tener al menos un aroma activo.');
            }

            await tx.producto.update({
                where: {id},
                data:{ estadoProducto: estadoProducto(variantesProducto, product.estadoProducto) }
            });

            return imagenesABorrar.map(i => i.url);
        });

        return {
            producto: await this.productoRepository.getProductById(id),
            urlsBorradas
        };
    }

    /** Activar / desactivar un producto completo (en lugar de eliminarlo). */
    async cambiarEstadoProducto(id: number, activo: boolean){
        const producto = await this.productoRepository.getProductById(id);

        if(!producto){
            throw new ValidacionError('El producto no existe.');
        }

        const nuevoEstado = activo
            ? estadoProducto(producto.VarianteProducto)
            : ESTADO.INACTIVO;

        await prisma.producto.update({ where: { id }, data: { estadoProducto: nuevoEstado } });

        return await this.productoRepository.getProductById(id);
    }

    /** Activar / desactivar un aroma puntual de un producto. */
    async cambiarEstadoVariante(idVariante: number, activo: boolean){
        const variante = await prisma.varianteProducto.findUnique({ where: { id: idVariante } });

        if(!variante){
            throw new ValidacionError('La variante no existe.');
        }

        await prisma.$transaction(async (tx) => {
            if(!activo){
                const activas = await tx.varianteProducto.count({
                    where: { idProducto: variante.idProducto, estado: { not: ESTADO.INACTIVO }, id: { not: idVariante } }
                });
                if(activas === 0){
                    throw new ValidacionError('No se puede desactivar el único aroma activo. Desactivá el producto completo.');
                }
            }

            await tx.varianteProducto.update({
                where: { id: idVariante },
                data: { estado: activo ? estadoVariante(variante.stock) : ESTADO.INACTIVO }
            });

            const producto = await tx.producto.findUniqueOrThrow({ where: { id: variante.idProducto } });
            const variantes = await tx.varianteProducto.findMany({ where: { idProducto: variante.idProducto } });

            await tx.producto.update({
                where: { id: variante.idProducto },
                data: { estadoProducto: estadoProducto(variantes, producto.estadoProducto) }
            });
        });

        return await this.productoRepository.getProductById(variante.idProducto);
    }

    async getProductoById(id:number, incluirInactivos = false){
        const product = await this.productoRepository.getProductById(id, incluirInactivos);

        if(!product || (!incluirInactivos && product.estadoProducto === ESTADO.INACTIVO)){
            return null;
        }

        return product;
    }

    /**
     * Búsqueda tolerante: ignora tildes y mayúsculas, plurales y errores de tipeo, y entiende sinónimos
     * (ver busqueda.ts). Devuelve los productos ordenados del que mejor coincide al que menos.
     */
    async getProductByNameOrAromaOrProduct(valor:string, incluirInactivos = false){
        const palabras = tokenizar(valor.slice(0, 100)).slice(0, 10);

        if(palabras.length === 0){
            return [];
        }

        const productos = await this.productoRepository.getAll(incluirInactivos);

        const puntuados = productos.map(producto => {
            const campos: CampoBuscable[] = [
                { texto: producto.nombre, peso: 3 },
                { texto: producto.Tipo_de_productos?.tipo ?? '', peso: 2 },
                { texto: producto.VarianteProducto.map(v => v.Aroma?.aroma ?? '').join(' '), peso: 2.5 },
                { texto: producto.miniDescripcion ?? '', peso: 1 },
                { texto: producto.material ?? '', peso: 0.8 },
                { texto: producto.descripcion ?? '', peso: 0.5 },
            ];
            if(producto.premium) campos.push({ texto: 'premium', peso: 1 });
            return {
                producto,
                exacto: puntuar(palabras, campos, true),
                parcial: puntuar(palabras, campos, false),
            };
        });

        // Primero los que coinciden con todo lo escrito; si no hay ninguno, los que coinciden con parte.
        const conTodo = puntuados.filter(p => p.exacto > 0);
        const elegidos = conTodo.length ? conTodo.map(p => ({ producto: p.producto, puntaje: p.exacto }))
                                       : puntuados.filter(p => p.parcial > 0).map(p => ({ producto: p.producto, puntaje: p.parcial }));

        return elegidos
            .sort((a, b) => b.puntaje - a.puntaje)
            .map(e => e.producto);
    }

    async getAllProducts(incluirInactivos = false){
        return await this.productoRepository.getAll(incluirInactivos);
    }

    private generarSKU(tipo: string, idProducto: number, idAroma: number):string{
        const prefijos: Record<string, string> = {
            VELA: 'VEL',
            DIFUSOR: 'DIF',
            "BODY SPLASH": 'BSP'
        };

        const prefijo = prefijos[tipo] ?? "PRD";

        return `${prefijo}-${idProducto.toString().padStart(5, "0")}-${idAroma.toString().padStart(3, "0")}`;
    }

}

/** Traduce un error a una respuesta HTTP sin exponer detalles internos de Prisma. */
export function respuestaDeError(error: any): { status: number, mensaje: string } {
    if (error instanceof ValidacionError) {
        return { status: 400, mensaje: error.message };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2003') return { status: 400, mensaje: 'Alguno de los datos relacionados (aroma o tipo) no existe.' };
        if (error.code === 'P2002') return { status: 400, mensaje: 'Ya existe un registro con esos datos.' };
        if (error.code === 'P2025') return { status: 404, mensaje: 'No se encontró el registro.' };
    }
    console.error(error);
    return { status: 500, mensaje: 'Error interno del servidor.' };
}
