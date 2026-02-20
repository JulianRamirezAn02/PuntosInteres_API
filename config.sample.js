// Copia este archivo a `config.js` y rellena con tu configuración.
// API_BASE_URL: URL base donde corre tu API de imagenes (por ejemplo http://localhost:3000)
// FIREBASE_CONFIG: Configuración Web de Firebase (la encuentras en la consola o en tu perros_app/web/index.html o firebase_options.dart [sección web]).

window.APP_CONFIG = {
  API_BASE_URL: "http://localhost:3000", // Ajusta al puerto real de tu API
  FIREBASE_CONFIG: {
    apiKey: "TU_API_KEY",
    authDomain: "TU_PROJECT_ID.firebaseapp.com",
    projectId: "TU_PROJECT_ID",
    storageBucket: "TU_PROJECT_ID.appspot.com",
    messagingSenderId: "TU_SENDER_ID",
    appId: "TU_APP_ID",
    measurementId: "G-XXXXXXXXXX"
  }
};
