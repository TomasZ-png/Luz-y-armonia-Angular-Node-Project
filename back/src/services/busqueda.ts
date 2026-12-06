/**
 * Búsqueda de texto tolerante: ignora tildes y mayúsculas, plurales, errores de tipeo,
 * palabras pegadas y sinónimos. Sirve para catálogos chicos: puntúa cada producto en memoria.
 */

/** Minúsculas, sin tildes ni signos, con espacios simples. "Jardín  Zen!" → "jardin zen" */
export function normalizar(texto: string): string {
    return texto
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9ñ\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

const PALABRAS_VACIAS = new Set(['de', 'la', 'el', 'los', 'las', 'y', 'e', 'con', 'para', 'un', 'una', 'del', 'en', 'a', 'por']);

/** Cada grupo agrupa palabras que significan lo mismo (ya normalizadas, en singular). */
const SINONIMOS: string[][] = [
    ['vela', 'velon', 'cirio', 'candle'],
    ['difusor', 'aromatizador', 'varilla', 'ambiente', 'mikado'],
    ['body', 'splash', 'bodysplash', 'corporal', 'perfume', 'colonia', 'fragancia'],
    ['masaje', 'masajes', 'masajear'],
    ['vainilla', 'vanilla'],
    ['lavanda', 'lavender'],
    ['frutilla', 'fresa', 'strawberry'],
    ['coco', 'coconut'],
    ['rosa', 'rosas', 'rose'],
    ['jazmin', 'jasmine'],
    ['manzanilla', 'camomila', 'chamomile'],
    ['relax', 'relajante', 'relajar', 'calma', 'descanso'],
    ['regalo', 'obsequio', 'presente'],
    ['premium', 'lujo', 'especial'],
];

const MAPA_SINONIMOS = new Map<string, Set<string>>();
for (const grupo of SINONIMOS) {
    for (const palabra of grupo) {
        const set = MAPA_SINONIMOS.get(palabra) ?? new Set<string>();
        grupo.forEach(p => set.add(p));
        MAPA_SINONIMOS.set(palabra, set);
    }
}

/** Quita la "s"/"es" del plural: velas → vela, difusores → difusor, aromas → aroma. */
export function singular(palabra: string): string {
    if (palabra.length > 4 && palabra.endsWith('es')) return palabra.slice(0, -2);
    if (palabra.length > 3 && palabra.endsWith('s')) return palabra.slice(0, -1);
    return palabra;
}

export function tokenizar(texto: string): string[] {
    return normalizar(texto)
        .split(' ')
        .filter(p => p.length > 0 && !PALABRAS_VACIAS.has(p))
        .map(singular);
}

/** Distancia de edición con transposición ("jardni" ↔ "jardin" = 1). Corta si supera el máximo. */
export function distancia(a: string, b: string, maximo: number): number {
    if (Math.abs(a.length - b.length) > maximo) return maximo + 1;
    const filas: number[][] = [];
    for (let i = 0; i <= a.length; i++) {
        filas[i] = [i];
    }
    for (let j = 1; j <= b.length; j++) filas[0][j] = j;

    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const costo = a[i - 1] === b[j - 1] ? 0 : 1;
            filas[i][j] = Math.min(filas[i - 1][j] + 1, filas[i][j - 1] + 1, filas[i - 1][j - 1] + costo);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                filas[i][j] = Math.min(filas[i][j], filas[i - 2][j - 2] + 1);
            }
        }
    }
    return filas[a.length][b.length];
}

/** Errores permitidos según el largo: palabras cortas casi no admiten errores. */
function toleranciaPara(largo: number): number {
    if (largo <= 3) return 0;
    if (largo <= 5) return 1;
    return 2;
}

/** Qué tan bien una palabra buscada coincide con una palabra del producto (0 = nada, 1 = exacta). */
function parecido(buscada: string, candidata: string): number {
    if (buscada === candidata) return 1;

    // Sinónimos exactos (vela ↔ velon, fresa ↔ frutilla).
    if (MAPA_SINONIMOS.get(buscada)?.has(candidata)) return 0.9;

    // Empieza igual: "jar" encuentra "jardin" mientras se escribe.
    if (buscada.length >= 3 && candidata.startsWith(buscada)) return 0.85;
    if (candidata.length >= 3 && buscada.startsWith(candidata) && candidata.length >= buscada.length - 1) return 0.8;

    // Contenida: "facetado" dentro de "facetadovidrio".
    if (buscada.length >= 4 && candidata.includes(buscada)) return 0.7;

    // Errores de tipeo.
    const tolerancia = toleranciaPara(buscada.length);
    if (tolerancia > 0) {
        const d = distancia(buscada, candidata, tolerancia);
        if (d <= tolerancia) return d === 1 ? 0.7 : 0.55;
    }

    // Sinónimo con errores de tipeo ("lavnda" → lavanda).
    return 0;
}

export interface CampoBuscable {
    texto: string;
    /** Importancia del campo: el nombre pesa más que la descripción. */
    peso: number;
}

/**
 * Puntaje de un producto para una búsqueda, o 0 si no coincide.
 * Cada palabra buscada toma la mejor coincidencia entre todas las palabras del producto.
 * Con `exigirTodas` hacen falta todas las palabras buscadas; si no, alcanza con la mayoría.
 */
export function puntuar(palabrasBuscadas: string[], campos: CampoBuscable[], exigirTodas: boolean): number {
    if (!palabrasBuscadas.length) return 0;

    const tokensPorCampo = campos.map(c => ({ peso: c.peso, tokens: tokenizar(c.texto), junto: normalizar(c.texto).replace(/ /g, '') }));
    let total = 0;
    let encontradas = 0;

    for (const buscada of palabrasBuscadas) {
        let mejor = 0;
        for (const campo of tokensPorCampo) {
            for (const token of campo.tokens) {
                mejor = Math.max(mejor, parecido(buscada, token) * campo.peso);
            }
            // Palabras pegadas o separadas: "bodysplash" ↔ "body splash".
            if (buscada.length >= 5 && campo.junto.includes(buscada)) {
                mejor = Math.max(mejor, 0.75 * campo.peso);
            }
        }
        if (mejor > 0) {
            encontradas++;
            total += mejor;
        }
    }

    const necesarias = exigirTodas ? palabrasBuscadas.length : Math.max(1, Math.ceil(palabrasBuscadas.length / 2));
    return encontradas >= necesarias ? total : 0;
}
