import { Component, inject, OnDestroy, OnInit, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BannerService } from '../../../api/services/bannerService/banner.service';
import { Banner } from '../../../modules/products/interface/banner.interface';
import { environment } from '../../../../environments/environment';

/**
 * Slider de imágenes promocionales del inicio. Las imágenes las carga la admin en /promociones.
 * Si no hay ninguna activa, muestra una portada fija con la marca.
 */
@Component({
  selector: 'app-banner-slider',
  imports: [RouterLink],
  templateUrl: './banner-slider.html',
  styleUrl: './banner-slider.css',
})
export class BannerSlider implements OnInit, OnDestroy {

  private bannerService = inject(BannerService);
  private esNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  readonly imgUrl = environment.img_url;
  readonly SEGUNDOS = 6;

  banners: Banner[] = [];
  actual = 0;
  cargado = false;
  private timer?: ReturnType<typeof setInterval>;
  private pausado = false;
  private inicioToque = 0;

  ngOnInit(): void {
    this.bannerService.getActivos().subscribe({
      next: banners => {
        this.banners = banners;
        this.cargado = true;
        this.iniciarAutoplay();
      },
      error: () => this.cargado = true,
    });
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }

  ir(indice: number): void {
    const total = this.banners.length;
    if (!total) return;
    this.actual = (indice + total) % total;
    this.iniciarAutoplay(); // reinicia el contador al moverse a mano
  }

  siguiente(): void { this.ir(this.actual + 1); }
  anterior(): void { this.ir(this.actual - 1); }

  pausar(valor: boolean): void {
    this.pausado = valor;
  }

  // Deslizar con el dedo en el celular
  alTocar(evento: TouchEvent): void {
    this.inicioToque = evento.touches[0].clientX;
  }

  alSoltar(evento: TouchEvent): void {
    const distancia = evento.changedTouches[0].clientX - this.inicioToque;
    if (Math.abs(distancia) > 40) {
      distancia < 0 ? this.siguiente() : this.anterior();
    }
  }

  private iniciarAutoplay(): void {
    clearInterval(this.timer);
    if (!this.esNavegador || this.banners.length < 2) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    this.timer = setInterval(() => {
      if (!this.pausado && !document.hidden) {
        this.actual = (this.actual + 1) % this.banners.length;
      }
    }, this.SEGUNDOS * 1000);
  }
}
