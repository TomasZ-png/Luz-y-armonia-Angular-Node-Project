import { Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { esHoy, fechaCorta } from '../../../ferias/feria.interface';
import { EnvioService } from '../../../../api/services/envioService/envio.service';
import { Compra } from '../../../products/interface/compra.interface';
import { ConfigEnvio, Direccion, TipoEnvio } from '../../../envios/envio.interface';

const PROVINCIAS = ['CABA', 'Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa',
  'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero',
  'Tierra del Fuego', 'Tucumán'];

/** Elegir cómo recibir el pedido: retiro en una feria, retiro en el domicilio o envío a domicilio. */
@Component({
  selector: 'app-seleccion-envio',
  imports: [FormsModule],
  templateUrl: './seleccion-envio.html',
  styleUrl: './seleccion-envio.css',
})
export class SeleccionEnvioComponent implements OnInit {

  @Input({ required: true }) compra!: Compra;
  @Input({ required: true }) config!: ConfigEnvio;
  @Input() puedeCancelar = false;
  @Output() guardado = new EventEmitter<void>();
  @Output() cancelar = new EventEmitter<void>();

  private envioService = inject(EnvioService);
  readonly provincias = PROVINCIAS;
  readonly esHoy = esHoy;
  readonly fechaCorta = fechaCorta;

  tipo: TipoEnvio | null = null;
  idFeria: number | null = null;
  fechaRetiro: string | null = null;
  telefonoEncuentro = '';
  zonaEncuentro = '';
  direccion: Direccion = { telefono: '', calle: '', numero: '', pisoDepto: '', localidad: '', provincia: '', codigoPostal: '', indicaciones: '' };
  guardando = false;
  error = '';

  ngOnInit(): void {
    this.tipo = (this.compra.tipoEnvio as TipoEnvio | null) ?? null;
    this.idFeria = this.compra.feria?.id ?? null;
    this.fechaRetiro = this.compra.fechaRetiro ? this.compra.fechaRetiro.slice(0, 10) : null;
    // Dirección guardada de una compra anterior: se precarga para no tipearla de nuevo.
    this.envioService.direccion().subscribe({
      next: d => {
        if (d?.telefono && !this.telefonoEncuentro) this.telefonoEncuentro = d.telefono;
        if (d?.calle) this.direccion = { ...this.direccion, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v)) } as Direccion;
      },
      error: () => {},
    });
  }

  get subtotal(): number {
    return this.compra.subtotal ?? this.compra.total;
  }

  get esGratis(): boolean {
    return this.subtotal >= this.config.montoEnvioGratis;
  }

  get faltanParaGratis(): number {
    return Math.max(0, this.config.montoEnvioGratis - this.subtotal);
  }

  get hayRetiroCasa(): boolean {
    return this.config.hayRetiroDomicilio;
  }

  /** Elegir un día de retiro también elige la feria. */
  elegirFecha(idFeria: number, fecha: string, evento: Event): void {
    evento.preventDefault();
    this.idFeria = idFeria;
    this.fechaRetiro = fecha.slice(0, 10);
  }

  elegirFeria(idFeria: number): void {
    if (this.idFeria !== idFeria) this.fechaRetiro = null;
    this.idFeria = idFeria;
  }

  elegir(tipo: TipoEnvio): void {
    this.tipo = tipo;
    this.error = '';
  }

  get textoBoton(): string {
    if (this.guardando) return 'Guardando…';
    return this.tipo === 'ENVIO_DOMICILIO' && !this.esGratis ? 'Enviar pedido para cotizar el envío' : 'Confirmar entrega';
  }

  get listo(): boolean {
    if (this.tipo === 'RETIRO_FERIA') return this.idFeria !== null && !!this.fechaRetiro;
    if (this.tipo === 'PUNTO_ENCUENTRO') return this.telefonoEncuentro.trim().length >= 6;
    if (this.tipo === 'RETIRO_DOMICILIO') return true;
    if (this.tipo === 'ENVIO_DOMICILIO') {
      const d = this.direccion;
      return !!(d.telefono && d.calle && d.numero && d.localidad && d.provincia && d.codigoPostal);
    }
    return false;
  }

  guardar(): void {
    if (!this.tipo || !this.listo || this.guardando) return;
    this.guardando = true;
    this.error = '';
    this.envioService.elegirEnvio(this.compra.id, {
      tipo: this.tipo,
      ...(this.tipo === 'RETIRO_FERIA' ? { idFeria: this.idFeria!, fechaRetiro: this.fechaRetiro! } : {}),
      ...(this.tipo === 'PUNTO_ENCUENTRO' ? { telefono: this.telefonoEncuentro, zona: this.zonaEncuentro } : {}),
      ...(this.tipo === 'ENVIO_DOMICILIO' ? { direccion: this.direccion } : {}),
    }).subscribe({
      next: () => {
        this.guardando = false;
        this.guardado.emit();
      },
      error: err => {
        this.guardando = false;
        this.error = err?.error?.message || 'No se pudo guardar la entrega. Intentá de nuevo.';
      },
    });
  }
}
