import { NgTemplateOutlet, TitleCasePipe } from '@angular/common';
import { Component, HostListener, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MetricasService } from '../../api/services/metricasService/metricas.service';
import { Metricas } from './metricas.interface';
import { environment } from '../../../environments/environment';

interface PuntoGrafico {
  x: number;
  y: number;
  fecha: string;
  ingresos: number;
  pedidos: number;
}

interface Grafico {
  linea: string;
  area: string;
  puntos: PuntoGrafico[];
  ejeY: { y: number; texto: string }[];
  ejeX: { x: number; texto: string }[];
  anchoColumna: number;
}

interface Porcion {
  texto: string;
  cantidad: number;
  color: string;
}

/** Medidas del gráfico de ventas (el SVG se escala al ancho disponible). */
const ANCHO_MAX = 720;
const ANCHO_MIN = 300;

/** Estados de las compras agrupados como los entiende la admin. */
const GRUPOS_ESTADO: { texto: string; estados: string[]; color: string }[] = [
  { texto: 'Pagados', estados: ['PAGADA'], color: 'var(--exito)' },
  { texto: 'Pago pendiente', estados: ['CREADA', 'PENDIENTE_PAGO'], color: 'var(--dorado)' },
  { texto: 'A revisar', estados: ['PAGADA_SIN_STOCK', 'REVISAR_PAGO'], color: 'var(--rosa)' },
  { texto: 'Cancelados', estados: ['CANCELADA'], color: 'var(--error)' },
  { texto: 'Expirados', estados: ['EXPIRADA'], color: 'var(--texto-suave)' },
];

/**
 * Panel de métricas para la administradora: cómo viene el negocio, qué se vende, qué se califica bien,
 * qué se pide y qué hay que reponer. Los gráficos son SVG/CSS propios (sin librerías).
 */
@Component({
  selector: 'app-metricas',
  imports: [RouterLink, NgTemplateOutlet, TitleCasePipe],
  templateUrl: './metricas.html',
  styleUrl: './metricas.css',
})
export class MetricasComponent implements OnInit {

  private metricasService = inject(MetricasService);

  readonly imgUrl = environment.img_url;
  ancho = ANCHO_MAX;
  alto = 270;
  margen = { izq: 54, der: 14, arriba: 14, abajo: 30 };
  /** Cuántos elementos se ven por lista antes de tocar "Ver más". */
  readonly VISIBLES = 5;
  expandidas = new Set<string>();
  readonly periodos = [
    { dias: 7, texto: '7 días' },
    { dias: 30, texto: '30 días' },
    { dias: 90, texto: '3 meses' },
    { dias: 365, texto: '1 año' },
  ];

  dias = 30;
  datos: Metricas | null = null;
  cargando = true;
  error = false;

  grafico: Grafico | null = null;
  porciones: Porcion[] = [];
  gradienteEstados = '';
  hover: number | null = null;

  ngOnInit(): void {
    this.medir();
    this.cargar();
  }

  /** En el teléfono el gráfico se dibuja más angosto para que textos y líneas no se vean diminutos. */
  private medir(): void {
    if (typeof window === 'undefined') return;
    const ancho = Math.max(ANCHO_MIN, Math.min(window.innerWidth - 80, ANCHO_MAX));
    const chico = ancho < 500;
    this.ancho = ancho;
    this.alto = chico ? 240 : 270;
    this.margen = { izq: chico ? 46 : 54, der: 10, arriba: 14, abajo: 30 };
  }

  @HostListener('window:resize')
  alCambiarTamanio(): void {
    const anterior = this.ancho;
    this.medir();
    if (this.datos && anterior !== this.ancho) this.armarGrafico(this.datos);
  }

  visibles<T>(clave: string, lista: T[]): T[] {
    return this.expandidas.has(clave) ? lista : lista.slice(0, this.VISIBLES);
  }

  alternar(clave: string): void {
    if (this.expandidas.has(clave)) this.expandidas.delete(clave); else this.expandidas.add(clave);
  }

  cambiarPeriodo(dias: number): void {
    if (dias === this.dias) return;
    this.dias = dias;
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = false;
    this.hover = null;
    this.metricasService.obtener(this.dias).subscribe({
      next: datos => {
        this.datos = datos;
        this.armarGrafico(datos);
        this.armarEstados(datos);
        this.cargando = false;
      },
      error: () => {
        this.error = true;
        this.cargando = false;
      },
    });
  }

  // ---------- Formatos ----------

  moneda(n: number): string {
    return '$' + Math.round(n).toLocaleString('es-AR');
  }

  /** $1,2 M · $50 mil · $800 (para los números del eje del gráfico). */
  compacto(n: number): string {
    if (n >= 1_000_000) return '$' + (n / 1_000_000).toFixed(1).replace('.', ',').replace(',0', '') + ' M';
    if (n >= 1000) return '$' + Math.round(n / 1000) + ' mil';
    return '$' + Math.round(n);
  }

  fechaCorta(fecha: string): string {
    return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
      .format(new Date(`${fecha}T00:00:00Z`)).replace('.', '');
  }

  fechaLarga(fecha: string): string {
    return new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
      .format(new Date(`${fecha}T00:00:00Z`));
  }

