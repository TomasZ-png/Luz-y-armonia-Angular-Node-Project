import { Component, ElementRef, inject, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FeriaService } from '../../../api/services/feriaService/feria.service';
import { esHoy, fechaCorta, Feria, urlComoLlegar, urlGoogleMaps } from '../feria.interface';
import { MapaComponent, PuntoMapa } from '../mapa/mapa';

/** Página pública "Dónde encontrarnos": lista de ferias a la izquierda y mapa a la derecha. */
@Component({
  selector: 'app-ferias-component',
  imports: [MapaComponent],
  templateUrl: './ferias-component.html',
  styleUrl: './ferias-component.css',
})
export class FeriasComponent implements OnInit {

  private feriaService = inject(FeriaService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  @ViewChild('zonaMapa') zonaMapa?: ElementRef<HTMLElement>;

  readonly instagramTienda = 'https://www.instagram.com/luz_.y._armonia/';
  readonly fechaCorta = fechaCorta;
  readonly esHoy = esHoy;
  readonly urlGoogleMaps = urlGoogleMaps;
  readonly urlComoLlegar = urlComoLlegar;

  ferias: Feria[] = [];
  puntos: PuntoMapa[] = [];
  seleccionada: number | null = null;
  cargando = true;
  error = false;

  ngOnInit(): void {
    this.feriaService.getActivas().subscribe({
      next: ferias => {
        this.ferias = ferias;
        this.puntos = ferias.map(f => ({
          id: f.id,
          lat: f.latitud,
          lng: f.longitud,
          titulo: f.nombre,
          subtitulo: [f.direccion, f.localidad].filter(Boolean).join(', '),
        }));
        // Se puede llegar con una feria ya elegida: /ferias?feria=3
        const pedida = Number(this.route.snapshot.queryParamMap.get('feria'));
        if (ferias.some(f => f.id === pedida)) this.seleccionada = pedida;
        this.cargando = false;
      },
      error: () => {
        this.error = true;
        this.cargando = false;
      },
    });
  }

  /** Desde la lista: marcarla en el mapa (en el celular, además, subir hasta el mapa). */
  elegir(feria: Feria) {
    this.seleccionada = feria.id;
    this.router.navigate([], { queryParams: { feria: feria.id }, replaceUrl: true });
    if (window.matchMedia('(max-width: 900px)').matches) {
      this.zonaMapa?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /** Desde el mapa: resaltarla en la lista y llevarla a la vista. */
  elegirDesdeMapa(id: number) {
    this.seleccionada = id;
    this.router.navigate([], { queryParams: { feria: id }, replaceUrl: true });
    if (!window.matchMedia('(max-width: 900px)').matches) {
      document.getElementById(`feria-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  ubicacion(feria: Feria) {
    return [feria.direccion, feria.localidad].filter(Boolean).join(', ');
  }
}
