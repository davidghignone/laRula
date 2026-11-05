# Skill: Roulette Engine (laRula)

Define la estructura de datos de la rueda física de la ruleta francesa (orden exacto de los 37 números empezando desde el 0) y las 3 funciones analíticas requeridas:

1. `busquedaPorSector(numeroActual, historial100)`:
   - Ubica el número en la rueda, toma los 3 vecinos de la izquierda y 3 de la derecha (total 7 números conformando el sector).
   - Busca en el historial de las últimas 100 tiradas qué número cayó inmediatamente *después* de cualquiera de las apariciones de ese sector.
   - Marca el resultado en **amarillo** en el diagrama de la ruleta.

2. `busquedaPorNumero(numeroActual, historial100)`:
   - Filtra estrictamente las apariciones específicas del `numeroActual` en el historial de los 100 registros.
   - Analiza qué número salió exactamente en la tirada posterior a cada aparición de dicho número.
   - Marca el resultado en **rojo** en el diagrama.

3. `numerosCalientesYFrios(historial100)`:
   - Cuenta la frecuencia de aparición de cada número en las últimas 100 tiradas.
   - Identifica los más repetidos (calientes) para marcarlos en **color granate**.
   - Identifica los menos frecuentes o ausentes (fríos) para marcarlos en **azul**.