  /** Texto y clase de la variación contra el período anterior. */
  variacion(valor: number | null): { texto: string; clase: string } {
    if (valor === null) return { texto: 'Sin período anterior para comparar', clase: 'neutra' };
    if (valor === 0) return { texto: 'Igual que el período anterior', clase: 'neutra' };
    return valor > 0
      ? { texto: `▲ ${valor}% más que el período anterior`, clase: 'sube' }
      : { texto: `▼ ${Math.abs(valor)}% menos que el período anterior`, clase: 'baja' };
  }

  /** Ancho (0-100) de una barra respecto del mayor valor de la lista. */
  barra(valor: number, lista: { [clave: string]: any }[], clave: string): number {
    const max = Math.max(...lista.map(item => item[clave] as number), 0);
    return max ? Math.max(4, Math.round((valor / max) * 100)) : 0;
  }

  /** Para mostrar las estrellas llenas: 4,5 de 5 → 90%. */
  estrellas(puntuacion: number): number {
    return Math.round((puntuacion / 5) * 100);
  }

  numero(n: number): string {
    return n.toLocaleString('es-AR');
  }

  get periodoTexto(): string {
    return this.periodos.find(p => p.dias === this.dias)?.texto ?? `${this.dias} días`;
  }

  irA(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- Gráfico de ventas por día ----------

  private armarGrafico(datos: Metricas): void {
    const serie = datos.ventasPorDia;
    const MARGEN = this.margen;
    const ancho = this.ancho - MARGEN.izq - MARGEN.der;
    const alto = this.alto - MARGEN.arriba - MARGEN.abajo;
    const maximo = this.maximoRedondo(Math.max(...serie.map(d => d.ingresos), 0));

    const x = (i: number) => MARGEN.izq + (serie.length === 1 ? ancho / 2 : (i / (serie.length - 1)) * ancho);
    const y = (valor: number) => MARGEN.arriba + alto - (valor / maximo) * alto;

    const puntos: PuntoGrafico[] = serie.map((d, i) => ({ x: x(i), y: y(d.ingresos), fecha: d.fecha, ingresos: d.ingresos, pedidos: d.pedidos }));
    const linea = puntos.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const base = MARGEN.arriba + alto;
    const area = puntos.length
      ? `${linea} L${puntos[puntos.length - 1].x.toFixed(1)},${base} L${puntos[0].x.toFixed(1)},${base} Z`
      : '';

    const ejeY = [0, 1, 2, 3, 4].map(i => ({ y: y((maximo / 4) * i), texto: this.compacto((maximo / 4) * i) }));

    // Hasta 6 fechas repartidas a lo largo del eje horizontal.
    const cantidad = Math.min(this.ancho < 500 ? 4 : 6, serie.length);
    const indices = new Set(Array.from({ length: cantidad }, (_, i) => Math.round((i * (serie.length - 1)) / Math.max(cantidad - 1, 1))));
    const ejeX = [...indices].map(i => ({ x: x(i), texto: this.fechaCorta(serie[i].fecha) }));

    this.grafico = { linea, area, puntos, ejeY, ejeX, anchoColumna: ancho / Math.max(serie.length - 1, 1) };
  }

  /** Techo "redondo" para el eje: 7.300 → 8.000, 43.000 → 50.000. */
  private maximoRedondo(max: number): number {
    if (max <= 0) return 1000;
    const potencia = Math.pow(10, Math.floor(Math.log10(max)));
    const fraccion = max / potencia;
    const bonito = fraccion <= 1 ? 1 : fraccion <= 2 ? 2 : fraccion <= 5 ? 5 : 10;
    return bonito * potencia;
  }

  get puntoHover(): PuntoGrafico | null {
    return this.hover !== null && this.grafico ? this.grafico.puntos[this.hover] ?? null : null;
  }

  /** Posición del cartel sobre el gráfico, en %, sin salirse de los bordes. */
  get cartelIzquierda(): number {
    const punto = this.puntoHover;
    return punto ? Math.min(Math.max((punto.x / this.ancho) * 100, 14), 86) : 0;
  }

  get hayVentas(): boolean {
    return !!this.datos && this.datos.resumen.pedidos > 0;
  }

  // ---------- Pedidos por estado (dona) ----------

  private armarEstados(datos: Metricas): void {
    this.porciones = GRUPOS_ESTADO
      .map(g => ({
        texto: g.texto,
        color: g.color,
        cantidad: datos.pedidosPorEstado.filter(e => g.estados.includes(e.estado)).reduce((s, e) => s + e.cantidad, 0),
      }))
      .filter(p => p.cantidad > 0);

    const total = this.porciones.reduce((s, p) => s + p.cantidad, 0);
    let acumulado = 0;
    this.gradienteEstados = total
      ? 'conic-gradient(' + this.porciones.map(p => {
          const desde = (acumulado / total) * 100;
          acumulado += p.cantidad;
          return `${p.color} ${desde}% ${(acumulado / total) * 100}%`;
        }).join(', ') + ')'
      : 'var(--arena)';
  }

  get totalPedidosEstados(): number {
    return this.porciones.reduce((s, p) => s + p.cantidad, 0);
  }

  get hayAlertas(): boolean {
    const a = this.datos?.alertas;
    return !!a && (a.pedidosPorRevisar > 0 || a.variantesAgotadas > 0 || a.variantesStockBajo > 0);
  }
}
