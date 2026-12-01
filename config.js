/*
 * CONFIGURACIÓN DE LA TIENDA
 * ------------------------------------------------------------------
 * 1) Sin Firebase (FIREBASE: null) la app funciona en MODO DEMO:
 *    todo se guarda solo en el teléfono/navegador donde se abre.
 *    Contraseña del panel en modo demo: admin123 (cámbiala en Seguridad).
 *
 * 2) Para recibir pedidos reales de tus clientes, pega aquí la
 *    configuración de tu proyecto de Firebase (ver README.md) y pon
 *    el correo del usuario administrador que creaste en Authentication.
 */
window.APP_CONFIG = {
  FIREBASE: null,
  // FIREBASE: {
  //   apiKey: "AIza...",
  //   authDomain: "tu-proyecto.firebaseapp.com",
  //   projectId: "tu-proyecto",
  //   storageBucket: "tu-proyecto.appspot.com",
  //   messagingSenderId: "000000000000",
  //   appId: "1:000000000000:web:xxxxxxxxxxxx"
  // },

  ADMIN_EMAIL: "admin@tutienda.com"
};
