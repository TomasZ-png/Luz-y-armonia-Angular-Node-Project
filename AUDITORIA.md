# Auditoría Luz y Armonía — 28/11/2026

Revisión completa de `back/` (Express + Prisma + Mercado Pago) y `front/` (Angular). Ordenado por gravedad.
Referencias a archivos y líneas según el estado actual del working tree (rama `tomy-dev`, con cambios sin commitear).

---

## Estado al 06/12/2026 (rama `arreglos-seguridad-y-aromas`)

**Arreglado y probado** (59 pruebas de API contra una base de datos de prueba, todas OK; front revisado en el navegador):
- 1 a 6: rol al registrarse, JWT_SECRET obligatorio, middleware `isAdmin` en todas las rutas de admin, no se filtran hashes ni correos, subida de archivos segura (solo jpg/png/webp, 5 MB, nombre aleatorio, `nosniff`), logout real.
- 7, 8, 10, 11: webhook acepta `approved` desde CREADA/PENDIENTE/CANCELADA/EXPIRADA, `rejected` no cancela, sin stock → `PAGADA_SIN_STOCK`, sin doble descuento, cantidades validadas, compras en transacción, preferencia solo para el dueño.
- 9 (parcial): el webhook compara el monto pagado (si no coincide → `REVISAR_PAGO`) y la preferencia se rechaza si el precio cambió desde la compra.
- 12 (parcial): back usa `PORT`, `FRONTEND_URL`, `MP_WEBHOOK_URL`; retorno de MP a `/compra/procesar-comprar/:id`.
- 13 a 17 y 19: editar productos funciona, validaciones con `throw`, includes inválidos, requests colgadas, reseñas (1 por usuario, 1–5, promedio bien calculado), bugs del front.
- 18 (mitigado): no se puede borrar un aroma usado por alguna variante.
- Nuevo: **desactivar/reactivar productos y aromas** (estado `INACTIVO`; el público no los ve, la admin sí) y **selector de aroma** en la vista de producto (cambia precio, stock y la URL `?aroma=`).

**Pendiente:**
- Verificar la firma `x-signature` del webhook de Mercado Pago.
- `environment.ts` del front sigue apuntando a `localhost:3000` (falta el `environment.prod.ts` al deployar).
- `schema.prisma`: cambiar `onDelete: Cascade` del aroma por `Restrict` (requiere migración).
- Reseñas sin exigir compra previa.
- Rate limit en login y `helmet`.
- Bundle inicial de 720 kB (warning de budget).
- `db_lya.sql` con `admin@test.com`; tests automáticos en el repo.

---

## 🔴 CRÍTICO — seguridad (arreglar antes de poner online)

### 1. Cualquiera puede hacerse ADMIN al registrarse
`back/src/services/usuario.service.ts:21` → `repository/usuario.repository.ts:9` hace `prisma.usuario.create({ data: { ...data } })` con el `req.body` completo.
Un POST a `/api/usuario/registrarse` con `{"rol":"ADMIN","verificado":true,...}` crea un admin.
**Fix:** armar el objeto a mano: `{ nombre, apellido, correo, password: hash }`. Nunca hacer spread de `req.body` en Prisma.

### 2. El JWT se firma con `'secret-key'`
`.env` no tiene `JWT_SECRET`, así que `usuario.controller.ts:29` y `jwt.middleware.ts:23` usan el fallback `'secret-key'`. Cualquiera que conozca (o adivine) eso puede fabricar un token con `sub: 1` y entrar como cualquier usuario, incluido el admin.
**Fix:** agregar `JWT_SECRET` largo y aleatorio al `.env` y **quitar el fallback** (que el server no arranque si falta).

