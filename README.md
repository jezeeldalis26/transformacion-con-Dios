# Transformación Con Dios (TCD) — Web PWA

App web progresiva gratuita para usar desde el navegador e instalar como PWA.

## Qué incluye esta primera versión

- Onboarding con nombre del usuario.
- La app menciona el nombre en el inicio y mensajes internos.
- Catálogo de planes espirituales.
- Devocional diario con lectura, reflexión, preguntas y tarea práctica.
- Diario guardado localmente.
- Widget de días de racha.
- Persistencia con `localStorage`.
- Configuración PWA lista con `vite-plugin-pwa`.
- Paleta visual azul, estilo mobile premium.

## Cómo ejecutarla en VS Code

1. Abre esta carpeta en VS Code.
2. Abre la terminal integrada.
3. Instala dependencias:

```bash
npm install
```

4. Ejecuta en desarrollo:

```bash
npm run dev
```

5. Abre la URL que aparece en la terminal, normalmente:

```bash
http://localhost:5173
```

## Cómo probar como PWA

En desarrollo puedes probar la web normal. Para probar la PWA más real:

```bash
npm run build
npm run preview
```

Luego abre la URL del preview en Chrome/Edge y usa la opción “Instalar app”.

## Datos locales

La app guarda la información en el navegador con esta clave:

```txt
tcd_app_state_v1
```

Eso incluye:

- Nombre.
- Perfil del onboarding.
- Plan activo.
- Día actual.
- Racha.
- Diario.
- Tareas y días completados.

No hay servidor, login, pagos ni base de datos externa.

## API bíblica

La app intenta cargar texto bíblico desde una API gratuita. Si la API falla, usa una idea guía local para que la experiencia no se rompa.

El archivo está en:

```txt
src/services/bibleApi.js
```

## Archivos principales

```txt
src/App.jsx
src/styles.css
src/data/plans.js
src/services/bibleApi.js
vite.config.js
```

## Próximos pasos recomendados

- Separar componentes en archivos individuales.
- Agregar pantalla de configuración espiritual.
- Mejorar notificaciones PWA.
- Agregar exportación del diario.
- Agregar más planes de 21 y 40 días.
