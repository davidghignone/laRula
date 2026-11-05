# Skill: Scraper Sync

Maneja la captura de datos desde la ventana activa de Google Chrome. 
- Almacena y desplaza un array FIFO (First-In, First-Out) con un límite estricto de los **últimos 100 números**.
- Sincroniza los eventos en tiempo real hacia el estado global de la aplicación en React para disparar de forma automática las funciones de análisis (`busquedaPorSector`, `busquedaPorNumero`, y `numerosCalientesYFrios`).