### 3. Las rutas de admin no tienen ninguna protección en el backend
`routes/productoRouter/producto.routes.ts` (`/agregar`, `/modificar/:id`) y `routes/aromaRouter/aroma.routes.ts` (`/agregar`, `/eliminar/:id`) no tienen middleware. Cualquiera, sin loguearse, puede crear/modificar productos, subir archivos y borrar aromas.
El `AdminGuard` de Angular es solo visual: se saltea editando `localStorage.USER.rol`.
**Fix:** crear un middleware `isAdmin` que lea el usuario de la DB (por `req.user.id`) y verifique `rol === 'ADMIN'`; aplicarlo a todas esas rutas. `isAuthenticated` existe pero no se usa en ningún lado.

### 4. Se filtran los hashes de contraseñas y correos
- `GET /api/resenia/:id` (público) → `resenia.repository.ts:14` hace `include: { Usuario: true }` → devuelve **email + hash de password de cada persona que dejó una reseña**.
- `GET /api/usuario/:id` (público, sin auth) → devuelve el usuario completo con hash. Se pueden enumerar todos los usuarios con un loop de ids.
- `login` y `registrarse` devuelven el usuario con el hash, y el front lo guarda en `localStorage`.
**Fix:** usar `select` con solo los campos públicos (`{ nombre: true }` en reseñas; `{ id, nombre, apellido, correo, rol }` en login). Proteger o eliminar `GET /usuario/:id`.

### 5. Subida de archivos → XSS / archivos maliciosos
`back/src/config/multer.ts`: el filtro confía en el `mimetype` que manda el cliente y conserva la extensión original. Se puede subir `x.html` declarando `image/png`, y queda servido en `http://localhost:3000/uploads/...` — el **mismo origen que la API**, así que ese HTML puede hacer requests autenticadas con la cookie de quien lo abra. Además no hay límite de tamaño (se puede llenar el disco). Combinado con el punto 3, lo puede hacer cualquiera.
**Fix:** whitelist de extensiones (`.jpg .jpeg .png .webp`) y generar la extensión según el mimetype, `limits: { fileSize: 5 * 1024 * 1024 }`, y servir `/uploads` con `X-Content-Type-Options: nosniff`.

### 6. Logout no cierra la sesión
`loginService.logout()` solo borra `localStorage`; la cookie `token` (7 días) sigue viva y el backend sigue autenticando. En una PC compartida, el siguiente usuario queda logueado como el anterior.
**Fix:** endpoint `POST /usuario/logout` que haga `res.clearCookie('token')`, y llamarlo desde el front.

---

## 🟠 ALTO — plata y stock (Mercado Pago)

### 7. Clientes que pagan y la compra no se marca como pagada
- **Pago rechazado y luego reintentado:** `webHook.service.ts:54` pone la compra en `CANCELADA` al primer `rejected`. Si la clienta reintenta con otra tarjeta en el mismo checkout y sale `approved`, `marcarCompraComoPagada` ve que no está en `PENDIENTE_PAGO` y **no hace nada** (`compra.service.ts:116`). Cobró pero el pedido figura cancelado.
- **Pagos en efectivo (Rapipago/Pago Fácil):** `expirarCompra` pasa a `EXPIRADA` a las 24 h. Si el pago se acredita después, se ignora igual.
- **Sin stock al aprobar:** si al llegar el pago no hay stock, se lanza error → webhook responde 500 → MP reintenta para siempre y la compra queda colgada aunque se cobró.
**Fix:** ante `approved` marcar como pagada desde cualquier estado no final (`CREADA`, `PENDIENTE_PAGO`, `CANCELADA`, `EXPIRADA`); no cancelar en `rejected` (dejarla pendiente); si falta stock, marcar `PAGADA_SIN_STOCK` para revisión manual y responder 200.

### 8. Doble descuento de stock con notificaciones duplicadas
MP manda la misma notificación varias veces (webhook + IPN). El chequeo de estado (`compra.service.ts:109-119`) está **fuera** de la transacción, así que dos requests simultáneas pasan ambas y descuentan stock dos veces.
**Fix:** dentro de la transacción, `updateMany({ where: { id, estado: { in: [...] } }, data: { estado: 'PAGADA' } })` y continuar solo si `count === 1`. Guardar también `paymentId` (hoy nunca se guarda).

