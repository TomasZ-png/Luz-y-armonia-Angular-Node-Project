import {
  afterNextRender, Component, ElementRef, EventEmitter, inject, Input, NgZone,
  OnChanges, OnDestroy, Output, SimpleChanges, ViewChild, ViewEncapsulation
} from '@angular/core';
import type * as Leaflet from 'leaflet';

export interface PuntoMapa {
  id: number;
  lat: number;
  lng: number;
  titulo: string;
  subtitulo?: string;
}

export interface Ubicacion {
  lat: number;
  lng: number;
}

/** Centro de Buenos Aires: se usa cuando todavía no hay puntos. */
const CENTRO_INICIAL: Ubicacion = { lat: -34.6037, lng: -58.3816 };

/**
 * Mapa de OpenStreetMap (con Leaflet, no necesita clave de API).
 * - Modo "ver": muestra los puntos y avisa cuál se tocó; `seleccionado` lo centra y abre su cartel.
 * - Modo "editable": un pin que se mueve tocando el mapa o arrastrándolo (para que la admin marque la feria).
 * Leaflet usa `window`, así que se carga recién en el navegador.
 */
@Component({
  selector: 'app-mapa',
  template: `<div #contenedor class="mapa-lienzo" [class.editable]="editable"></div>`,
  styleUrl: './mapa.css',
  // Los pines y carteles los crea Leaflet fuera de la vista de Angular.
  encapsulation: ViewEncapsulation.None,
})
export class MapaComponent implements OnChanges, OnDestroy {

  @Input() puntos: PuntoMapa[] = [];
  @Input() seleccionado: number | null = null;
  @Input() editable = false;
  @Input() ubicacion: Ubicacion | null = null;

  @Output() puntoClick = new EventEmitter<number>();
  @Output() ubicacionCambio = new EventEmitter<Ubicacion>();

  @ViewChild('contenedor', { static: true }) contenedor!: ElementRef<HTMLDivElement>;

  private zona = inject(NgZone);
  private L?: typeof Leaflet;
  private mapa?: Leaflet.Map;
  private marcadores = new Map<number, Leaflet.Marker>();
  private pinEditable?: Leaflet.Marker;
  private observador?: ResizeObserver;

  constructor() {
    afterNextRender(() => this.iniciar());
  }

