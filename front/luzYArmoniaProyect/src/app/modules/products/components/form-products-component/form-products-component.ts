import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators, FormsModule } from '@angular/forms';
import { ImagenProducto, Producto } from '../../interface/product.interface';
import { Aroma } from '../../interface/aroma.interface';
import { AromaService } from '../../../../api/services/aromaService/aroma.service';
import { TipoProducto } from '../../interface/tipoProducto.interface';
import { TipoProductoService } from '../../../../api/services/tipoProductoSerive/tipoProducto.service';
import { TitleCasePipe } from "@angular/common";
import { environment } from '../../../../../environments/environment';
import { Variante } from '../../interface/variante.interface';

@Component({
  selector: 'app-form-products-component',
  imports: [ReactiveFormsModule, FormsModule, TitleCasePipe],
  templateUrl: './form-products-component.html',
  styleUrl: './form-products-component.css',
})

export class FormProductsComponent implements OnInit, OnChanges{
  @Input() producto!: Producto;
  @Input() modo: 'crear' | 'editar' = 'crear';

  @Output() submitForm = new EventEmitter<FormData>();

  aromas: Aroma[] = [];
  tiposDeProductos: TipoProducto[] = [];
  private aromaService = inject(AromaService);
  private tipoProductoService = inject(TipoProductoService)
  private fb = inject(FormBuilder);
  mostrarTamanio:boolean = false;
  imagenesExistentes: ImagenProducto[] = [];
  imagenesSeleccionadas: File[] = [];
  imagenesParaMostrar: {url:string; esNueva:boolean; id?:number, file?:File}[] = [];
  imagenesEliminadas: number[] = [];
  private backImageUrl = `${environment.img_url}`;
  /** Aromas marcados en el formulario (cada uno será una variante con precio y stock). */
  variantes: Variante[] = [];
  /** Variantes que ya existían en el producto (modo editar). */
  private variantesOriginales: Variante[] = [];
  /** Ids de variantes existentes que se desmarcaron: el backend las desactiva (no las borra). */
  variantesEliminadas: number[] = [];
  errorVariantes = '';

  tieneAroma(idAroma: number){
    return this.variantes.some(v => v.idAroma === idAroma);
  }

  onAromaChange(event: any, aroma: Aroma){
    const original = this.variantesOriginales.find(v => v.idAroma === aroma.id);

    if(event.target.checked){
      if(original){
        // Se vuelve a marcar un aroma que ya tenía: se recupera con su id, precio y stock.
        this.variantesEliminadas = this.variantesEliminadas.filter(id => id !== original.id);
        this.variantes.push({ ...original });
      } else {
        this.variantes.push({ idAroma: aroma.id, precio: 0, stock: 0 });
      }
    } else {
      this.variantes = this.variantes.filter(v => v.idAroma !== aroma.id);
      if(original?.id){
        this.variantesEliminadas.push(original.id);
      }
    }
    this.errorVariantes = '';
  }

  get variantesInfo(){
    return this.variantes.map(v => ({
      variante: v,
      aroma: this.aromas.find(a => a.id === v.idAroma)
    }))
  }

  /** Lo llama el padre cuando el producto se creó bien. */
  reiniciar(){
    this.formProduct.reset({ premium: false });
    this.mostrarTamanio = false;
    this.variantes = [];
    this.variantesOriginales = [];
    this.variantesEliminadas = [];
    this.imagenesSeleccionadas = [];
    this.imagenesParaMostrar = [];
    this.imagenesEliminadas = [];
  }

  formProduct = this.fb.group({
    idTipoProducto: [null as Number | null, [Validators.required]],
    nombre: ['', [Validators.required]],
    miniDescripcion: ['', [Validators.required]],
    duracion: ['', [Validators.required]],
    material: ['', [Validators.required]],
    descripcion: ['', [Validators.required]],
    alto: [null as Number | null],
    ancho: [null as Number | null],
    mililitros: [null as Number | null],
    premium: [false, [Validators.required]],
  })

  ngOnInit(): void {
      this.aromaService.getAll().subscribe((data: Aroma[]) => {
        this.aromas = data;
      })

      this.tipoProductoService.getAll().subscribe((data: TipoProducto[]) => {
        this.tiposDeProductos = data;
        // Aplicar tipo de producto si ya estamos en modo edición y hay un producto cargado
        this.aplicarTipoProductoEnFormulario();
      })

      this.formProduct.get('idTipoProducto')?.valueChanges.subscribe(id => {
        if(!id) return;

        const idNumber = Number(id);
        const tipoProductoElegido = this.tiposDeProductos.find(tp => tp.id === idNumber);

        if(!tipoProductoElegido) return;

        if(tipoProductoElegido.tipo === 'VELA'){
          this.activarTamanio();
          this.mostrarTamanio = true;
        } else {
          this.activarMililitros();
          this.mostrarTamanio = false;
        }
      })
  }