### 9. No se verifica el monto pagado
El webhook no compara `payment.transaction_amount` con `compra.total`. Además, la preferencia usa el precio **actual** de la variante (`pago.service.ts:38`), no el de la compra: si se cambia el precio entre medio, se cobra otro monto.
**Fix:** guardar `precioUnitario` en `Producto_Compra` al crear la compra, usarlo en la preferencia y validar el monto en el webhook.

### 10. Validación de cantidades
- `comprarPorUnidad` y `agregarProductoAlCarrito` aceptan cantidades **negativas, decimales o strings** (`compra.controller.ts:59`, `carrito.service.ts:36`). Con negativo se baja la cantidad del carrito o se crea compra con total negativo.
- `carrito`: el `increment` no valida que la cantidad total en el carrito supere el stock.
- `comprarCarrito` no verifica stock ni corre en transacción; si falla a la mitad queda una compra a medias y el carrito sin vaciar.
- `comprarUnidad`: si la variante no existe → `TypeError` (`variante!.stock`).
**Fix:** `Number.isInteger(cantidad) && cantidad > 0` en todos lados; envolver `comprarCarrito` en `prisma.$transaction`.

### 11. `crearPreferencia` no verifica dueño
`POST /api/pagos/preferencia` acepta cualquier `id` de compra sin chequear que sea del usuario logueado (ni que esté logueado).

### 12. URLs hardcodeadas que se rompen al deployar
- `pago.service.ts:43-49`: `back_urls` a `localhost:4200/pago-exitoso|fallido|pendiente` — **esas rutas no existen en Angular** (caen en `**` → home), y `notification_url` apunta a un túnel ngrok fijo (se ignora `MP_WEBHOOK_URL`).
- `index.ts`: CORS solo a `localhost:4200`, puerto fijo 3000.
- `environment.ts`: API a `localhost:3000`.
**Fix:** todo por variables de entorno; crear las páginas de retorno del pago (o redirigir a `/compra/procesar-comprar/:id`).

---

## 🟡 MEDIO — cosas que rompen

### 13. Modificar productos está roto
- `producto.controller.ts:90`: `variantes` llega como **string JSON** (el form hace `JSON.stringify`) pero no se parsea (en `create` sí). El `for...of` itera caracteres → `idAroma` es `undefined` → el `findFirst` encuentra cualquier variante → tira "Ya existe una variante con el mismo aroma". **Ningún producto con variantes se puede editar.**
- Lo mismo con `variantesEliminadas` y `premium` (llega `"true"`/`"false"` string → Prisma rechaza).
- Con el cambio sin commitear (`if(!files?.length) return 400`), ahora **no se puede editar un producto sin subir una imagen nueva**.
- Las imágenes se borran del disco **antes** de validar y fuera de la transacción: si el update falla, se pierden igual. Y `imagenesEliminadas` / `variantesEliminadas` / `variante.id` no se filtran por `idProducto` (se pueden borrar/editar cosas de otro producto).

### 14. Crear producto: validaciones que no validan
`producto.service.ts:43-49`: `return new Error(...)` en vez de `throw` → la transacción **commitea** el producto sin variantes y devuelve 201. Además `JSON.parse(variantes)` sin try y `stock`/`precio` llegan como string.

### 15. Prisma client desincronizado / includes inválidos
`npx tsc` falla con:
- `compra.repository.ts:24,63` → `Producto.include.Aroma` (Producto no tiene `Aroma` en el schema).
- `favorito.repository.ts:15` → `aroma: true` (mismo problema).
- `webhook.controller.ts:11` → `CompraService` con 3 argumentos (falta `varianteRepository`).
- `favorito.repository.ts:1` importa desde `node_modules/.prisma/client/index.d` (import roto).
Con el client generado del schema actual, **historial de compras, detalle de compra y favoritos tiran error en runtime**. Si hoy andan, es porque el client generado está viejo — al correr `prisma generate` se rompen. Correr `npx tsc --noEmit` antes de cada commit.

