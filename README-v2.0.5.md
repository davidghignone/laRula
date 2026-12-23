# La-Rula v2.0.5 — Navegación compacta

Parche incremental sobre v2.0.4. Copiar los archivos individuales de src/ y tests/ y el logo dentro de public/. Si no existe public/, crearla. No reemplazar carpetas completas. No incluye cambios en ruletaDatos.ts ni en almacenamiento de sesiones.

## Cambios
- Identidad propia de La-Rula, con el logo aportado por el usuario (WebP reducido a 320×320, transparencia conservada).
- Barra lateral de escritorio plegada por defecto (54 px) o desplegada (184 px), con las seis secciones e iconos. Su preferencia se conserva bajo larula_menu_lateral_v1.
- Cabecera con navegación duplicada en escritorio, iconos compactos en anchos intermedios y texto en pantallas grandes. En móvil (<1024 px), navegación inferior con las seis secciones y sin menú superior duplicado. Los controles de registro quedan siempre disponibles.
- Añadir y próxima dirección visibles, inversión de todos los sentidos mediante botón con icono.
- Flecha abre las acciones de historial: corrección, deshacer, tirada perdida, cargar iniciales, importar, exportar y borrar todo. Se mantienen confirmaciones y validaciones existentes.
- Contexto abre los detalles de último resultado, total/huecos, sesión, crupier, bola y rebote. La marca fijada se puede liberar desde la cabecera.
- Avisos importantes aparecen solo cuando hay información que comunicar. El botón de restablecer distribución se trasladó al panel Cilindro (o al panel maximizado). Se mantienen los cuatro paneles y tarjetas plegables.
- Modal completo se adapta al ancho móvil y permite desplazamiento vertical si excede la pantalla.

## Verificación
116 pruebas aprobadas, incluido el registro único de secciones y persistencia del menú lateral. Comprobación de sintaxis TS/TSX y archivo WebP. No se dispone del proyecto Vite completo para ejecutar tsc/build ni inspeccionar visualmente la interfaz real.

Desde la raíz:
node --import ./tests/resolve-ts.mjs --test tests/*.test.ts
npm run build && npm run dev -- --host

Comprobar navegación, desplegables, añadir/corregir, cierre con Escape o clic exterior, paneles redimensionables y ancho móvil antes de publicar.
