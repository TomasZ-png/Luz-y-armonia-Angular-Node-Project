import { Component, inject, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { FeriaService } from '../../../api/services/feriaService/feria.service';
import { FechaFeria, Feria, FeriaDatos, fechaLarga } from '../feria.interface';
import { MapaComponent, Ubicacion } from '../mapa/mapa';

interface ResultadoDireccion {
  display_name: string;
  lat: string;
  lon: string;
}

/** Estado del formulario para agregar o editar una fecha de una feria. */
interface FormFecha {
  editando: FechaFeria | null;
  fecha: string;
  horario: string;
  nota: string;
  error: string;
  guardando: boolean;
}

/**
 * Administración de ferias: crear, editar, pausar, eliminar y cargar sus próximas fechas.
 */
@Component({
  selector: 'app-administrar-ferias',
  imports: [FormsModule, RouterLink, ToastModule, ConfirmDialogModule, MapaComponent],
  providers: [MessageService, ConfirmationService],
  templateUrl: './administrar-ferias.html',
  styleUrl: './administrar-ferias.css',
})
export class AdministrarFerias implements OnInit {

  private feriaService = inject(FeriaService);
  private http = inject(HttpClient);
  private mensajes = inject(MessageService);
  private confirmacion = inject(ConfirmationService);

  readonly fechaLarga = fechaLarga;

  ferias: Feria[] = [];
  cargando = true;

  // ---------- Formulario de feria ----------
  formularioAbierto = false;
  editando: Feria | null = null;
  datos: FeriaDatos = this.datosVacios();
  ubicacion: Ubicacion | null = null;
  guardando = false;
  error = '';

  // Buscador de direcciones
  buscandoDireccion = false;
  resultados: ResultadoDireccion[] = [];
  avisoBusqueda = '';

  // ---------- Fechas ----------
  /** Formularios de fecha abiertos, por id de feria. */
  formFechas: Record<number, FormFecha> = {};

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.feriaService.getTodas().subscribe({
      next: ferias => {
        this.ferias = ferias;
        this.cargando = false;
      },
      error: () => {
        this.cargando = false;
        this.avisar('error', 'No se pudieron cargar las ferias.');
      },
    });
  }

  private datosVacios(): FeriaDatos {
    return {
      nombre: '', descripcion: '', direccion: '', localidad: '', diasHabituales: '', horario: '',
      latitud: 0, longitud: 0, instagram: '', enlace: '',
    };
  }

  // ---------- Crear / editar feria ----------

  nueva(): void {
    this.editando = null;
    this.datos = this.datosVacios();
    this.ubicacion = null;
    this.abrirFormulario();
  }

  editar(feria: Feria): void {
    this.editando = feria;
    this.datos = {
      nombre: feria.nombre,
      descripcion: feria.descripcion ?? '',
      direccion: feria.direccion,
      localidad: feria.localidad ?? '',
      diasHabituales: feria.diasHabituales ?? '',
      horario: feria.horario ?? '',
      latitud: feria.latitud,
      longitud: feria.longitud,
      instagram: feria.instagram ?? '',
      enlace: feria.enlace ?? '',
    };
    this.ubicacion = { lat: feria.latitud, lng: feria.longitud };
    this.abrirFormulario();
  }

  private abrirFormulario(): void {
    this.error = '';
    this.resultados = [];
    this.avisoBusqueda = '';
    this.formularioAbierto = true;
    setTimeout(() => document.getElementById('form-feria')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  cerrarFormulario(): void {
    this.formularioAbierto = false;
    this.editando = null;
  }

  /** Busca la dirección escrita en OpenStreetMap (Nominatim, gratis) y propone resultados. */
  buscarDireccion(): void {
    const consulta = [this.datos.direccion, this.datos.localidad].map(t => t?.trim()).filter(Boolean).join(', ');
    if (!consulta) {
      this.avisoBusqueda = 'Escribí la dirección (y si podés, la localidad) para buscarla.';
      return;
    }
    this.buscandoDireccion = true;
    this.avisoBusqueda = '';
    this.resultados = [];
    this.http.get<ResultadoDireccion[]>('https://nominatim.openstreetmap.org/search', {
      params: { q: consulta, format: 'jsonv2', limit: 5, countrycodes: 'ar', 'accept-language': 'es' },
    }).subscribe({
      next: resultados => {
        this.buscandoDireccion = false;
        if (!resultados.length) {
          this.avisoBusqueda = 'No encontramos esa dirección. Probá escribiéndola distinto o marcá el lugar tocando el mapa.';
        } else if (resultados.length === 1) {
          this.usarResultado(resultados[0]);
        } else {
          this.resultados = resultados;
        }
      },
      error: () => {
        this.buscandoDireccion = false;
        this.avisoBusqueda = 'No se pudo buscar la dirección. Marcá el lugar tocando el mapa.';
      },
    });
  }

  usarResultado(resultado: ResultadoDireccion): void {
    this.ubicacion = { lat: Number(resultado.lat), lng: Number(resultado.lon) };
    this.resultados = [];
    this.avisoBusqueda = 'Listo. Si el pin no quedó justo en el lugar, arrastralo o tocá el mapa.';
  }

  cambiarUbicacion(ubicacion: Ubicacion): void {
    this.ubicacion = ubicacion;
  }

  guardar(): void {
    this.error = '';
    if (!this.datos.nombre.trim() || !this.datos.direccion.trim()) {
      this.error = 'Completá el nombre y la dirección de la feria.';
      return;
    }
    if (!this.ubicacion) {
      this.error = 'Marcá la ubicación de la feria en el mapa (buscá la dirección o tocá el mapa).';
      return;
    }

    const datos: FeriaDatos = { ...this.datos, latitud: this.ubicacion.lat, longitud: this.ubicacion.lng };
    const pedido = this.editando
      ? this.feriaService.modificar(this.editando.id, datos)
      : this.feriaService.crear(datos);

    this.guardando = true;
    pedido.subscribe({
      next: () => {
        this.guardando = false;
        this.avisar('success', this.editando ? 'Feria actualizada.' : 'Feria creada. Ahora cargale las próximas fechas.');
        this.cerrarFormulario();
        this.cargar();
      },
      error: err => {
        this.guardando = false;
        this.error = err?.error?.message || 'No se pudo guardar la feria.';
      },
    });
  }

  // ---------- Pausar / eliminar ----------

  cambiarEstado(feria: Feria): void {
    this.feriaService.cambiarEstado(feria.id, !feria.activo).subscribe({
      next: () => {
        feria.activo = !feria.activo;
        this.avisar('success', feria.activo ? 'La feria se muestra en la tienda.' : 'Feria pausada: ya no se muestra.');
      },
      error: err => this.avisar('error', err?.error?.message || 'No se pudo cambiar el estado.'),
    });
  }

  eliminar(feria: Feria): void {
    this.confirmacion.confirm({
      header: 'Eliminar feria',
      message: `¿Eliminar "${feria.nombre}" y todas sus fechas? Esto no se puede deshacer. Si solo querés ocultarla por un tiempo, usá "Pausar".`,
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text',
      accept: () => {
        this.feriaService.eliminar(feria.id).subscribe({
          next: () => {
            this.ferias = this.ferias.filter(f => f.id !== feria.id);
            if (this.editando?.id === feria.id) this.cerrarFormulario();
            this.avisar('success', 'Feria eliminada.');
          },
          error: err => this.avisar('error', err?.error?.message || 'No se pudo eliminar.'),
        });
      },
    });
  }

  // ---------- Fechas ----------

  /** "Hoy" en Argentina como "YYYY-MM-DD" (para el mínimo del calendario y marcar fechas pasadas). */
  get hoy(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
  }

  esPasada(fecha: FechaFeria): boolean {
    return fecha.fecha.slice(0, 10) < this.hoy;
  }

  proximas(feria: Feria): FechaFeria[] {
    return feria.fechas.filter(f => !this.esPasada(f));
  }

  pasadas(feria: Feria): FechaFeria[] {
    return feria.fechas.filter(f => this.esPasada(f));
  }

  abrirFecha(feria: Feria, fecha?: FechaFeria): void {
    this.formFechas[feria.id] = {
      editando: fecha ?? null,
      fecha: fecha ? fecha.fecha.slice(0, 10) : '',
      horario: fecha?.horario ?? '',
      nota: fecha?.nota ?? '',
      error: '',
      guardando: false,
    };
  }

  cerrarFecha(feria: Feria): void {
    delete this.formFechas[feria.id];
  }

  guardarFecha(feria: Feria): void {
    const form = this.formFechas[feria.id];
    if (!form) return;
    form.error = '';
    if (!form.fecha) {
      form.error = 'Elegí el día.';
      return;
    }
    const datos = { fecha: form.fecha, horario: form.horario || null, nota: form.nota || null };
    const pedido = form.editando
      ? this.feriaService.modificarFecha(form.editando.id, datos)
      : this.feriaService.agregarFecha(feria.id, datos);

    form.guardando = true;
    pedido.subscribe({
      next: guardada => {
        const resto = feria.fechas.filter(f => f.id !== guardada.id);
        feria.fechas = [...resto, guardada].sort((a, b) => a.fecha.localeCompare(b.fecha));
        // Después de agregar, se deja abierto para cargar la siguiente fecha rápido.
        if (form.editando) {
          this.cerrarFecha(feria);
        } else {
          this.abrirFecha(feria);
          this.formFechas[feria.id].horario = datos.horario ?? '';
        }
        this.avisar('success', 'Fecha guardada.');
      },
      error: err => {
        form.guardando = false;
        form.error = err?.error?.message || 'No se pudo guardar la fecha.';
      },
    });
  }

  eliminarFecha(feria: Feria, fecha: FechaFeria): void {
    this.feriaService.eliminarFecha(fecha.id).subscribe({
      next: () => {
        feria.fechas = feria.fechas.filter(f => f.id !== fecha.id);
        if (this.formFechas[feria.id]?.editando?.id === fecha.id) this.cerrarFecha(feria);
        this.avisar('success', 'Fecha eliminada.');
      },
      error: err => this.avisar('error', err?.error?.message || 'No se pudo eliminar la fecha.'),
    });
  }

  limpiarPasadas(feria: Feria): void {
    const pasadas = this.pasadas(feria);
    this.confirmacion.confirm({
      header: 'Borrar fechas pasadas',
      message: `¿Borrar las ${pasadas.length} fechas que ya pasaron de "${feria.nombre}"?`,
      acceptLabel: 'Borrar',
      rejectLabel: 'Cancelar',
      rejectButtonStyleClass: 'p-button-text',
      accept: () => pasadas.forEach(f => this.eliminarFecha(feria, f)),
    });
  }

  private avisar(severity: 'success' | 'error', detail: string): void {
    this.mensajes.add({ severity, summary: severity === 'success' ? 'Listo' : 'Error', detail, life: 3500 });
  }
}
