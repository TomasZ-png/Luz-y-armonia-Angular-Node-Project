import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CompraService } from '../../../../api/services/compraService/compra.service';
import { Compra } from '../../../products/interface/compra.interface';
import { Producto } from '../../../products/interface/product.interface';
import { environment } from '../../../../../environments/environment';
import { estadoCompraVisual } from '../estado-compra';
import { EnvioService } from '../../../../api/services/envioService/envio.service';
import { ConfigEnvio } from '../../../envios/envio.interface';
import { SeleccionEnvioComponent } from '../seleccion-envio/seleccion-envio';
import { SeguimientoEnvioComponent } from '../seguimiento-envio/seguimiento-envio';

@Component({
  selector: 'app-vista-compra-component',
  imports: [RouterLink, SeleccionEnvioComponent, SeguimientoEnvioComponent],
  templateUrl: './vista-compra-component.html',
  styleUrl: './vista-compra-component.css',
})
export class VistaCompraComponent implements OnInit{

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private compraService = inject(CompraService);
  private envioService = inject(EnvioService);
  config?: ConfigEnvio;
  editandoEnvio = false;
  private idCompra = Number(this.route.snapshot.paramMap.get('id'));
  backImageUrl = environment.img_url;
  pagoPendiente: boolean = false;
  compra?: Compra;
  icono: string = '';
  clase: string = '';
  texto: string = '';
  errorPago = '';
  pagando = false;

  ngOnInit(){
    this.cargarCompra(this.idCompra);
    this.envioService.config().subscribe({ next: c => this.config = c, error: () => {} });
  }

  /** Mientras no se pagó se puede elegir o cambiar la forma de entrega. */
  get puedeElegirEnvio(): boolean {
    return ['CREADA', 'PENDIENTE_PAGO', 'ESPERANDO_ENVIO'].includes(this.compra?.estado ?? '');
  }

  get esperandoEnvio(): boolean {
    return this.compra?.estado === 'ESPERANDO_ENVIO';
  }

  /** El resumen de pago se muestra mientras falta pagar o cotizar el envío. */
  get mostrarResumen(): boolean {
    return this.pagoPendiente || this.esperandoEnvio;
  }

  get subtotal(): number {
    return this.compra?.subtotal ?? this.compra?.total ?? 0;
  }

  get textoEnvio(): string {
    if (!this.compra?.tipoEnvio) return 'Elegí la entrega';
    if (this.esperandoEnvio) return 'A cotizar';
    return this.compra.costoEnvio ? '$' + this.compra.costoEnvio : 'Gratis';
  }

  alGuardarEnvio(){
    this.editandoEnvio = false;
    this.cargarCompra(this.idCompra);
  }

  cargarCompra(idCompra: number){
    this.compraService.obtenerCompra(idCompra).subscribe({
      next: (res: Compra) => {
        this.compra = res;
        this.pagoPendiente = this.compra.estado === 'PENDIENTE_PAGO' || this.compra.estado === 'CREADA';
        const visual = estadoCompraVisual(this.compra.estado);
        this.clase = visual.clase;
        this.icono = visual.icono;
        this.texto = visual.texto;
      },
      error: () => {
        // 404: no existe o no es de este usuario.
        this.router.navigate(['/error'])
      },
    })
  }

  formatearFecha(fecha: Date) {
    return new Date(fecha).toLocaleDateString('es-AR');
  }

  getPrimerImagen(producto: Producto){
    return producto?.ImagenProducto?.length ?
    this.backImageUrl + producto.ImagenProducto[0].url :
    'assets/no-image.png';
  }

  pagar(){
    if(this.pagando) return;
    this.pagando = true;
    this.errorPago = '';

    this.compraService.crearPreferenciaPago(this.idCompra).subscribe({
      next: (res) => {
        window.location.href = res.initPoint;
      },
      error: (err) => {
        this.pagando = false;
        this.errorPago = err?.error?.error || 'No se pudo iniciar el pago. Intentá de nuevo.';
      }
    })
  }

  redirectToVistaProducto(producto:Producto){
    return this.router.navigate([`producto/${producto.id}`]);
  }

}
