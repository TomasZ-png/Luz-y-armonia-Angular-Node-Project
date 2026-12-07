import { fechaLarga } from '../ferias/feria.interface';
import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { EnvioService } from '../../api/services/envioService/envio.service';
import { EMPRESAS_ENVIO, ListaPedidos, Pedido, TEXTO_TIPO_ENVIO } from '../envios/envio.interface';
import { estadoCompraVisual } from '../compra/components/estado-compra';

type Pestania = 'cotizar' | 'revisar' | 'preparar' | 'despachados' | 'entregados' | 'todos' | 'config';

interface FormDespacho { empresa: string; numeroSeguimiento: string; nota: string; }

/** Administración de pedidos y envíos: cotizar, preparar, despachar y configurar las reglas de envío. */
@Component({
  selector: 'app-pedidos',
  imports: [FormsModule, DatePipe],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.css',
})
export class PedidosComponent implements OnInit {

  private envioService = inject(EnvioService);

  readonly empresas = EMPRESAS_ENVIO;
  readonly textoTipo = TEXTO_TIPO_ENVIO;

  pestania: Pestania = 'cotizar';
  datos: ListaPedidos | null = null;
  cargando = true;
  error = false;
  mensaje: { tipo: 'exito' | 'error'; texto: string } | null = null;
  trabajando = new Set<number>();

  costos: Record<number, number | null> = {};
  despachos: Record<number, FormDespacho> = {};

  config = { montoEnvioGratis: 50000, direccionRetiro: '', horarioRetiro: '', instruccionesRetiro: '' };
  guardandoConfig = false;

  ngOnInit(): void {
    this.cargarConfig();
    this.cargar();
  }

  get pestanias(): { id: Pestania; texto: string; cuenta?: number }[] {
    const c = this.datos?.conteos;
    return [
      { id: 'cotizar', texto: 'Por cotizar', cuenta: c?.cotizar },
      { id: 'preparar', texto: 'A preparar', cuenta: c?.preparar },
      { id: 'despachados', texto: 'Despachados', cuenta: c?.despachados },
      { id: 'revisar', texto: 'A revisar', cuenta: c?.revisar },
      { id: 'entregados', texto: 'Entregados' },
      { id: 'todos', texto: 'Todos' },
      { id: 'config', texto: 'Configuración' },
    ];
  }

  elegirPestania(p: Pestania): void {
    this.pestania = p;
    this.mensaje = null;
    if (p !== 'config') this.cargar();
  }

  cargar(): void {
    const estado = this.pestania === 'config' ? 'cotizar' : this.pestania;
    this.cargando = true;
    this.error = false;
    this.envioService.pedidos(estado).subscribe({
      next: d => { this.datos = d; this.cargando = false; },
      error: () => { this.error = true; this.cargando = false; },
    });
  }

  // ---------- Formato ----------

  moneda(n: number): string {
    return '$' + Math.round(n).toLocaleString('es-AR');
  }

  estadoVisual(p: Pedido) {
    return estadoCompraVisual(p.estado);
  }

  textoEstadoEnvio(p: Pedido): string {
    switch (p.estadoEnvio) {
      case 'A_COTIZAR': return 'Por cotizar';
      case 'DESPACHADO': return 'Despachado';
      case 'LISTO_PARA_RETIRAR': return 'Listo para retirar';
      case 'ENTREGADO': return 'Entregado';
      case 'PREPARANDO': return 'Preparando';
      default: return 'Sin definir';
    }
  }

  readonly fechaLarga = fechaLarga;

  esRetiro(p: Pedido): boolean {
    return p.tipoEnvio === 'RETIRO_FERIA' || p.tipoEnvio === 'RETIRO_DOMICILIO' || p.tipoEnvio === 'PUNTO_ENCUENTRO';
  }

  telefono(p: Pedido): string | null {
    return p.telefonoEnvio || p.cliente.telefono;
  }

  /** Enlace de WhatsApp con el prefijo de Argentina si el número no lo trae. */
  whatsapp(p: Pedido): string | null {
    const tel = this.telefono(p);
    if (!tel) return null;
    let digitos = tel.replace(/\D/g, '').replace(/^0+/, '');
    if (!digitos.startsWith('54')) digitos = '54' + digitos;
    return `https://wa.me/${digitos}`;
  }

  formDespacho(p: Pedido): FormDespacho {
    return this.despachos[p.id] ??= { empresa: this.empresas[0].nombre, numeroSeguimiento: '', nota: '' };
  }

  puedeDespachar(p: Pedido): boolean {
    return p.estado === 'PAGADA' && !this.esRetiro(p) && p.estadoEnvio !== 'DESPACHADO' && p.estadoEnvio !== 'ENTREGADO';
  }

  // ---------- Acciones ----------

  private ejecutar(id: number, accion: any, exito: string): void {
    if (this.trabajando.has(id)) return;
    this.trabajando.add(id);
    this.mensaje = null;
    accion.subscribe({
      next: () => {
        this.trabajando.delete(id);
        this.mensaje = { tipo: 'exito', texto: exito };
        this.cargar();
      },
      error: (err: any) => {
        this.trabajando.delete(id);
        this.mensaje = { tipo: 'error', texto: err?.error?.message || 'No se pudo hacer el cambio.' };
      },
    });
  }

  cotizar(p: Pedido, gratis = false): void {
    const escrito = this.costos[p.id];
    const costo = gratis ? 0 : Number(escrito);
    if (!gratis && (escrito === null || escrito === undefined || (escrito as unknown) === '' || !Number.isFinite(costo) || costo < 0)) {
      this.mensaje = { tipo: 'error', texto: 'Escribí el costo del envío (o tocá "Es gratis").' };
      return;
    }
    this.ejecutar(p.id, this.envioService.cotizar(p.id, costo), `Pedido #${p.id} cotizado: el cliente ya puede pagarlo.`);
  }

  despachar(p: Pedido): void {
    const f = this.formDespacho(p);
    this.ejecutar(p.id, this.envioService.despachar(p.id, {
      empresa: f.empresa,
      numeroSeguimiento: f.numeroSeguimiento.trim() || undefined,
      nota: f.nota.trim() || undefined,
    }), `Pedido #${p.id} marcado como despachado.`);
  }

  cambiarEstado(p: Pedido, estado: string, texto: string): void {
    this.ejecutar(p.id, this.envioService.cambiarEstado(p.id, estado), texto);
  }

  // ---------- Configuración ----------

  cargarConfig(): void {
    this.envioService.configAdmin().subscribe({
      next: c => this.config = {
        montoEnvioGratis: c.montoEnvioGratis,
        direccionRetiro: c.direccionRetiro ?? '',
        horarioRetiro: c.horarioRetiro ?? '',
        instruccionesRetiro: c.instruccionesRetiro ?? '',
      },
      error: () => {},
    });
  }

  guardarConfig(): void {
    if (this.guardandoConfig) return;
    this.guardandoConfig = true;
    this.mensaje = null;
    this.envioService.guardarConfig({
      montoEnvioGratis: Number(this.config.montoEnvioGratis),
      direccionRetiro: this.config.direccionRetiro.trim() || null,
      horarioRetiro: this.config.horarioRetiro.trim() || null,
      instruccionesRetiro: this.config.instruccionesRetiro.trim() || null,
    }).subscribe({
      next: () => { this.guardandoConfig = false; this.mensaje = { tipo: 'exito', texto: 'Configuración guardada.' }; },
      error: err => { this.guardandoConfig = false; this.mensaje = { tipo: 'error', texto: err?.error?.message || 'No se pudo guardar.' }; },
    });
  }
}
