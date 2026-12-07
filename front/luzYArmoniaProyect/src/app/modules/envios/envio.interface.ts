export type TipoEnvio = 'RETIRO_FERIA' | 'RETIRO_DOMICILIO' | 'PUNTO_ENCUENTRO' | 'ENVIO_DOMICILIO';

export interface FeriaRetiro {
  id: number;
  nombre: string;
  direccion: string;
  localidad: string | null;
  horario: string | null;
  diasHabituales: string | null;
  proximaFecha: string | null;
  fechas: { fecha: string; horario: string | null }[];
}

/** Lo que ve cualquier visitante: la dirección de retiro NO está acá (es privada). */
export interface ConfigEnvio {
  montoEnvioGratis: number;
  hayRetiroDomicilio: boolean;
  ferias: FeriaRetiro[];
}

/** Configuración completa, solo para la administración. */
export interface ConfigEnvioAdmin {
  montoEnvioGratis: number;
  direccionRetiro: string | null;
  horarioRetiro: string | null;
  instruccionesRetiro: string | null;
}

/** Datos de retiro que recibe quien ya pagó un pedido para retirar en el domicilio. */
export interface DatosRetiro {
  direccion: string | null;
  horario: string | null;
  instrucciones: string | null;
}

export interface Direccion {
  telefono: string | null;
  calle: string | null;
  numero: string | null;
  pisoDepto: string | null;
  localidad: string | null;
  provincia: string | null;
  codigoPostal: string | null;
  indicaciones: string | null;
}

export interface ElegirEnvio {
  tipo: TipoEnvio;
  idFeria?: number;
  direccion?: Direccion;
}

export const TEXTO_TIPO_ENVIO: Record<string, string> = {
  RETIRO_FERIA: 'Retiro en una feria',
  RETIRO_DOMICILIO: 'Pasar a buscarlo',
  PUNTO_ENCUENTRO: 'Punto de encuentro (a coordinar por WhatsApp)',
  ENVIO_DOMICILIO: 'Envío a domicilio',
};

/** Pedidos para la administración. */
export interface Pedido {
  id: number;
  fecha: string;
  estado: string;
  total: number;
  subtotal: number;
  costoEnvio: number | null;
  tipoEnvio: TipoEnvio | null;
  estadoEnvio: string | null;
  direccionEnvio: string | null;
  telefonoEnvio: string | null;
  empresaEnvio: string | null;
  numeroSeguimiento: string | null;
  notaEnvio: string | null;
  fechaDespacho: string | null;
  fechaRetiro: string | null;
  cliente: { id: number; nombre: string; apellido: string; correo: string; telefono: string | null };
  feria: { id: number; nombre: string; direccion: string; localidad: string | null; horario: string | null } | null;
  productos: { producto: string; aroma: string; cantidad: number }[];
}

export interface ListaPedidos {
  conteos: { cotizar: number; revisar: number; preparar: number; despachados: number };
  pedidos: Pedido[];
}

/** Empresas más usadas y su página de seguimiento (el número se pega en la búsqueda de cada sitio). */
export const EMPRESAS_ENVIO: { nombre: string; url: string | null }[] = [
  { nombre: 'Correo Argentino', url: 'https://www.correoargentino.com.ar/formularios/e-commerce' },
  { nombre: 'Andreani', url: 'https://www.andreani.com/envio' },
  { nombre: 'Moto / envío propio', url: null },
  { nombre: 'Otra empresa', url: null },
];

export function urlSeguimiento(empresa: string | null): string | null {
  return EMPRESAS_ENVIO.find(e => e.nombre === empresa)?.url ?? null;
}
