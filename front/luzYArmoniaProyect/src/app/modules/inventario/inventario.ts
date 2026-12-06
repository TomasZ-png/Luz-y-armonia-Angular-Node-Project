import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TitleCasePipe } from '@angular/common';
import { InventarioService } from '../../api/services/inventarioService/inventario.service';
import { environment } from '../../../environments/environment';
import { AjustePrecios, CambioPrecio, VarianteInventario } from './inventario.interface';

type Alcance = 'todos' | 'excepto' | 'solo';

interface Fila extends VarianteInventario {
  precioEditado: number;
  stockEditado: number;
}

/**
 * Precios y stock en bloque: subir o bajar precios a muchos productos de una vez (con vista previa)
 * y una planilla para editar precio y stock de todos los aromas sin entrar uno por uno.
 */
@Component({
  selector: 'app-inventario',
  imports: [FormsModule, TitleCasePipe],
  templateUrl: './inventario.html',
  styleUrl: './inventario.css',
})
export class InventarioComponent implements OnInit {

  private inventarioService = inject(InventarioService);
  readonly imgUrl = environment.img_url;

  pestania: 'precios' | 'planilla' = 'precios';
  cargando = true;
  error = false;
  filas: Fila[] = [];

  // ---------- Ajuste de precios ----------
  direccion: 'subir' | 'bajar' = 'subir';
  modo: 'porcentaje' | 'monto' = 'porcentaje';
  cantidad: number | null = null;
  redondeo = 100;
  alcance: Alcance = 'todos';
  tiposElegidos = new Set<number>();
  productosElegidos = new Set<number>();
  filtroProductos = '';

  vistaPrevia: CambioPrecio[] | null = null;
  calculando = false;
  aplicando = false;
  mensaje: { tipo: 'exito' | 'error'; texto: string } | null = null;

  // ---------- Planilla ----------
  busqueda = '';
  tipoFiltro: number | null = null;
  guardando = false;

