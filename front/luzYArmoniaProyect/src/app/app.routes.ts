import { Routes } from '@angular/router';
import { HomeComponent } from './public/home/home-component';
import { AuthGuard } from './api/guards/autentication.guard';
import { NoAuthGuard } from './api/guards/noAutentication.guard';
import { AdminGuard } from './api/guards/admin.guard';
import { MiCarritoComponent } from './modules/carrito/components/mi-carrito-component/mi-carrito-component';
import { FavoritoComponent } from './modules/favoritos/components/favorito-component/favorito-component';
import { CompraComponent } from './modules/compra/components/compra-component/compra-component';
import { BuscarComponent } from './modules/buscar-producto/components/buscar-component';
import { ProductoBuscadoComponent } from './modules/buscar-producto/components/producto-buscado/producto-buscado-component/producto-buscado-component';
import { ErrorComponent } from './modules/error-component/error-component';


export const routes: Routes = [

  {
    path: 'home',
    component: HomeComponent
  },
  {
    path: 'login',
    canActivate: [NoAuthGuard],
    loadChildren: () => import('./modules/login/components/login.routes').then(e=>e.loginRoutes)
  },
  {
    path: 'carrito',
    canActivate: [AuthGuard],
    component: MiCarritoComponent
  },
  {
    path: 'favoritos',
    canActivate: [AuthGuard],
    component: FavoritoComponent
  },
  {
    path: 'compra',
    canActivate: [AuthGuard],
    loadChildren: () => import('./modules/compra/components/compra.routes').then(c=>c.compraRoutes)
  },
  {
    path: 'producto',
    loadChildren: () => import('./modules/products/components/product.routes').then(p=>p.productRoutes)
  },
  {
    path: 'aroma',
    loadChildren: () => import('./modules/products/components/aroma.routes').then(a=>a.aromaRoutes)
  },
  {
    // Ferias donde se puede encontrar a la marca (público)
    path: 'ferias',
    loadComponent: () => import('./modules/ferias/ferias-component/ferias-component').then(c => c.FeriasComponent)
  },
  {
    // Cargar y administrar ferias y fechas (solo la admin)
    path: 'ferias/administrar',
    canActivate: [AdminGuard],
    loadComponent: () => import('./modules/ferias/administrar-ferias/administrar-ferias').then(c => c.AdministrarFerias)
  },
  {
    // Imágenes promocionales del inicio (solo la admin)
    path: 'promociones',
    canActivate: [AdminGuard],
    loadComponent: () => import('./modules/promociones/promociones').then(p => p.Promociones)
  },
  {
    // Pedidos y envíos (solo la admin)
    path: 'pedidos',
    canActivate: [AdminGuard],
    loadComponent: () => import('./modules/pedidos/pedidos').then(m => m.PedidosComponent)
  },
  {
    // Subir precios y editar stock en bloque (solo la admin)
    path: 'inventario',
    canActivate: [AdminGuard],
    loadComponent: () => import('./modules/inventario/inventario').then(m => m.InventarioComponent)
  },
  {
    // Métricas del negocio (solo la admin)
    path: 'metricas',
    canActivate: [AdminGuard],
    loadComponent: () => import('./modules/metricas/metricas').then(m => m.MetricasComponent)
  },
  {
    path: 'buscar/:value',
    component: ProductoBuscadoComponent
  },
  {
    path: 'informacion',
    loadChildren: () => import('./modules/footer-information/components/footer-information.routes').then(fi=>fi.footer_information_routes)
  },
  {
    path: 'error',
    component: ErrorComponent
  },
  {
    path: '**',
    redirectTo: 'home'
  }

];
