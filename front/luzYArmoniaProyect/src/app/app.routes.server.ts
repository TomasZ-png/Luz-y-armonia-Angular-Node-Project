import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  {
    // Páginas de texto fijo: se pueden generar de antemano.
    path: 'informacion/**',
    renderMode: RenderMode.Prerender
  },
  {
    // El resto depende de la sesión (cookie / localStorage) y de datos de la API:
    // se renderiza en el navegador. Antes "Prerender" en todo hacía fallar el build
    // con las rutas que tienen parámetros (producto/:id, buscar/:value, etc.).
    path: '**',
    renderMode: RenderMode.Client
  }
];
