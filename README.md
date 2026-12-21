# La-Rula v1.2 — Laboratorio estadístico

Actualización para el proyecto React + TypeScript + Tailwind existente, basada en la entrega v1.1. No es un proyecto Vite independiente, no añade dependencias, no modifica package.json, tsconfig.json ni los archivos de telemetría.

## Instalación sobre la v1.1

1. Creá un commit o respaldo de tu proyecto antes de modificarlo.
2. Copiá estos archivos de `src/` del ZIP a tu carpeta `src/`:
   - `App.tsx` (reemplazar el anterior).
   - `Laboratorio.tsx` (nuevo).
   - `estadistica.ts` (nuevo).
3. Copiá `tests/estadistica.test.ts` a tu carpeta `tests/`.
4. Los demás archivos del ZIP son copias idénticas de la v1.1: se incluyen por comodidad y no necesitan reemplazarse si no fueron modificados.
5. Ejecutá desde la raíz del proyecto:

   ```bash
   node --import ./tests/resolve-ts.mjs --test tests/*.test.ts
   npm run build
   npm run dev -- --host
   ```

## Cambios

### Cilindro y tapete
Se conserva la interfaz de v1.1, la prioridad de colores, los indicadores y sus operaciones de historial. Las dos tarjetas de transiciones muestran además n, el número de transiciones históricas que cumplen su condición. No se modifica su algoritmo.

### Estadísticas
- Ventanas: últimas 20, 50, 100 o 200 posiciones cronológicas, o historial completo.
- Sentidos: ambos, horario o antihorario. Se filtra después de seleccionar la ventana.
- Tamaño de muestra: n es el número de resultados conocidos que cumplen los filtros. Los huecos se muestran por separado y no se tratan como número cero.
- Gráfico de los 37 conteos, línea de referencia n/37, orden numérico o físico del cilindro.
- Mapa de calor en el cilindro: intensidad normalizada al máximo de la muestra seleccionada.
- Tabla: conteo, frecuencia histórica (conteo/n), referencia uniforme y diferencia en puntos porcentuales respecto de 1/37. Si n=0, la proporción no se define.

### Transiciones
- Matriz 37 × 37 de origen (fila) y destino (columna).
- Se contabilizan únicamente pares cronológicamente adyacentes y con ambos extremos dentro de la ventana seleccionada.
- El sentido que se filtra es el del destino. No se eliminan primero las tiradas de un sentido porque eso fabricaría pares no consecutivos.
- Conteos o frecuencia por fila. El denominador es la cantidad de transiciones válidas que parten del origen, no el total de tiradas.
- Clic en una celda para consultar su conteo y denominador exacto; selector de número para explorar una fila completa.
- Cobertura = celdas observadas / 1.369. No confundir con tasa de aciertos ni probabilidad.
- Las filas sin observaciones no tienen una frecuencia condicional definida. Las celdas sin observaciones no significan que un resultado sea imposible.

### Compatibilidad
La app conserva `larula_historial_manual_v2`, el mismo esquema JSON y las funciones de historial y análisis de v1.1. No requiere migración adicional. Los filtros son de visualización, no cambian los datos ni los indicadores principales. Los sentidos de la lista inicial siguen siendo inferidos; no son mediciones físicas verificadas.

## Pruebas de integración manual

- Abrir cada una de las tres secciones.
- Cambiar de ventana y sentido; comprobar n, huecos y la suma de las frecuencias.
- En la lista inicial, con todo y ambos sentidos: 231 resultados, 230 transiciones, 214 celdas observadas.
- Con todo y horario: 115 resultados y 115 transiciones. Antihorario: 116 resultados, 115 transiciones.
- Abrir una celda y comprobar el conteo relativo a su fila.
- Registrar una tirada perdida: debe reducir la cobertura disponible respecto de una secuencia completa y no crear un par a través del hueco.
- Exportar e importar como antes; recargar y verificar la persistencia.
- Volver al cilindro; comprobar que siguen funcionando los indicadores, hover y clics.

## Validación de entrega

37 pruebas automatizadas ejecutadas con Node 24: 20 de regresión de v1.1 y 17 nuevas, todas aprobadas. Sintaxis de todos los archivos TS/TSX verificada mediante parser. No se dispone del repositorio Vite completo ni de sus dependencias, por lo que no se ha ejecutado el build de React ni verificado visualmente la interfaz en navegador. La instalación sobre el proyecto local debe confirmar esos puntos.

## Siguiente paso (v1.3)
Backtesting cronológico, con datos disponibles antes de cada tirada y comparación de las señales con una referencia aleatoria que tenga la misma cobertura. La v1.2 es descriptiva: no incluye predicciones, pruebas de significación ni estimaciones de ventaja.
