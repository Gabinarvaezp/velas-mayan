# Velas de Mayan

Página para pedir velas hechas a mano por Mayan. Los clientes arman su vela y la piden por WhatsApp (320 316 4814). Cada pedido se guarda solo en la hoja de Google **Pedidos Velas de Mayan**, y Mayan lo ve en su taller.

## Partes

- `index.html`: la página completa (tienda + Taller de Mayan).
- `apps-script/Codigo.gs`: el código que se pega en la hoja de Google para que la página pueda guardar y leer pedidos.

## Conectar la hoja (una sola vez)

1. Abre la hoja **Pedidos Velas de Mayan** en Google Sheets.
2. Menú **Extensiones → Apps Script**. Borra lo que hay y pega todo el contenido de `apps-script/Codigo.gs`. Guarda.
3. Arriba a la derecha: **Implementar → Nueva implementación**. En el engranaje escoge **Aplicación web**.
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier persona**
4. Toca **Implementar** y autoriza con tu cuenta. Si Google dice que la app no está verificada: **Configuración avanzada → Ir a (proyecto)**.
5. Copia el enlace que termina en `/exec` y ponlo en `index.html`, en la línea `const API_URL = "";`.

## Publicar la página

En GitHub: **Settings → Pages → Deploy from a branch → main / (root) → Save**. La página queda en `https://gabinarvaezp.github.io/velas-mayan/`.

## Taller de Mayan

Botón morado **Soy Mayan**. La clave es tocar los dibujos en orden: osito, corazón, estrella, luna. La clave se revisa en la hoja de Google, no en la página. Para cambiarla, edita `CLAVE` en Apps Script y vuelve a implementar (Implementar → Administrar implementaciones → editar → Nueva versión).

En el taller Mayan ve los pedidos (se actualizan cada 15 segundos), marca velas hechas, pagadas y entregadas, sube fotos (quedan en la carpeta "Fotos Velas de Mayan" de Drive), envía recibos por WhatsApp y descarga todo en Excel. Si se cambia "Pagado" o "Entregado" a mano en la hoja (Sí / No), la página también lo muestra.
