import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { provideHttpClient } from '@angular/common/http';
import Aura from '@primeng/themes/aura';
import { definePreset } from '@primeuix/themes';
import { providePrimeNG } from 'primeng/config';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

/**
 * Tema de PrimeNG con los colores de la marca (ver variables en styles.css):
 * el color "primario" de botones, checks, focos, etc. pasa a ser el rosa de Luz y Armonía.
 */
const LuzYArmoniaTema = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#FFF4F6',
      100: '#FBE4EA',
      200: '#F6CCD8',
      300: '#F3B6C8',
      400: '#DB8CA6',
      500: '#C46A8A',
      600: '#A9546F',
      700: '#8F4560',
      800: '#743850',
      900: '#5C2D40',
      950: '#3E1E2B',
    },
  },
  components: {
    // Estrellas doradas (no del rosa primario).
    rating: {
      icon: {
        color: '#E9DCCD',
        activeColor: '#D9A441',
        hoverColor: '#C08E2E',
      },
    },
  },
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Al cambiar de página, volver arriba de todo.
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideHttpClient(),
    provideAnimationsAsync(),
    providePrimeNG({
      theme: {
        preset: LuzYArmoniaTema,
        options: {
          darkModeSelector: false, // Desactiva el modo oscuro
          cssLayer: false
        }
      }
    }),
  ]
};