  readonly redondeos = [
    { valor: 0, texto: 'Sin redondear' },
    { valor: 10, texto: 'A los $10' },
    { valor: 50, texto: 'A los $50' },
    { valor: 100, texto: 'A los $100' },
  ];

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = false;
    this.inventarioService.listar().subscribe({
      next: variantes => {
        this.filas = variantes.map(v => ({ ...v, precioEditado: v.precio, stockEditado: v.stock }));
        this.cargando = false;
      },
      error: () => {
        this.error = true;
        this.cargando = false;
      },
    });
  }

  // ---------- Datos derivados ----------

  get tipos(): { id: number; tipo: string }[] {
    const mapa = new Map<number, string>();
    this.filas.forEach(f => mapa.set(f.idTipo, f.tipo));
    return [...mapa].map(([id, tipo]) => ({ id, tipo }));
  }

  get productos(): { id: number; nombre: string; tipo: string }[] {
    const mapa = new Map<number, { id: number; nombre: string; tipo: string }>();
    this.filas.forEach(f => mapa.set(f.idProducto, { id: f.idProducto, nombre: f.producto, tipo: f.tipo }));
    return [...mapa.values()];
  }

  get productosFiltrados() {
    const texto = this.normalizar(this.filtroProductos);
    return this.productos.filter(p => !texto || this.normalizar(p.nombre).includes(texto));
  }

  private normalizar(t: string): string {
    return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  }

  // ---------- Ajuste de precios ----------

  get valorFirmado(): number {
    const n = Number(this.cantidad) || 0;
    return this.direccion === 'subir' ? n : -n;
  }

  get ajusteValido(): boolean {
    if (!this.cantidad || this.cantidad <= 0) return false;
    if (this.modo === 'porcentaje' && this.direccion === 'bajar' && this.cantidad > 90) return false;
    if (this.modo === 'porcentaje' && this.cantidad > 500) return false;
    return this.alcance === 'todos' || this.tiposElegidos.size + this.productosElegidos.size > 0;
  }

  get resumenAlcance(): string {
    if (this.alcance === 'todos') return 'a todos los productos';
    const partes = [
      ...this.tipos.filter(t => this.tiposElegidos.has(t.id)).map(t => this.titulo(t.tipo) + 's'),
      ...this.productos.filter(p => this.productosElegidos.has(p.id)).map(p => p.nombre),
    ];
    const lista = partes.length ? partes.join(', ') : '…';
    return this.alcance === 'solo' ? `solo a: ${lista}` : `a todo, menos: ${lista}`;
  }

  private titulo(t: string): string {
    return t.charAt(0) + t.slice(1).toLowerCase();
  }

  alternar(conjunto: Set<number>, id: number): void {
    if (conjunto.has(id)) conjunto.delete(id); else conjunto.add(id);
    this.vistaPrevia = null;
  }

  cambioDeFormulario(): void {
    this.vistaPrevia = null;
    this.mensaje = null;
  }

  private armarAjuste(): AjustePrecios {
    const tipos = [...this.tiposElegidos];
    const productos = [...this.productosElegidos];
    return {
      modo: this.modo,
      valor: this.valorFirmado,
      redondeo: this.redondeo,
      alcance: this.alcance === 'solo'
        ? { tipos, productos, excluirTipos: [], excluirProductos: [] }
        : this.alcance === 'excepto'
          ? { tipos: [], productos: [], excluirTipos: tipos, excluirProductos: productos }
          : { tipos: [], productos: [], excluirTipos: [], excluirProductos: [] },
    };
  }

  verCambios(): void {
    if (!this.ajusteValido || this.calculando) return;
    this.calculando = true;
    this.mensaje = null;
    this.inventarioService.vistaPreviaPrecios(this.armarAjuste()).subscribe({
      next: r => {
        this.vistaPrevia = r.cambios;
        this.calculando = false;
        if (!r.cambios.length) this.mensaje = { tipo: 'error', texto: 'Con esos valores ningún precio cambiaría.' };
      },
      error: err => {
        this.calculando = false;
        this.mensaje = { tipo: 'error', texto: err?.error?.message || 'No se pudo calcular el cambio.' };
      },
    });
  }

  aplicar(): void {
    if (!this.vistaPrevia?.length || this.aplicando) return;
    this.aplicando = true;
    this.inventarioService.aplicarPrecios(this.armarAjuste()).subscribe({
      next: r => {
        this.aplicando = false;
        this.vistaPrevia = null;
        this.cantidad = null;
        this.mensaje = { tipo: 'exito', texto: `Listo: se actualizaron ${r.actualizados} precios.` };
        this.cargar();
      },
      error: err => {
        this.aplicando = false;
        this.mensaje = { tipo: 'error', texto: err?.error?.message || 'No se pudieron actualizar los precios.' };
      },
    });
  }

  diferencia(c: CambioPrecio): string {
    const pct = Math.round(((c.precioNuevo - c.precio) / c.precio) * 100);
    return `${pct > 0 ? '+' : ''}${pct}%`;
  }

  moneda(n: number): string {
    return '$' + Math.round(n).toLocaleString('es-AR');
  }

  // ---------- Planilla ----------

  get visibles(): Fila[] {
    const texto = this.normalizar(this.busqueda);
    const tipo = this.tipoFiltro === null ? null : Number(this.tipoFiltro);
    return this.filas.filter(f =>
      (tipo === null || f.idTipo === tipo) &&
      (!texto || this.normalizar(f.producto + ' ' + f.aroma).includes(texto)));
  }

  esModificada(f: Fila): boolean {
    return f.precioEditado !== f.precio || f.stockEditado !== f.stock;
  }

  get modificadas(): Fila[] {
    return this.filas.filter(f => this.esModificada(f));
  }

  filaInvalida(f: Fila): boolean {
    return !(Number(f.precioEditado) >= 1) || !Number.isInteger(Number(f.stockEditado)) || Number(f.stockEditado) < 0;
  }

  get hayInvalidas(): boolean {
    return this.modificadas.some(f => this.filaInvalida(f));
  }

  descartar(): void {
    this.filas.forEach(f => { f.precioEditado = f.precio; f.stockEditado = f.stock; });
  }

  guardar(): void {
    const cambios = this.modificadas;
    if (!cambios.length || this.hayInvalidas || this.guardando) return;
    this.guardando = true;
    this.mensaje = null;
    this.inventarioService.guardarCambios(cambios.map(f => ({
      id: f.id,
      ...(f.precioEditado !== f.precio ? { precio: Number(f.precioEditado) } : {}),
      ...(f.stockEditado !== f.stock ? { stock: Number(f.stockEditado) } : {}),
    }))).subscribe({
      next: r => {
        this.guardando = false;
        this.mensaje = { tipo: 'exito', texto: `Guardado: ${r.actualizados} ${r.actualizados === 1 ? 'cambio' : 'cambios'}.` };
        this.cargar();
      },
      error: err => {
        this.guardando = false;
        this.mensaje = { tipo: 'error', texto: err?.error?.message || 'No se pudieron guardar los cambios.' };
      },
    });
  }
}
