# Evidencia Green Code: frontend antes y después

## 1. Identificación

- Repositorio: `everywhere-travel/everywhereFrontend`.
- Fecha de medición: 29 de noviembre de 2026.
- `baseline/pre-green`: `a3da0cdfb17761d118f1e819b54bc0ccfed30ba8`.
- `feature/green-code`: código medido en `64c69dc2861cfb2faaba8a777bb556ad089b6a69`; la rama incorpora además este documento.
- Tags inmutables: `v1.0-pre-green` y `v1.1-green`. El segundo marca el código anterior al documento.
- PR de evidencia académica: NO fusionar. Estas ramas no se fusionan a `develop` ni a `main`.

## 2. Mediciones reales de TEST-1

Se usaron worktrees independientes y, en cada uno, `npm.cmd ci --legacy-peer-deps` y `npm.cmd run build -- --stats-json`. Ambas instalaciones y ambos builds terminaron con código de salida 0. Los worktrees se retiraron al terminar.

| Medición del build de producción | Antes | Después |
|---|---:|---:|
| Carga inicial (Raw size) | 1.83 MB | 685.40 kB |
| Transferencia estimada | 473.94 kB | 163.09 kB |
| Aviso de presupuesto inicial | Sí | No |
| Tiempo de generación informado | 83.376 s | 84.992 s |

Salida real resumida:

```text
Antes:   Initial total | 1.83 MB   | 473.94 kB
WARNING: bundle initial exceeded maximum budget. Budget 1.00 MB was not met by 827.31 kB with a total of 1.83 MB.
Después: Initial total | 685.40 kB | 163.09 kB
```

La transferencia es una estimación del compilador, no una medición de tráfico HTTP. Los tiempos no acreditan una mejora de compilación. La reducción de carga inicial no constituye una medición directa de energía ni emisiones. ECharts pasa a un chunk diferido de 1.14 MB (311.72 kB estimados): se pospone su descarga hasta que se necesita.

Ambas instalaciones reportaron 50 vulnerabilidades de dependencias (2 bajas, 13 moderadas, 32 altas y 3 críticas), avisos de obsolescencia y cuatro scripts de instalación bloqueados por la política local de npm. No se cambiaron dependencias. Los logs completos permanecen fuera del repositorio como `_fe_antes-build.txt` y `_fe_despues-build.txt`; no se versionan `stats-*.json`, `dist/` ni `node_modules/`.

## 3. Prácticas incorporadas en el cambio

Los fragmentos siguientes proceden de `git diff baseline/pre-green..feature/green-code -- <archivo>`. Los números de línea del estado posterior corresponden al código medido en `64c69dc`.

### 3.1. ECharts diferido

Archivo: `everywhere-frontend/src/app/app.config.ts`, antes líneas 7 y 23; después línea 22.

Antes:

```ts
import * as echarts from 'echarts';
    provideEchartsCore({ echarts })
```

Después:

```ts
    provideEchartsCore({ echarts: () => import('echarts') })
```

El import dinámico permite separar ECharts del paquete inicial y cargarlo cuando se solicita.

### 3.2. Importación exclusiva de tipos

Archivo: `everywhere-frontend/src/app/pages/estadistica/estadistica.component.ts`, línea 11 en ambos estados.

Antes:

```ts
import { EChartsOption } from 'echarts';
```

Después:

```ts
import type { EChartsOption } from 'echarts';
```

Se declara explícitamente que la dependencia se utiliza como tipo y no como importación de ejecución. El efecto cuantificado corresponde al cambio completo, sin atribuir una reducción aislada a esta línea.

### 3.3. Historial de seis mensajes

Archivo: `everywhere-frontend/src/app/shared/components/chatbot-widget/chatbot-widget.component.ts`, línea 76 en ambos estados.

Antes:

```ts
    const history = this.messages.map(m => ({ sender: m.sender, text: m.text }));
```

Después:

```ts
    const history = this.messages.slice(-6).map(m => ({ sender: m.sender, text: m.text }));
```

Se limita a seis mensajes el historial previo enviado con cada petición, reduciendo su crecimiento. El historial completo de la interfaz no se recorta con esta instrucción.

### 3.4. Construcción multietapa e imagen Nginx Alpine

Archivo: `Dockerfile` de la raíz, nuevo en este diff; después líneas 4–17 y 22–28.

Antes: el `Dockerfile` de la raíz no existía (`/dev/null` en el diff), por lo que no hay un fragmento anterior de ese archivo. Ya existía `everywhere-frontend/Dockerfile` con Nginx Alpine y copia de una compilación externa; Alpine no se presenta como una novedad del cambio.

Después (extracto de líneas seleccionadas, 8 líneas):

```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY everywhere-frontend/package*.json ./
RUN npm ci --legacy-peer-deps
COPY everywhere-frontend/ ./
RUN npm run build
FROM nginx:alpine
COPY --from=build /app/dist/everywhere-frontend/browser /usr/share/nginx/html
```

La imagen final recibe los archivos compilados y no incorpora la etapa Node de construcción. TEST-1 compiló Angular; no construyó ni midió imágenes Docker, por lo que no se atribuye una reducción medida de su tamaño.

## 4. Prácticas ya presentes en la línea base

26 rutas con carga diferida (loadComponent) que apuntan a 25 componentes distintos; detalle-cotizacion se reutiliza en dos rutas. Son `quotes/crear` y `quotes/detalle/:id`. La cifra se verificó sobre `baseline/pre-green`, contando declaraciones y destinos únicos, y sustituye la cifra de 27 del plan con autorización del usuario.

| Práctica previa | Archivo | Commit histórico identificado con `git log -S` |
|---|---|---|
| Carga diferida de rutas; ampliada en commits posteriores | `everywhere-frontend/src/app/app.routes.ts` | `2db8360` (primera aparición de `loadComponent` en ese archivo) |
| Interceptor de caché | `everywhere-frontend/src/app/core/interceptos/cache.interceptor.ts` | `3dd2a5a` (`cacheInterceptor`) |
| Caché de estáticos con `expires 6M` | `everywhere-frontend/nginx.conf`, línea 14 | `08e8222` (`expires 6M`) |
| Espera antes de procesar cambios con `debounceTime` | `everywhere-frontend/src/app/pages/detalle-persona/detalle-persona.component.ts` | `7c14f10` (`debounceTime`) |

Estas prácticas se acreditan como existentes antes del Green Code; no se atribuyen al commit `64c69dc`. Los hashes se obtuvieron recorriendo únicamente la historia alcanzable desde `baseline/pre-green`.

## 5. Alcance y trazabilidad

El diff de código comprende nueve archivos, incluidas exclusiones de Docker/Git y ajustes de una prueba de recibos. Este documento describe las cuatro prácticas solicitadas, sin modificar código de negocio. TEST-1 acredita los builds de producción; no se ejecutaron pruebas funcionales ni mediciones energéticas adicionales.

## 6. Enlaces

- [PR #122 de evidencia académica](https://github.com/everywhere-travel/everywhereFrontend/pull/122), creado en borrador contra `baseline/pre-green`. NO fusionar.
- [Código antes: v1.0-pre-green](https://github.com/everywhere-travel/everywhereFrontend/tree/v1.0-pre-green).
- [Código después: v1.1-green](https://github.com/everywhere-travel/everywhereFrontend/tree/v1.1-green).
- [Comparación de código y evidencia](https://github.com/everywhere-travel/everywhereFrontend/compare/baseline/pre-green...feature/green-code).
