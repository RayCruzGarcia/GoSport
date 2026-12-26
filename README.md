# GoSport

Proyecto web de seguimiento de LaLiga y colección de cartas digitales.

## Recuperación inicial

- `index.html`: copia recuperada del frontend que estaba desplegado en Vercel.
- `data/laliga-snapshot-2026.json`: instantánea de datos recuperada del servicio de datos de GoSport (20 clubes y 597 jugadores).
- El frontend apunta al endpoint de producción del servicio de datos: `https://gosport-laliga-data-7z5hygfyb-raynoldcg96-3662.vercel.app/api/players`.

## Despliegue

El proyecto `gosport-github-restored` está conectado a este repositorio y despliega automáticamente los cambios de la rama `main`.

## Pendiente para sincronización continua

El servicio de datos de LaLiga sigue alojado en el proyecto Vercel separado `gosport-laliga-data`. Su variable de entorno `LALIGA_SUBSCRIPTION_KEY` existe, pero está vacía en producción. El endpoint responde actualmente con 597 jugadores y 20 clubes, pero no se debe considerar garantizada la actualización automática cuando expire la caché hasta configurar una credencial válida o sustituir la fuente por otra autorizada.

No se incluyen claves API ni secretos en este repositorio. La copia JSON es una instantánea de respaldo, no una fuente en directo.
