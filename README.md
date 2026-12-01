# Tiendas Bienestar · Mini mercado en línea

App web instalable (PWA) para vender productos por departamentos, con tamaños y precios, carrito, pedidos con fecha de entrega, recargas, ofertas y panel de administración oculto. Funciona **sin internet**: los pedidos se guardan en el teléfono y se envían solos cuando regresa la señal.

## Funciones

- **Catálogo por departamentos** con buscador.
- **Productos con varios tamaños** (ej. café chico / mediano / grande), cada uno con su precio y precio anterior opcional (muestra % de descuento).
- **Carrito → Confirmar pedido**: muestra el total y pide nombre, fecha de entrega y teléfono.
- **Recargas** (producto fijo): pide el número, muestra la compañía (Bienestar) y el monto. Logotipo, compañía y montos configurables.
- **Ofertas** 🔥: sección llamativa con productos en oferta y avisos. Los avisos marcados “Mostrar al abrir” aparecen al entrar a la app.
- **Logotipo redondo** arriba a la izquierda:
  - 1 toque → *Contáctanos* (tienda, ubicación con mapa, teléfono, WhatsApp, horario) y *Conócenos* (tus publicaciones).
  - **5 toques → panel de administración** (pide contraseña).
- **Puntito rojo** → “¿Cómo instalarnos?” con instrucciones para iPhone y Android (y botón de instalar en Android).
- **Panel de control**: Pedidos (con aviso sonoro, estados, WhatsApp y llamada al cliente), Productos, Departamentos, Ofertas y avisos, Recargas, Tienda y contacto, Conócenos, Seguridad.
- Colores vino, crema y blanco.

## 1. Subir a GitHub Pages

1. Crea un repositorio público llamado `tienda-bienestar`.
2. **Add file → Upload files** y sube los 14 archivos de esta carpeta (todos van sueltos, sin carpetas).
3. En el repositorio: **Settings → Pages → Source: Deploy from a branch → `main` / `(root)` → Save**.
4. En 1–2 minutos tu tienda estará en `https://archjim0306-stack.github.io/tienda-bienestar/`.

Sin más pasos, la app funciona en **modo demo**: todo se guarda en el dispositivo donde se abre (útil para probar). Contraseña del panel en modo demo: **Bien385tar** (cámbiala en *Seguridad*).

## 2. Conectar Firebase (para recibir los pedidos de tus clientes)

En modo demo cada teléfono guarda sus propios datos, así que no te llegarían los pedidos. Para que todo quede en la nube:

1. Entra a <https://console.firebase.google.com> → **Agregar proyecto**.
2. **Firestore Database → Crear base de datos** (modo producción, región `nam5` o la más cercana).
3. **Authentication → Comenzar → Correo/contraseña → Habilitar**.
4. En **Authentication → Users → Agregar usuario**: escribe tu correo de administradora y la contraseña que usarás en el panel.
5. **Configuración del proyecto (⚙️) → Tus apps → Web (`</>`)** → registra la app y copia el objeto `firebaseConfig`.
6. Abre `config.js`, pega ese objeto en `FIREBASE:` y pon tu correo en `ADMIN_EMAIL`.
7. **Firestore → Reglas**: pega el contenido de `firestore.rules`, cambia `admin@tutienda.com` por tu correo y **Publicar**.
8. En **Authentication → Settings → Authorized domains** agrega `archjim0306-stack.github.io`.
9. Sube el `config.js` actualizado a GitHub.

La primera vez que entres al panel (5 toques → tu contraseña de Firebase) se cargan los departamentos y productos de ejemplo para que los edites.

> La configuración de Firebase (`apiKey`, etc.) es pública por diseño; la seguridad la dan las reglas: los clientes solo pueden **crear** pedidos y leer el catálogo; solo tu usuario puede ver pedidos y editar la tienda.

## Cómo funciona sin internet

- La app se guarda en el teléfono con un *service worker* la primera vez que se abre.
- El catálogo se guarda en el dispositivo y se muestra aunque no haya señal.
- Al confirmar un pedido sin señal, queda en una bandeja de salida (“⏳ 1 pedido pendiente de envío”) y se envía automáticamente al volver la conexión, aunque el cliente haya cerrado la app (se envía la próxima vez que la abra con señal).

## Personalizar

| Qué | Dónde |
|---|---|
| Productos, departamentos, ofertas, avisos, recargas, contacto, Conócenos, logotipo | Panel de control (5 toques en el logo) |
| Ícono de la pantalla de inicio del teléfono | Reemplaza `icon-192.png`, `icon-512.png`, `maskable-512.png` y `apple-touch-icon.png` (mismo nombre y tamaño) |
| Colores | Variables al inicio de `styles.css` (`--vino`, `--crema`) |
| Nombre de la app instalada | `manifest.webmanifest` |

Después de cambiar archivos, sube la versión en `sw.js` (`const VERSION = 'tb-v1.1.1'`) para que los teléfonos descarguen la actualización.

## Archivos

```
index.html            Estructura
styles.css            Diseño
app.js                Lógica (tienda, carrito, pedidos, panel)
config.js             Firebase y correo de administradora
sw.js                 Funcionamiento sin internet
manifest.webmanifest  Instalación en el teléfono
firestore.rules       Reglas de seguridad de Firebase
*.png                 Logotipo e íconos
```
