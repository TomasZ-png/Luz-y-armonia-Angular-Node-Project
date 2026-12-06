import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Pregunta {
  titulo: string;
  respuesta: string;
}

@Component({
  selector: 'app-preguntas-frecuentes-component',
  imports: [RouterLink],
  templateUrl: './preguntas-frecuentes-component.html',
  styleUrl: './preguntas-frecuentes-component.css',
  standalone: true,
})
export class PreguntasFrecuentesComponent {

  /** Índice de la pregunta abierta (solo una a la vez). */
  abierta: number | null = 0;

  preguntas: Pregunta[] = [
    {
      titulo: '¿Cómo hago una compra?',
      respuesta: 'Elegí el producto y el aroma que te gusten y tocá "Comprar ahora", o agregalos a tu carrito para comprar varios juntos. En el resumen de la compra pagás con Mercado Pago y listo.'
    },
    {
      titulo: '¿Qué medios de pago aceptan?',
      respuesta: 'Todos los de Mercado Pago: tarjetas de crédito y débito, dinero en cuenta y efectivo en puntos de pago.'
    },
    {
      titulo: '¿Cuánto tarda el envío?',
      respuesta: 'Depende de tu ubicación y del tipo de envío. En general, preparamos y despachamos los pedidos dentro de 1 a 3 días hábiles.'
    },
    {
      titulo: '¿Qué tipos de envío hay?',
      respuesta: 'Envío a domicilio por correo, retiro en nuestro local o punto de encuentro en las ferias en las que participamos. El envío es gratis en compras mayores a $50.000.'
    },
    {
      titulo: '¿Cómo cuido mi vela para que dure más?',
      respuesta: 'La primera vez dejala encendida hasta que toda la superficie se derrita (1 a 2 horas), así no hace "túnel". Cortá la mecha a 5 mm antes de cada uso y no la dejes prendida más de 4 horas seguidas.'
    },
  ];

  alternar(indice: number){
    this.abierta = this.abierta === indice ? null : indice;
  }
}