  ngOnChanges(changes: SimpleChanges): void {
      if(changes['producto'] && this.modo === 'editar' && this.producto){
          this.formProduct.patchValue({
            nombre: this.producto.nombre,
            descripcion: this.producto.descripcion,
            alto: this.producto.alto,
            miniDescripcion: this.producto.miniDescripcion,
            duracion: this.producto.duracion,
            material: this.producto.material,
            ancho: this.producto.ancho,
            mililitros: this.producto.mililitros,
            premium: this.producto.premium,
            idTipoProducto: this.producto.idTipoProducto
          })

          // Aromas que ya tiene el producto (los desactivados aparecen desmarcados).
          this.variantesOriginales = (this.producto.VarianteProducto ?? [])
            .filter(v => v.estado !== 'INACTIVO')
            .map(v => ({ id: v.id, idAroma: v.idAroma, precio: v.precio, stock: v.stock }));
          this.variantes = this.variantesOriginales.map(v => ({ ...v }));
          this.variantesEliminadas = [];
          this.imagenesSeleccionadas = [];
          this.imagenesEliminadas = [];
          this.imagenesParaMostrar = [];

          if(this.producto.ImagenProducto){
            this.imagenesExistentes = this.producto.ImagenProducto;

            this.imagenesParaMostrar = this.producto.ImagenProducto.map(
              img => ({
                id: img.id,
                url: `${this.backImageUrl}${img.url}`,
                esNueva: false
              })
            );

            // Asegurar que al cargar el producto en edición se ajusten los validators
            this.aplicarTipoProductoEnFormulario();
          }
        }
  }

  aplicarTipoProductoEnFormulario(){
    const idControl = this.formProduct.get('idTipoProducto')?.value ?? this.producto?.idTipoProducto;
    if(!idControl) return;

    const idNumber = Number(idControl);
    const tipoProductoElegido = this.tiposDeProductos.find(tp => tp.id === idNumber)

    if(!tipoProductoElegido) return;

    if(tipoProductoElegido.tipo === 'VELA'){
      this.activarTamanio();
      this.mostrarTamanio = true;
    } else {
      this.activarMililitros();
      this.mostrarTamanio = false;
    }
  }

  sendProduct(){
    if(this.formProduct.invalid){
      this.formProduct.markAllAsTouched();
      return;
    }

    if(this.variantes.length === 0){
      this.errorVariantes = 'Seleccioná al menos un aroma.';
      return;
    }

    const varianteInvalida = this.variantes.find(v =>
      !(Number(v.precio) > 0) || !Number.isInteger(Number(v.stock)) || Number(v.stock) < 0
    );

    if(varianteInvalida){
      const nombre = this.aromas.find(a => a.id === varianteInvalida.idAroma)?.aroma ?? '';
      this.errorVariantes = `Revisá ${nombre}: el precio debe ser mayor a 0 y el stock un número entero (0 o más).`;
      return;
    }

    this.errorVariantes = '';

    const formData = new FormData();
    const formValue = this.formProduct.value;

    Object.entries(formValue).forEach(([key, value]) => {
      if(value !== null && value !== undefined){
        formData.append(key, String(value));
      }
    });

    this.imagenesSeleccionadas.forEach(img => {
      formData.append('imagenes', img);
    })

    this.imagenesEliminadas.forEach(id => {
      formData.append('imagenesEliminadas[]', id.toString());
    })

    formData.append(
      'variantes',
      JSON.stringify(this.variantes.map(v => ({
        id: v.id,
        idAroma: v.idAroma,
        precio: Number(v.precio),
        stock: Number(v.stock)
      })))
    );

    formData.append('variantesEliminadas', JSON.stringify(this.variantesEliminadas));

    // El formulario se limpia recién cuando el padre confirma que se guardó (reiniciar()).
    this.submitForm.emit(formData);
  }

  activarTamanio(){
    this.formProduct.get('alto')?.setValidators([Validators.required]);
    this.formProduct.get('ancho')?.setValidators([Validators.required]);
    this.formProduct.get('mililitros')?.clearValidators();

    this.formProduct.get('mililitros')?.reset(null);
    this.actualizarValidaciones();
  }

  activarMililitros(){
    this.formProduct.get('mililitros')?.setValidators([Validators.required]);
    this.formProduct.get('alto')?.clearValidators();
    this.formProduct.get('ancho')?.clearValidators();

    this.formProduct.get('alto')?.reset(null);
    this.formProduct.get('ancho')?.reset(null);

    this.actualizarValidaciones();
  }

  actualizarValidaciones(){
    this.formProduct.get('alto')?.updateValueAndValidity();
    this.formProduct.get('ancho')?.updateValueAndValidity();
    this.formProduct.get('mililitros')?.updateValueAndValidity();
  }

  isInvalid(controlFormName:string){
    const control = this.formProduct.get(controlFormName);
    return !!(control && control?.touched && control.invalid);
  }

  onImagesSelected(event: Event){
    const input = event.target as HTMLInputElement;
    if(!input.files) return;

    const nuevasImagenes = Array.from(input.files);

    const nuevasUrls = nuevasImagenes.map(file => ({
      url: URL.createObjectURL(file),
      esNueva: true,
      file
    }));

    this.imagenesParaMostrar.push(...nuevasUrls);
    this.imagenesSeleccionadas.push(...nuevasImagenes);

    input.value = '';
  }

  eliminarImagen(index:number){
    const img = this.imagenesParaMostrar[index];

    if(!img.esNueva && img.id){
      this.imagenesEliminadas.push(img.id);
      // this.imagenesExistentes =
      //   this.imagenesExistentes.filter(i => i.id !== img.id);
    }

    if(img.esNueva && img.file){
      const idx = this.imagenesSeleccionadas.indexOf(img.file);
      if (idx !== -1) this.imagenesSeleccionadas.splice(idx, 1);
    }
    this.imagenesParaMostrar.splice(index, 1);
  }
}
