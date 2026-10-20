# Viabilidad: Facturación Electrónica ARCA (ex AFIP) en ArgenStock

## Contexto

LAN Soluciones Tecnológicas quiere que ArgenStock emita facturas electrónicas legalmente válidas ante ARCA (ex AFIP) directamente desde el gestor, sin pagar un intermediario tipo AFIP SDK. Como posible base se evaluó el repo open source [`facturajs`](https://github.com/emilioastarita/facturajs) (Emilio Astarita), que envuelve los webservices SOAP de ARCA (WSAA + WSFEv1) en Node/TypeScript. El PDF adjunto por el usuario (instructivo de WSASS) es justamente el primer trámite real que hay que hacer: dar de alta un certificado de **testing/homologación** con Clave Fiscal antes de poder probar nada.

Esto es una integración nueva de cero — hoy ArgenStock **no tiene ningún dato fiscal** en su modelo (se confirmó explorando `schema.ts`): el CUIT del comercio está *hardcodeado como texto* en las vistas de impresión, `customers` no distingue DNI/CUIT ni condición frente al IVA, `sales` no tiene tipo de comprobante/CAE/numeración fiscal, y no existe ningún campo de tasa de IVA en `products`/`devices`. El objetivo de este plan es dar un veredicto honesto de viabilidad y una hoja de ruta, no escribir código todavía.

## Veredicto

**Es viable, y evitar pagar un servicio de terceros es una decisión legítima y correcta** — WSFEv1 (el webservice de ARCA) es gratuito, y ARCA emite los certificados digitales sin cargo. El costo de "AFIP SDK" es por comodidad de abstracción, no un peaje legal obligatorio.

**`facturajs` resultó mejor mantenida de lo que indicaba la metadata de npm/Snyk.** La primera pasada (basada en Snyk) decía "inactive", 1 mantenedor, última release hace 9 meses — eso estaba **desactualizado**. Clonando el repo real (`sistema_facturacion_arca/facturajs`) y mirando `git log` directamente:
- Último commit **24/07/2026** (~3 meses antes de hoy), 60 commits, 4 contribuidores.
- CI seria: GitHub Actions pinneadas a SHA (no a tags), `--ignore-scripts` en el install, política `minimumReleaseAge` en pnpm (bloquea dependencias recién publicadas, defensa real contra supply-chain), matriz de test Node 22/24 + build en el piso mínimo declarado (20.19), `pnpm audit --audit-level high`.
- Es MIT, 100% JS/TS puro (sin bindings nativos: `soap`, `node-forge`, `xml2js`, `moment`), habla directo con `wswhomo.afip.gov.ar`/producción sin pasar por ningún servicio de un tercero.
- Leí el código real del módulo de firma WSAA (`src/util.ts::signMessage`, CMS/PKCS7 con `node-forge`, SHA-256, atributos autenticados estándar) y el cliente SOAP (`src/lib/AfipSoap.ts`): coincide con el protocolo documentado de WSAA, nada anómalo. El workaround de TLS legacy (`ciphers: 'DEFAULT@SECLEVEL=1'`) está acotado al agente HTTPS que habla con AFIP, no es un downgrade global.
- El único test (`unhandled-rejection.test.ts`) reproduce, contra un servidor AFIP simulado con TLS real, un bug concreto de la librería `soap` que pierde errores de transporte — el comentario del autor indica que esto pasa a diario en producción real, señal de que la librería efectivamente se usa en producción, no es solo un experimento.

**Recomendación concreta (revisada)**: dado que sí tiene mantenimiento activo y prácticas de seguridad serias, no hace falta forkearla "a ciegas por desconfianza" — alcanza con **pinnear la versión exacta + lockfile**, y auditar nosotros mismos cualquier actualización futura antes de un `pnpm update` (no dejarlo en auto-upgrade), dado que sigue siendo el componente que maneja la clave privada del cliente. Vendorizarla queda como opción si se quiere control total, no como requisito por desconfianza en el código.

**Alternativa considerada**: `@afipsdk/afip.js` (el paquete open source del mismo proveedor que ofrece el servicio pago) — no se pudo confirmar desde afuera si funciona 100% standalone (solo CSR + cert, sin cuenta/token de AfipSDK) o si empuja hacia su servicio en la nube; antes de descartar `facturajs`, vale la pena una lectura rápida de su código fuente (no solo el README) en la Fase 1 para decidir cuál vendorizar.

## Lo legal/regulatorio que condiciona el diseño (no es opcional)

1. **Alta en dos pasos, dos entornos separados**: certificado de *testing* vía **WSASS** (lo que describe el PDF adjunto: Clave Fiscal nivel 2+ de persona física, no delegable, "Administrador de Relaciones" → Adherir servicio → Servicios interactivos → WSASS) y, por separado, certificado de *producción* vía **"Administrador de Certificados Digitales"** + asociación del servicio en "Administrador de Relaciones de Clave Fiscal". Son trámites y certificados distintos — el de homologación no sirve para facturar de verdad.
2. **RG 5616/2024 — deadline real y cercano**: la obligación de informar la "condición frente al IVA" del receptor en cada pedido de CAE **ya existe desde abril 2025** (es parte del WSFEv1 vigente); lo que cambia el **1/12/2026** es que ARCA deja de tolerar el campo vacío/nulo y empieza a **rechazar** el CAE directamente. Hoy (16/10/2026) faltan ~6 semanas para esa fecha. Aplica a todos — incluidos monotributistas que emiten Factura C (no cambia su régimen, es solo un dato adicional del comprobante). Como ArgenStock no factura electrónicamente todavía, esto no es una migración urgente de algo que ya funciona; es simplemente que el campo nace **obligatorio desde el día 1** del modelo de datos, nunca opcional/nulo para un cliente que vaya a facturarse.
   - **Qué hay que hacer en concreto**: el valor no es texto libre, es un código numérico de la tabla oficial de parámetros de ARCA (responsable inscripto, monotributista, consumidor final, exento, no categorizado, etc.). WSFEv1 expone un método propio (`FEParamGetCondicionIvaReceptor`) para traer esos códigos vigentes — conviene consultarlo en vivo contra homologación/producción y cachearlo, en vez de hardcodear una tabla copiada de un blog de terceros (los códigos que circulan en notas no oficiales no deberían tomarse como definitivos). El campo en `customers` debe ser un selector restringido a esos códigos, no un input libre, y la UI de alta de cliente tiene que forzar su carga antes de poder facturar.
3. **RG 4892/2020 — QR obligatorio** en toda factura electrónica, codificando CUIT emisor, punto de venta, tipo/número de comprobante, importe, tipo/CAE de autorización, etc. Hay que generar y embeber esto en la impresión (librería tipo `qrcode`, liviana y bien mantenida).
4. **Tipo de comprobante según condición fiscal del emisor** (a confirmar con el cliente — quedó pendiente): Responsable Inscripto emite A (a otro RI) / B (consumidor final, monotributista, exento); Monotributista emite C a cualquiera. El modelo tiene que soportar esto como configuración, no algo hardcodeado.
5. **Discriminación de IVA**: WSFEv1 exige neto gravado + IVA por alícuota en cada comprobante tipo A. Hoy `products`/`devices` no tienen ningún campo de tasa de IVA — hay que definirlo con el contador del cliente (¿todo a 21%? ¿hay ítems exentos o a 10.5%?) antes de modelarlo; no es una decisión técnica.

## Huecos concretos en el modelo de datos actual

| Tabla | Falta hoy | Por qué importa |
|---|---|---|
| `customers` | tipo de documento (DNI/CUIT), condición frente al IVA, razón social separada de "nombre", domicilio | Obligatorio para pedir CAE (campo `DocTipo`/`DocNro`/condición IVA de WSFEv1), y bloqueante por RG 5616/2024 |
| `sales` | tipo de comprobante, punto de venta, número fiscal, CAE, vencimiento de CAE, estado (pendiente/emitido/error) | Hoy `saleNumber` es un identity interno, no un número fiscal válido |
| `products`/`devices` | tasa de IVA | WSFEv1 exige neto + IVA discriminado por alícuota |
| — | CUIT/razón social/domicilio del emisor | Hoy hardcodeado como texto en 3 vistas de impresión (`sales-print-view.tsx`, dos vistas de `device-intake`) y en `site-footer.tsx` — tiene que vivir en una tabla |

## Dónde y cómo engancharlo (patrones que ya existen en el repo, reusar)

- **Nueva feature**, siguiendo el patrón estándar (`src/features/<dominio>/{domain,repository,actions,store,ui}`) — algo como `src/features/billing/` (facturación) + una tabla de configuración fiscal separada, **no** reutilizar `appSettings` tal cual: `appSettings` se replica entera a Supabase en `publicarStock()` (`src/features/sync/actions/publish-stock.actions.ts`), y ahí no puede terminar ni el CUIT sensible de config ni, mucho menos, nada relacionado al certificado. Necesita su propia tabla excluida de la replicación (mismo criterio que ya se usa hoy para no replicar `users`/`sales`/`customers`/`auditLogs`).
- **Punto de enganche**: `createSaleAction` en `src/features/sale/actions/sale.actions.ts`, que ya corre todo dentro de `db.transaction(...)`. **No** pedir el CAE dentro de esa transacción (un timeout de ARCA bloquearía el POS). El patrón correcto ya existe en el propio repo: `deleteProductAction` (`src/features/product/actions/product.actions.ts`) hace la limpieza de Cloudinary **después** del commit, *best-effort*, con la doctrina explícita en el código: *"la base es la fuente de verdad, no se hace fallar la operación por un sistema externo."* Para AFIP es el mismo criterio: la venta se confirma igual aunque ARCA esté caído, y el CAE se pide después (con un estado `pendiente/emitido/error` + reintento manual/automático).
- **Secretos**: no hay hoy ningún patrón para archivos (`.pem`/`.key`) — el `docker-compose.yml` no monta volúmenes en el servicio `app`. Hay que agregar un volumen de solo lectura (`./certs:/app/certs:ro`) o pasar el contenido del certificado/clave como variable de entorno, nunca commitearlo. Node en el Dockerfile es `node:20-alpine` (`facturajs` pide `>=20.19.0` — como la tag `20-alpine` sigue el último patch de la serie 20.x, debería cumplirse, pero conviene verificarlo en el build).

## Fases propuestas

**Fase 0 — Confirmar con el cliente (bloqueante, no técnica)**
Condición fiscal (RI/monotributista), si ya factura electrónicamente por otro medio (controlador fiscal/facturador en línea — si ya tiene certificado de producción eso ahorra trámite), y con su contador: alícuotas de IVA aplicables a lo que vende.

**Fase 1 — Spike de homologación, aislado**
Trámite WSASS (el del PDF) con la Clave Fiscal de persona física del dueño, generar CSR/clave propia, probar `facturajs` (o el fork elegido) contra `wswhomo.afip.gov.ar` emitiendo una factura de prueba *fuera* del repo principal (script standalone), auditando en el proceso el módulo de firma WSAA. Esto no toca ArgenStock todavía — es validar la pieza más incierta antes de comprometerse a una arquitectura.

**Fase 2 — Modelo de datos + feature nueva**
Migraciones Drizzle: columnas en `customers` (tipo doc, condición IVA, razón social, domicilio) y `sales` (tipo comprobante, pto. venta, número fiscal, CAE, vencimiento, estado), tabla nueva de config fiscal (no replicada), y la definición de tasa de IVA en el catálogo. Nueva feature `features/billing` con el patrón habitual (`domain` Zod, `repository`, `actions`, `ui` para el panel admin de configuración/estado de CAE).

**Fase 3 — Integración best-effort en el flujo de venta**
Hook post-commit en `createSaleAction`, estado visible en `/ventas` (pendiente/emitido/error) y acción de reintento manual admin-only, siguiendo `verifyAuthOrAdmin` + `recordAuditLog` como todo el resto del repo.

**Fase 4 — QR + impresión fiscal**
Extender las vistas de impresión existentes (`sales-print-view.tsx`, que ya usa `html2canvas`+`jspdf`) para el formato legal real: CAE, vencimiento, QR (RG 4892), discriminación de IVA, datos del emisor desde la tabla nueva (no hardcodeados).

**Fase 5 — Producción**
Alta de certificado de producción (trámite distinto a WSASS), switch de `homo: true` → `false`, monitoreo de los primeros comprobantes reales.

## Testing

- Playwright ya cubre el flujo de ventas (`tests/ventas`) — se puede extender, pero las llamadas reales a ARCA (incluso en homologación) no deberían correr en cada test run: mockear el cliente AFIP en los tests de Playwright, y reservar las llamadas reales a homologación para un script/suite separado y manual.
- Ningún test de navegador se corre de forma proactiva por parte del agente — eso queda para validación manual cuando se implemente.

## Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| `facturajs` sin mantenimiento, posible bug no corregido | Vendorizar + tests propios contra homologación, no depender de releases upstream |
| Certificado/clave privada mal manejados | Volumen Docker dedicado, nunca en `appSettings` (se replica a Supabase), nunca commiteado |
| ARCA caído bloquea el POS | Patrón best-effort post-commit (ya usado en el repo para Cloudinary) |
| Deadline RG 5616/2024 (1/12/2026) | Campo condición-IVA obligatorio desde el día 1 del modelo, no como migración posterior |
| Tasas de IVA mal asignadas | Confirmar con contador antes de tocar schema de productos, no asumir 21% a ciegas |

## Verificación

- Fase 1 se valida con una factura de prueba real emitida y consultada (`FECompConsultar`) contra homologación, fuera del repo.
- Fases 2-4 se validan con `npm run build` (gestor completo, nunca `build:public` para esto — es código 100% del gestor, debe quedar fuera del sitio público) + flujo manual en `/ventas` creando una venta y viendo el estado de CAE.
- Antes de Fase 5, confirmar en Supabase que ninguna tabla/columna fiscal nueva quedó expuesta en la réplica pública (sección 2 de `CLAUDE.md`).

## Confirmado por el cliente

- **Condición fiscal: Responsable Inscripto** → factura A (a otros RI) / B (consumidor final, monotributista, exento).
- **Ya factura online** por otro medio hoy — probablemente ya tiene certificado de producción y Punto de Venta asignado; se confirma el detalle en la Fase 1.
- **Datos fiscales del emisor = los ya hardcodeados**: CUIT 20-31923402-1, razón social "LAN Soluciones Tecnológicas de Franco Bissio", domicilio "Avenida Guillermo Hudson 196, Rawson - Chubut". Ya cargados en el modelo (`billing_settings`, pendiente de seedear con estos valores reales vía la UI admin que falta construir).
- **Alícuotas de IVA: al menos 21% y 10.5%** (algunos productos). Resuelto con un campo `ivaRate` en `devices` (no en `products`) — el admin clasifica cada equipo desde `/categorias`, default 21%.

## Pendiente de confirmar con el cliente

1. **El titular tiene que hacer él mismo el trámite de WSASS** (el del PDF) con su propia Clave Fiscal de persona física, nivel 2 o superior — **no es delegable**. Sigue siendo el bloqueante real para la Fase 1.
2. Punto de Venta exacto habilitado para Web Services (si ya factura online, puede que ya tenga uno — o haya que dar de alta uno nuevo específico para facturación electrónica vía webservice).
3. Si hay más alícuotas además de 21%/10.5% (¿0% exento en algo? ¿27%?) — el campo ya soporta ambas por las dudas, pero conviene confirmarlo con el contador.

## Progreso de implementación (Fase 2, en curso)

- Schema (`src/lib/db/schema.ts`): tabla `billing_settings` (singleton, nunca replicada a Supabase), columnas fiscales en `customers`/`sales`, `devices.ivaRate`. Migraciones 0031-0033 generadas, aplicadas y verificadas contra la base real del entorno de desarrollo.
- Feature `src/features/billing/` (domain/repository/actions) lista, siguiendo el patrón de `settings`.
- Feature `device` extendida con la alícuota de IVA (schema, repository, UI — selector, columna, card).
- Falta: UI admin para cargar los datos de `billing_settings` (hoy solo tiene backend), y todo lo de Fase 1 (certificado) y Fase 3 en adelante.
