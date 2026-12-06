export interface FechaFeria {
  id: number;
  idFeria: number;
  /** Fecha sin hora, viene como "2026-12-13T00:00:00.000Z" */
  fecha: string;
  horario: string | null;
  nota: string | null;
}

export interface Feria {
  id: number;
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
  activo: boolean;
  fechas: FechaFeria[];
}

export type FeriaDatos = Omit<Feria, 'id' | 'activo' | 'fechas'>;

export interface FechaDatos {
  /** "YYYY-MM-DD" */
  fecha: string;
  horario: string | null;
  nota: string | null;
}

/** "2026-12-13T00:00:00.000Z" → "sáb 13 dic" (en UTC para que no se corra un día). */
export function fechaCorta(fecha: string): string {
  return new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(fecha)).replace(/\./g, '');
}

/** "2026-12-13T00:00:00.000Z" → "sábado 13 de diciembre" */
export function fechaLarga(fecha: string): string {
  return new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(new Date(fecha));
}

export function esHoy(fecha: string): boolean {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
  return fecha.slice(0, 10) === hoy;
}

/** Links a Google Maps (no necesitan clave de API). */
export function urlGoogleMaps(feria: Pick<Feria, 'latitud' | 'longitud'>): string {
  return `https://www.google.com/maps/search/?api=1&query=${feria.latitud},${feria.longitud}`;
}

export function urlComoLlegar(feria: Pick<Feria, 'latitud' | 'longitud'>): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${feria.latitud},${feria.longitud}`;
}