  private async iniciar() {
    const modulo: any = await import('leaflet');
    const L: typeof Leaflet = modulo.default ?? modulo;
    this.L = L;

    this.mapa = L.map(this.contenedor.nativeElement, {
      center: [CENTRO_INICIAL.lat, CENTRO_INICIAL.lng],
      zoom: 11,
      // Con la rueda del mouse no hace zoom (si no, al bajar por la página "atrapa" el scroll).
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(this.mapa);

    // Al hacer click en el mapa se habilita el zoom con la rueda.
    this.mapa.on('focus click', () => this.mapa?.scrollWheelZoom.enable());
    this.mapa.on('blur', () => this.mapa?.scrollWheelZoom.disable());

    if (this.editable) {
      this.mapa.on('click', (e: Leaflet.LeafletMouseEvent) => this.moverPin(e.latlng, true));
    }

    // Si cambia el tamaño del contenedor (responsive), Leaflet necesita recalcular.
    this.observador = new ResizeObserver(() => this.mapa?.invalidateSize());
    this.observador.observe(this.contenedor.nativeElement);

    this.dibujarPuntos(true);
    this.dibujarUbicacion(true);
    if (this.seleccionado != null) this.enfocar(this.seleccionado);
  }

  ngOnChanges(cambios: SimpleChanges): void {
    if (!this.mapa) return;
    if (cambios['puntos']) this.dibujarPuntos(true);
    if (cambios['ubicacion']) this.dibujarUbicacion(true);
    if (cambios['seleccionado'] || cambios['puntos']) this.marcarActivo();
    if (cambios['seleccionado'] && this.seleccionado != null) this.enfocar(this.seleccionado);
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
    this.mapa?.remove();
  }

  private icono(activo = false): Leaflet.DivIcon {
    return this.L!.divIcon({
      className: 'mapa-pin' + (activo ? ' activo' : ''),
      html: '<span class="mapa-pin-forma"><span class="mapa-pin-punto"></span></span>',
      iconSize: [34, 44],
      iconAnchor: [17, 42],
      popupAnchor: [0, -38],
    });
  }

  /** El cartel se arma con nodos de texto (no HTML) para que nada de lo cargado se ejecute. */
  private cartel(punto: PuntoMapa): HTMLElement {
    const caja = document.createElement('div');
    caja.className = 'mapa-cartel';
    const titulo = document.createElement('strong');
    titulo.textContent = punto.titulo;
    caja.appendChild(titulo);
    if (punto.subtitulo) {
      const sub = document.createElement('span');
      sub.textContent = punto.subtitulo;
      caja.appendChild(sub);
    }
    return caja;
  }

  private dibujarPuntos(encuadrar: boolean) {
    const L = this.L, mapa = this.mapa;
    if (!L || !mapa) return;

    this.marcadores.forEach(m => m.remove());
    this.marcadores.clear();

    for (const punto of this.puntos) {
      const marcador = L.marker([punto.lat, punto.lng], { icon: this.icono(), title: punto.titulo, riseOnHover: true })
        .bindPopup(this.cartel(punto), { closeButton: false, offset: [0, 0] })
        .addTo(mapa);
      marcador.on('click', () => this.zona.run(() => this.puntoClick.emit(punto.id)));
      this.marcadores.set(punto.id, marcador);
    }

    if (encuadrar && this.puntos.length && this.seleccionado == null) {
      if (this.puntos.length === 1) {
        mapa.setView([this.puntos[0].lat, this.puntos[0].lng], 14);
      } else {
        mapa.fitBounds(L.latLngBounds(this.puntos.map(p => [p.lat, p.lng] as [number, number])), { padding: [40, 40], maxZoom: 14 });
      }
    }
    this.marcarActivo();
  }

  private marcarActivo() {
    this.marcadores.forEach((marcador, id) => {
      const activo = id === this.seleccionado;
      marcador.setIcon(this.icono(activo));
      marcador.setZIndexOffset(activo ? 1000 : 0);
    });
  }

  private enfocar(id: number) {
    const marcador = this.marcadores.get(id);
    if (!marcador || !this.mapa) return;
    const destino = marcador.getLatLng();
    this.mapa.flyTo(destino, Math.max(this.mapa.getZoom(), 15), { duration: 0.8 });
    marcador.openPopup();
  }

  private dibujarUbicacion(centrar: boolean) {
    const L = this.L, mapa = this.mapa;
    if (!L || !mapa || !this.editable) return;

    if (!this.ubicacion) {
      this.pinEditable?.remove();
      this.pinEditable = undefined;
      return;
    }

    const destino = L.latLng(this.ubicacion.lat, this.ubicacion.lng);
    if (!this.pinEditable) {
      this.pinEditable = L.marker(destino, { icon: this.icono(true), draggable: true, autoPan: true }).addTo(mapa);
      this.pinEditable.on('dragend', () => this.moverPin(this.pinEditable!.getLatLng(), false));
    } else if (this.pinEditable.getLatLng().distanceTo(destino) < 1) {
      // El cambio vino del propio mapa (click o arrastre): no recentrar.
      return;
    } else {
      this.pinEditable.setLatLng(destino);
    }
    if (centrar) mapa.setView(destino, Math.max(mapa.getZoom(), 15));
  }

  private moverPin(latlng: Leaflet.LatLng, mover: boolean) {
    const ubicacion = { lat: Number(latlng.lat.toFixed(6)), lng: Number(latlng.lng.toFixed(6)) };
    if (mover) this.pinEditable?.setLatLng(latlng);
    this.zona.run(() => this.ubicacionCambio.emit(ubicacion));
  }
}
