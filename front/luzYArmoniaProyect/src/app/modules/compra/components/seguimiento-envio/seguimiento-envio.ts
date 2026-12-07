import { Component, Input } from '@angular/core';
import { Compra } from '../../../products/interface/compra.interface';
import { fechaLarga } from '../../../ferias/feria.interface';
import { TEXTO_TIPO_ENVIO, urlSeguimiento } from '../../../envios/envio.interface';

/** Cómo y cuándo recibe el cliente su pedido, con una línea de tiempo simple una vez pagado. */
@Component({
  selector: 'app-seguimiento-envio',
  templateUrl: './seguimiento-envio.html',
  styleUrl: './seguimiento-envio.css',
})
export class SeguimientoEnvioComponent {

  @Input({ required: true }) compra!: Compra;

  get tipoTexto(): string {
    return TEXTO_TIPO_ENVIO[this.compra.tipoEnvio ?? ''] ?? 'A coordinar';
  }

  get esRetiro(): boolean {
    return this.compra.tipoEnvio === 'RETIRO_FERIA' || this.compra.tipoEnvio === 'RETIRO_DOMICILIO' || this.compra.tipoEnvio === 'PUNTO_ENCUENTRO';
  }

  get pagada(): boolean {
    return this.compra.estado === 'PAGADA';
  }

  get fechaRetiroTexto(): string {
    return this.compra.fechaRetiro ? fechaLarga(this.compra.fechaRetiro) : '';
  }

  get entregado(): boolean {
    return this.compra.estadoEnvio === 'ENTREGADO';
  }

  get pasos(): string[] {
    return this.esRetiro
      ? ['Pedido recibido', 'Preparando', 'Listo para retirar', 'Entregado']
      : ['Pedido recibido', 'Preparando', 'En camino', 'Entregado'];
  }

  /** Posición del paso actual (0 a 3). */
  get actual(): number {
    switch (this.compra.estadoEnvio) {
      case 'ENTREGADO': return 3;
      case 'DESPACHADO':
      case 'LISTO_PARA_RETIRAR': return 2;
      case 'PREPARANDO': return 1;
      default: return 1;
    }
  }

  get costoTexto(): string {
    if (this.compra.estado === 'ESPERANDO_ENVIO' || this.compra.costoEnvio === null || this.compra.costoEnvio === undefined) {
      return this.compra.tipoEnvio === 'ENVIO_DOMICILIO' ? 'A cotizar' : '';
    }
    return this.compra.costoEnvio === 0 ? 'Gratis' : '$' + this.compra.costoEnvio;
  }

  get enlace(): string | null {
    return urlSeguimiento(this.compra.empresaEnvio ?? null);
  }
}
