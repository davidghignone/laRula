# La-Rula

**Laboratorio de análisis histórico de ruleta europea.**

La-Rula es una aplicación web para registrar manualmente tiradas de una ruleta de 37 casilleros (0 a 36), explorar frecuencias y transiciones y evaluar hipótesis estadísticas mediante backtesting y simulaciones Monte Carlo. Está desarrollada con React, TypeScript, Tailwind CSS y Vite.

La aplicación funciona en el navegador, sin servidor ni base de datos externa. Los datos de cada usuario se conservan localmente.

**Versión actual:** 2.0.4

> La-Rula es una herramienta de registro, visualización y estudio estadístico. No predice el resultado de la próxima tirada ni demuestra una ventaja sobre el casino.

## Contenido

- [Instalación](#instalación)
- [Primeros pasos](#primeros-pasos)
- [Funcionalidades](#funcionalidades)
- [Cómo interpretar los indicadores](#cómo-interpretar-los-indicadores)
- [Datos y privacidad](#datos-y-privacidad)
- [Tecnologías y arquitectura](#tecnologías-y-arquitectura)
- [Pruebas](#pruebas)
- [Historial de versiones](#historial-de-versiones)
- [Próximos pasos](#próximos-pasos)

## Instalación

### Requisitos

- Git (para clonar el repositorio).
- Node.js 24 y npm. El desarrollo y las pruebas se han verificado con Node.js 24.
- Un navegador moderno.

### Ejecutar en local

1. Desde GitHub, abrir **Code → HTTPS** y copiar la URL del repositorio.
2. En una terminal, clonar el repositorio y entrar en la carpeta creada; sustituir la URL de ejemplo por la copiada:

   ```bash
   git clone URL_DEL_REPOSITORIO
   cd la-Rula
   ```

   También se puede descargar el código desde **Code → Download ZIP**, descomprimirlo y abrir su carpeta en la terminal.

3. Instalar las dependencias y levantar Vite:

   ```bash
   npm install
   npm run dev
   ```

4. Abrir la dirección que indique la terminal (habitualmente [http://localhost:5173](http://localhost:5173)).

Para acceder desde otro dispositivo de la misma red local:

```bash
npm run dev -- --host
```

Para generar y revisar la compilación de producción:

```bash
npm run build
npx vite preview
```

La compilación se genera en la carpeta `dist/`. El servidor de desarrollo y el de previsualización usan orígenes distintos si cambia el puerto; el almacenamiento local de un origen no aparece automáticamente en el otro.

## Primeros pasos

El historial inicial de la aplicación está vacío en la configuración de distribución. No es necesario descargar datos de terceros ni crear una cuenta.

1. Abrir **Cilindro y tapete**.
2. Elegir el sentido de la primera bola que se va a registrar: horario o antihorario.
3. Introducir el número observado (de 0 a 36) y pulsar Enter.
4. Repetir el proceso por cada tirada. El sentido siguiente se alterna automáticamente y también se puede seleccionar manualmente.
5. Si se desconoce el resultado de una tirada que efectivamente ocurrió, registrar **Tirada perdida**. Esto conserva su posición cronológica sin inventar un número.
6. Consultar las otras pestañas para estudiar los resultados acumulados.

Los datos se guardan automáticamente en el navegador. También se pueden importar y exportar copias en JSON.

## Funcionalidades

### 1. Cilindro y tapete

La pantalla principal reúne cuatro paneles:

- Cilindro europeo en SVG: respeta el orden físico de los 37 números.
- Tapete de apuestas: disposición tradicional de los números.
- Estadísticas e historial: indicadores descriptivos y lista de resultados recientes.
- Gráfico histórico: eje vertical de 0 a 36 y eje horizontal cronológico, con separación visual entre 1–18, 19–36 y el cero.

En escritorio, los separadores permiten ajustar el ancho de los paneles y la altura del gráfico. Cada panel se puede ampliar y restaurar. Las tarjetas de estadísticas se pliegan de forma independiente y el historial adapta la cantidad de filas a la altura disponible. Las preferencias se guardan localmente.

El gráfico ofrece ventanas de 50, 100, 200 tiradas o todo el historial; las posiciones sin resultado se representan como interrupciones y zonas ámbar, no como observaciones válidas.

| Interacción | Acción |
| --- | --- |
| Pasar el mouse por un número | Resalta las apariciones del mismo número en las vistas compatibles. |
| Clic izquierdo | Fija o libera el resaltado. |
| Clic derecho sobre una tirada del historial | Elimina el resultado conservando su posición como hueco. |
| Doble clic sobre una tirada del historial completo | Invierte el sentido registrado de esa tirada. |
| Abrir todo | Muestra el historial completo. |

### 2. Estadísticas

Distribución de los 37 números, frecuencias observadas, porcentajes y mapa de frecuencias del cilindro. Se puede elegir una ventana temporal (20, 50, 100, 200 o todo) y filtrar por sentido de giro.

La referencia uniforme es 1/37 por número; el denominador mostrado corresponde a la cantidad de resultados conocidos de la muestra seleccionada.

### 3. Transiciones

Matriz de 37 × 37: las filas representan el número de origen y las columnas el número que apareció inmediatamente después. Se puede consultar el conteo o la frecuencia relativa respecto del total de transiciones de cada origen.

**Ejemplo ilustrativo:** si se registraron 12 transiciones válidas desde el número 23 y tres terminaron en el número 35, la celda 23 → 35 muestra un conteo de 3 y una frecuencia histórica de 25%.

Las transiciones no atraviesan tiradas perdidas, borradas ni límites entre sesiones. El filtro de sentido corresponde a la tirada de destino. Las muestras pequeñas pueden generar frecuencias muy inestables.

### 4. Backtesting

Reproduce el historial paso a paso y calcula cada indicador únicamente a partir de la información disponible antes de la tirada evaluada. Permite ajustar la ventana, la cantidad mínima de resultados previos y el supuesto sobre el sentido.

Compara las coincidencias observadas con la referencia esperada bajo el modelo uniforme, teniendo en cuenta cuántos de los 37 números contiene cada indicador. No simula apuestas ni promete rentabilidad.

### 5. Monte Carlo

Contrasta las coincidencias observadas con historiales sintéticos de resultados independientes y uniformes. Conserva las posiciones conocidas, los huecos y el esquema de sentidos del historial evaluado. Utiliza una semilla reproducible y un Web Worker para ejecutar las simulaciones.

Incluye distribuciones de referencia, intervalos simulados, valores p bilaterales y ajuste de comparaciones múltiples mediante el método de Holm. Un resultado estadísticamente significativo requiere interpretación, revisión de los supuestos y validación independiente.

### 6. Sesiones

Organiza historiales separados por sesión, con una descripción opcional de la mesa. Permite registrar cambios de crupier y pelota, así como observaciones de rebote bajo, medio o alto de tiradas conocidas.

Los cambios de contexto se aplican desde la posición siguiente y no reetiquetan el pasado. Las observaciones son manuales y descriptivas: no constituyen mediciones de masa, velocidad o trayectoria y no modifican por sí solas los indicadores.

## Cómo interpretar los indicadores

Los colores se comparten entre el cilindro y el tapete.

| Color | Indicador | Significado |
| --- | --- | --- |
| Verde | Post-último | Resultados que siguieron al último número conocido en transiciones válidas del sentido seleccionado para la próxima bola. |
| Verde brillante | Post-último repetido | El resultado apareció dos o más veces en esas transiciones. |
| Amarillo | Post-6 vecinos | Resultados que siguieron a cualquiera de los tres vecinos de cada lado del último número en el cilindro. |
| Amarillo brillante | Post-6 vecinos repetido | El resultado apareció dos o más veces en esas transiciones. |
| Dorado ★ | Frecuencia reciente | El número apareció al menos tres veces en las últimas 20 posiciones de la sesión. |
| Rojo | Calientes | Cinco números de mayor frecuencia histórica en la sesión. |
| Azul | Fríos | Cinco números de menor frecuencia histórica en la sesión. |

Los indicadores post-último y post-vecinos comparan el sentido de la tirada de destino. Si la última posición está sin resultado, ambos indicadores quedan inactivos hasta obtener un nuevo resultado conocido.

Cuando coinciden varios indicadores, la prioridad de relleno es verde, amarillo, dorado, rojo y azul. Si un número también es dorado, mantiene la marca de estrella.

Los colores describen el **pasado**, no una indicación de que un número deba aparecer nuevamente.

## Datos y privacidad

- Los datos se guardan mediante `localStorage` del navegador, principalmente bajo la clave `larula_sesiones_v1`.
- Las preferencias visuales se almacenan separadamente.
- La sesión conserva el orden cronológico, el sentido y una secuencia por tirada, para representar huecos sin renumerar.
- Se admite la importación JSON validada y la migración de formatos históricos compatibles.
- **Exportar JSON** permite respaldar la colección de sesiones.
- Cambiar de navegador, dispositivo, protocolo, dominio o puerto puede separar los datos almacenados. Borrar los datos del sitio puede eliminarlos.

El repositorio debe distribuirse con `NUMEROS_INICIALES` vacío en `src/ruletaDatos.ts`. Los datos que un usuario introduce en el navegador no se incorporan al código fuente automáticamente.

Las pruebas incluyen un conjunto fijo de 231 resultados en `tests/datosPrueba.ts`, procedente de la versión original, para comprobar regresiones independientemente de la configuración inicial. No se carga como historial de la aplicación; ese archivo sí forma parte del código del repositorio.

No se deben publicar exportaciones JSON privadas o archivos de configuración que contengan información personal.

## Tecnologías y arquitectura

| Tecnología | Uso |
| --- | --- |
| React | Componentes e interfaz interactiva. |
| TypeScript | Modelos de datos, validaciones y funciones de análisis. |
| Tailwind CSS | Diseño y distribución adaptable. |
| Vite | Entorno de desarrollo y compilación. |
| SVG | Cilindro, gráficos y visualizaciones. |
| Web Worker | Simulaciones Monte Carlo en segundo plano. |
| localStorage | Persistencia local sin backend. |
| Node.js `node:test` | Pruebas automatizadas. |

La interfaz consume funciones estadísticas independientes, lo que permite probar la lógica sin montar React.

```mermaid
flowchart TD
    A[Registro manual o importación JSON] --> B[Historial y sesiones]
    B --> C[Persistencia local]
    B --> D[Motor de análisis]
    D --> E[Cilindro, tapete e historial]
    D --> F[Estadísticas y transiciones]
    B --> G[Backtesting]
    G --> H[Monte Carlo]
```

### Estructura principal

```text
src/
├── App.tsx                       # Integración de la interfaz y estado
├── analisis.ts                   # Indicadores históricos
├── historial.ts                  # Datos, validación y edición
├── ruletaDatos.ts                # Orden del cilindro y lista inicial
├── estadistica.ts                # Frecuencias y matriz de transiciones
├── Laboratorio.tsx               # Interfaz de estadísticas y transiciones
├── backtesting.ts                # Evaluación cronológica
├── BacktestingPanel.tsx          # Interfaz de backtesting
├── monteCarlo.ts                 # Motor de simulaciones
├── monteCarlo.worker.ts          # Worker de simulación
├── MonteCarloPanel.tsx           # Interfaz de Monte Carlo
├── sesiones.ts                   # Sesiones y registro de contexto
├── SesionesPanel.tsx              # Interfaz de sesiones
├── PanelesRedimensionables.tsx   # Distribución ajustable
├── distribucionPaneles.ts        # Preferencias de tamaño
├── GraficoHistorial.tsx          # Gráfico cronológico
├── serieHistorica.ts             # Ventanas y discontinuidades
├── EstadisticasLaterales.tsx     # Tarjetas e historial adaptable
└── preferenciasEstadisticas.ts   # Preferencias y cálculo de filas
tests/
├── *.test.ts                     # Pruebas automatizadas de la lógica
├── datosPrueba.ts                 # Datos fijos para regresión
└── resolve-ts.mjs                 # Adaptador de importaciones para Node.js
```

Se omiten los archivos estándar de arranque de Vite y otros archivos auxiliares de este esquema.

### Modelo de datos básico

```ts
type SentidoGiro = 'horario' | 'antihorario';

interface Tirada {
  numero: number;       // Entero 0–36
  sentido: SentidoGiro;
  secuencia: number;    // Posición cronológica original, desde 0
}
```

Una posición perdida o borrada no se reemplaza por el número cero: el cero es un resultado válido de la ruleta.

## Pruebas

Desde la raíz del repositorio:

```bash
node --import ./tests/resolve-ts.mjs --test tests/*.test.ts
```

La versión 2.0.4 cuenta con 114 pruebas automatizadas aprobadas en el entorno de desarrollo de las actualizaciones. Cubren la lógica de validación, persistencia, discontinuidades, sentidos, frecuencias, matrices, backtesting, simulación, sesiones y preferencias visuales. No sustituyen las pruebas de interacción y renderizado en el navegador.

Para verificar los tipos y la compilación:

```bash
npm run build
```

## Historial de versiones

| Versión | Cambios principales |
| --- | --- |
| 1.1 | Refactorización, validación, persistencia, discontinuidades e importación/exportación JSON. |
| 1.2 | Estadísticas y matriz de transiciones 37 × 37. |
| 1.3 | Backtesting cronológico sin información futura. |
| 1.4 | Monte Carlo reproducible y ajuste Holm. |
| 2.0 | Sesiones y registro manual de condiciones de contexto. |
| 2.0.1 | Paneles redimensionables. |
| 2.0.2 | Gráfico histórico ajustable e interactivo. |
| 2.0.3 | Identificación visual de huecos y pruebas independientes de la lista inicial. |
| 2.0.4 | Tarjetas plegables e historial adaptable a la altura disponible. |

## Próximos pasos

- Análisis descriptivo de intervalos de recurrencia de los números.
- Comparación de distribuciones por condiciones registradas y validación con muestras independientes.
- Evaluación de la calidad y cobertura de los datos.
- Estudio de un backend opcional y una base de datos para historiales más grandes.

La evolución del proyecto prioriza datos verificables, reproducibilidad y pruebas automatizadas.

---

Desarrollado como proyecto de aprendizaje y exploración estadística con tecnologías web.