### 16. Requests que quedan colgadas
`compra.controller.ts:28-41` (`getCompraById`): `if(!compra) return;` y `catch {}` vacío → si la compra no existe, el cliente **nunca recibe respuesta**.
`resenia.controller.ts:16`: si no está logueado responde 400 pero **no hace `return`** y sigue → error "headers already sent".

### 17. Reseñas
- El primer review cuenta doble (`resenia.service.ts:22-30`: incrementa `cantidadResenias` en el `if` y otra vez abajo).
- Cualquiera puede reseñar cualquier producto infinitas veces, sin haberlo comprado.
- `calificacion` llega como string → falla Prisma `Int`.

### 18. Borrar un aroma borra variantes de productos
`schema.prisma`: `VarianteProducto.Aroma` tiene `onDelete: Cascade`. Borrar "Vainilla" elimina todas las variantes vainilla de todos los productos (o falla con FK si están en algún carrito/compra). Usar `Restrict` y bloquear el borrado si está en uso.

### 19. Front
- `vista-compra-component.ts:84`: el `else` muestra **"Pagado" en verde para estado `CREADA`** (compra recién creada, sin pagar).
- `admin.guard.ts:14`: si no hay usuario, el `createUrlTree` no se retorna → `user.rol` sobre `null` → crash.
- Signup guarda el usuario en sesión pero el backend no setea cookie → la UI se ve logueada y todas las llamadas dan 401.
- `localStorage.USER` puede quedar "logueado" con la cookie vencida (no hay `/me` para verificar).
- `productService.deleteProduct` llama a `/producto/eliminar/:id`, que no existe en el backend.
- `app.routes.server.ts`: `RenderMode.Prerender` en `**` incluye rutas con parámetros (`producto/:id`, `buscar/:value`) sin `getPrerenderParams`; revisar que el build SSR no falle.

---

## 🟢 BAJO / higiene

- Muchos `console.log` con datos sensibles: el token JWT de cada request (`jwt.middleware.ts:21`), el prefijo del token de MP (`pago.service.ts:8`), compras completas. Sacarlos en producción.
- `compra.routes.ts:9`: `res.render('error')` sin view engine → siempre 500.
- Login dice "No existe registros con el correo" vs "La contraseña no coincide" → permite enumerar emails. Usar un mensaje genérico.
- Sin rate-limit en login (fuerza bruta) — `express-rate-limit`.
- Sin `helmet`, sin validación de body (zod/express-validator), sin límite de tamaño de JSON.
- Sin política de contraseña mínima en el registro; no se valida formato de email.
- Errores devuelven `error.meta` / mensajes internos de Prisma al cliente.
- `back/dist/` está commiteado y desactualizado (le faltan compras, pagos, reseñas). Agregarlo al `.gitignore`.
- `back/uploads/` estaba en git (94 archivos); el working tree los tiene borrados. Agregar `uploads/` al `.gitignore` y hacer backup de las fotos reales fuera del repo.
- `db_lya.sql` (repo en GitHub) trae un admin `admin@test.com` con hash: no usar esa contraseña en producción.
- `getCompras` hace N+1 consultas y devuelve el estado viejo (expira después de leer).
- La `estadoProducto` no se calcula al crear el producto (queda `DISPONIBLE` aunque todo el stock sea 0).
- Sin tests.

✅ Verificado: el `MP_ACCESS_TOKEN` y `.env` **nunca** se commitearon. La public key de MP en el front es pública por diseño.

---

## Orden sugerido

1. Puntos 1, 2, 3, 4 (una tarde de trabajo; sin esto, no publicar).
2. Puntos 5, 6, 7, 8 (la plata de los clientes).
3. Punto 13 y 15 (hoy no se pueden editar productos y hay rutas que van a romper).
4. El resto.
