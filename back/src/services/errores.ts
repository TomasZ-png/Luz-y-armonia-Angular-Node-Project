import { Prisma } from "@prisma/client";

/**
 * Mensaje que se le puede mostrar al cliente. Los errores que los servicios lanzan a propósito
 * ("El carrito está vacío") pasan tal cual; los de la base de datos o de librerías (que traen
 * consultas, nombres de tablas o rutas) se registran en el servidor y el cliente ve un texto genérico.
 */
export function mensajePublico(error: unknown): string {
    const interno = error instanceof Prisma.PrismaClientKnownRequestError
        || error instanceof Prisma.PrismaClientUnknownRequestError
        || error instanceof Prisma.PrismaClientValidationError
        || error instanceof Prisma.PrismaClientInitializationError
        || error instanceof Prisma.PrismaClientRustPanicError
        || !(error instanceof Error)
        || (error as any).isAxiosError;

    if (interno) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return 'Ya existe un registro con esos datos.';
        console.error(error);
        return 'No se pudo completar la operación. Intentá de nuevo.';
    }
    return (error as Error).message;
}
