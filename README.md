# Panel Admin - Puntos de Interés

Interfaz web simple para administrar documentos de `puntos_interes` en Firestore y subir/reemplazar su imagen mediante la API.

## Requisitos
- API de imágenes ejecutándose (ruta: `POST /api/puntos-interes/:puntoId/imagen`).
- Un proyecto Firebase con Firestore habilitado.

## Configuración
1. Copia `config.sample.js` a `config.js` en esta misma carpeta.
2. Edita `config.js` y completa:
   - `API_BASE_URL`: por ejemplo `http://localhost:3000`.
   - `FIREBASE_CONFIG`: credenciales Web de tu proyecto Firebase. Puedes copiarlas desde la consola de Firebase (opción "Agrega Firebase a tu app web") o desde `perros_app/web/index.html` o `perros_app/lib/firebase_options.dart` (sección web).

## Uso
- Abre `index.html` en un servidor estático (recomendado usar la extensión Live Server de VS Code) o directamente en el navegador.
- Lista de puntos: en la izquierda, verás los puntos en tiempo real.
- Crear/editar: usa el formulario de la derecha. Guarda para crear o actualizar.
- Ubicación: usa el mapa para fijar latitud/longitud (clic o arrastra el marcador).
- Imagen: selecciona un archivo y pulsa "Subir/Reemplazar imagen" (requiere que el punto esté guardado para tener ID).
- Eliminar: botón "Eliminar" borra el documento seleccionado de Firestore.

## Notas
- La imagen se almacena en Cloudinary bajo `puntos_de_interes/{puntoId}` y se registra `imagenUrl` y `imagenPublicId` en Firestore (si el backend está configurado como en `imagenes_API`).
- Asegúrate de que CORS esté habilitado en la API (en este repo ya se usa `cors()`).
- Para entorno productivo, se recomienda proteger el endpoint con autenticación o un API Key y restringir orígenes/IPs.
