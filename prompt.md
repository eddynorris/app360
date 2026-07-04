# PROMPT MAESTRO — App Móvil de Cabina 360° Personal con Edición IA (Gemini Omni)

> Copia y pega este prompt completo a tu agente de código (Claude Code, Cursor, etc.) para que diseñe e implemente el proyecto de punta a punta.

---

## 1. ROL Y CONTEXTO

Actúa como un ingeniero de software senior especializado en desarrollo **móvil nativo/multiplataforma** (iOS/Android), con experiencia en apps de captura y procesamiento de video en tiempo real, cabinas fotográficas 360°, visión por computadora en dispositivos móviles y APIs de IA generativa multimodal.

Vas a diseñar y construir una **aplicación MÓVIL (iOS/Android) para cabina 360° de uso personal/privado** (yo y mi entorno cercano, sin necesidad de sistema de login, cuentas de usuario, backend remoto ni multi-tenencia). El teléfono/tablet será el propio dispositivo de captura (cámara del móvil) y opcionalmente controlará por Bluetooth/WiFi una GoPro externa o la plataforma giratoria. A pesar de ser de uso personal, la arquitectura debe tener **calidad de nivel profesional**: código limpio, modular, testeable, procesamiento en tiempo real fluido sin bloquear la UI, y preparada para escalar features a futuro.

---

## 2. ALCANCE FUNCIONAL (lo que SÍ se necesita)

No incluyas: sistema de autenticación/login, roles de usuario, multi-tenencia, pagos, ni paneles de administración remota. Todo corre 100% local/offline-first en un único dispositivo (PC/Mac conectado a la plataforma giratoria 360 y a la cámara).

Funcionalidades requeridas:

1. **Captura de video 360°** sincronizada con el giro de la plataforma (o brazo giratorio), soportando cámara web, DSLR/mirrorless (vía captura USB/HDMI) o GoPro.
2. **Filtros en tiempo real** (preview en vivo) y aplicables en post-proceso: blanco/negro, viñeta, look cinematográfico, LUTs personalizados importables (.cube), ajustes de saturación/contraste/temperatura de color.
3. **Bordes/marcos personalizables**: overlays PNG con transparencia, editor simple para posicionar logo/marco/texto, soporte para plantillas guardadas.
4. **Fondos personalizables**: reemplazo de fondo (chroma key clásico con pantalla verde, y alternativamente segmentación por IA sin pantalla verde usando un modelo tipo Mediapipe/rembg si no hay chroma disponible), permitiendo poner una imagen o video como nuevo fondo.
5. **Time-lapse**: captura de frames a intervalos configurables y compilación en video acelerado.
6. **Slow motion**: grabación a alto framerate y time-remapping para reproducir en cámara lenta partes seleccionadas del clip (incluye slow-mo parcial: acelerar el giro completo pero ralentizar el clímax central, como hacen las cabinas 360 profesionales).
7. **Edición de video con IA vía API de Google Gemini Omni** (ver sección 5): tras capturar el clip 360°, poder pedir en lenguaje natural cambios como "cambia el fondo a una playa al atardecer", "ilumina la escena con luz cálida", "agrega efecto de confeti cayendo", manteniendo consistencia del sujeto principal.
8. **Exportación y compartición simple**: guardar en carpeta local, generar QR de descarga en red local (sin necesitar nube ni login), exportar en MP4 H.264/H.265 y GIF/boomerang opcional.

---

## 3. STACK TECNOLÓGICO RECOMENDADO (y por qué)

Dado que es una **app móvil** de un solo usuario/círculo cercano, que necesita acceso de bajo nivel a la cámara del teléfono, procesamiento de video pesado en tiempo real dentro del dispositivo, y conexión opcional a hardware externo (GoPro, plataforma giratoria por BLE/WiFi), la combinación más óptima es:

| Capa | Tecnología recomendada | Justificación |
|---|---|---|
| **Framework de la app** | **React Native (con Expo bare/dev-client, no Expo Go)** + TypeScript | Multiplataforma real (un solo código para iOS y Android), reutiliza tu experiencia previa con React/TypeScript/Tailwind (vía NativeWind), y tiene el ecosistema más maduro de módulos nativos para cámara y procesamiento de media. Alternativa igualmente válida: **Flutter** si prefieres rendimiento de UI aún más cercano a nativo y no te importa dejar el ecosistema JS |
| **Acceso a cámara y grabación** | `react-native-vision-camera` (usa AVFoundation en iOS y CameraX en Android por debajo) | Es el estándar actual para apps de cámara en RN: da acceso a frame processors en tiempo real, control manual de exposición/FPS, y grabación en alta resolución/alto framerate necesaria para slow-motion |
| **Filtros en vivo (preview)** | Frame Processors de VisionCamera + **Skia** (`react-native-skia`) o shaders GLSL vía `react-native-gl` | Los filtros (LUTs, viñetas, B/N, ajustes de color) se renderizan en GPU del propio teléfono con latencia mínima, dando preview fluido a 30-60 fps sin depender de servidor |
| **Procesamiento de video (slow-mo, time-lapse, overlays, LUTs)** | **FFmpeg Kit para móvil** (`ffmpeg-kit-react-native`) | Es el estándar de la industria también en móvil: permite time-remapping (cámara lenta/timelapse), quemar overlays/marcos, aplicar LUTs .cube y exportar con aceleración por hardware (VideoToolbox en iOS, MediaCodec en Android), todo on-device y sin internet |
| **Segmentación de fondo sin chroma** | **Google ML Kit Selfie Segmentation** o **MediaPipe Tasks (Image/Video Segmenter)**, ambos con SDKs nativos on-device para iOS/Android | Permite quitar el fondo del sujeto sin pantalla verde física, funcionando en tiempo real dentro del teléfono, igual que hacen las cabinas 360 modernas |
| **Conexión a GoPro / plataforma giratoria** | Open GoPro API (BLE + WiFi) para GoPro; `react-native-ble-plx` para comandos BLE a un microcontrolador (ESP32) que controle el motor de la plataforma giratoria | Coherente con tu experiencia previa en proyectos con XIAO ESP32-S3 y protocolos binarios de control de hardware; el teléfono actúa como control remoto de la plataforma |
| **Edición IA de video** | **Google Gemini API — modelo `gemini-omni-flash-preview`**, llamado vía HTTPS directamente desde la app (ver sección 5) | Permite edición conversacional del clip ya capturado (cambiar fondo, iluminación, efectos) sin reconstruir el video desde cero, con audio sincronizado nativamente; al ser una llamada REST simple no requiere backend propio |
| **Almacenamiento local** | Sistema de archivos del dispositivo (`react-native-fs` / almacenamiento por app) + **SQLite** (`react-native-sqlite-storage` o `expo-sqlite`) para historial de sesiones | No se requiere backend ni nube al ser mono-usuario; todo el historial y los clips viven en el propio teléfono |
| **Compartición local (sin login/nube)** | Servidor HTTP local embebido en el teléfono (ej. `react-native-http-bridge` o un mini servidor Node embebido) + generación de QR (`react-native-qrcode-svg`) apuntando a la IP local del teléfono en la red WiFi del evento | Los invitados escanean el QR con su propio celular en la misma red WiFi y descargan el clip directo, sin cuentas ni nube. Alternativa más simple: usar el share sheet nativo (AirDrop/Nearby Share/WhatsApp) del propio SO |
| **Empaquetado y distribución** | Build nativo firmado (`.ipa`/`.apk`) instalado directamente en los dispositivos de tu entorno, sin pasar por las tiendas si es solo para uso privado (TestFlight interno o instalación directa del APK) | Evita fricción de revisión de tienda al ser una app estrictamente privada |

**Por qué NO conviene una app web/PWA:** el acceso de bajo nivel a la cámara con control manual de FPS/exposición (necesario para slow-motion real), el procesamiento FFmpeg con aceleración por hardware, y la conexión BLE a la plataforma giratoria requieren APIs nativas que un navegador/PWA no expone de forma confiable en ambos sistemas operativos.

---

## 4. ARQUITECTURA DEL SISTEMA

```
/cabina-360-mobile-app
├── /src
│   ├── /screens              → Pantallas (Captura, Preview, Editar IA, Ajustes)
│   ├── /components           → UI reutilizable (botones grandes, selector de filtros)
│   ├── /camera                → Config VisionCamera + frame processors (filtros GPU)
│   ├── /video-engine           → Wrappers de FFmpeg Kit (slow-mo, timelapse, overlays, LUTs)
│   ├── /segmentation           → Wrapper de ML Kit/MediaPipe para reemplazo de fondo
│   ├── /hardware                → Conexión BLE a plataforma giratoria y/o GoPro
│   ├── /ai-edit                  → Cliente de la API de Gemini Omni (edición conversacional)
│   ├── /sharing                   → Servidor HTTP local + generación de QR + share sheet nativo
│   ├── /storage                    → Acceso a filesystem + SQLite (historial de sesiones)
│   └── /state                       → Manejo de estado global (Zustand/Redux Toolkit)
├── /assets
│   ├── /luts                 → LUTs .cube incluidos por defecto
│   ├── /overlays              → Marcos/bordes PNG
│   └── /backgrounds            → Fondos personalizados (imagen/video)
├── /ios                        → Proyecto nativo iOS (generado por RN)
├── /android                    → Proyecto nativo Android (generado por RN)
└── app.config.ts               → Configuración de Expo/RN (permisos de cámara, BLE, etc.)
```

**Flujo de datos principal:**
1. La pantalla de Captura muestra el preview en vivo de la cámara del teléfono con filtros/bordes/fondo aplicados en GPU vía frame processors (VisionCamera + Skia).
2. Al capturar, la app dispara el comando por BLE a la plataforma giratoria (o inicia la GoPro por WiFi) y graba el clip a alto framerate directamente en el teléfono.
3. El módulo `video-engine` aplica overlays, LUTs y time-remapping (slow-mo/time-lapse) con FFmpeg Kit **on-device**, generando el clip final en el almacenamiento local del teléfono.
4. Opcionalmente, la pantalla "Editar con IA" envía el clip final (o frames de referencia) directamente desde el teléfono a la **API de Gemini Omni** con la instrucción en lenguaje natural del usuario, recibe el video editado y lo guarda como una nueva versión del clip.
5. Se genera un QR desde el propio teléfono (o se usa el share sheet nativo) para que los invitados descarguen el clip en la misma red WiFi, sin necesidad de login ni nube.

---

## 5. INTEGRACIÓN CON LA API DE GOOGLE GEMINI OMNI (edición de video con IA)

Usa el modelo **`gemini-omni-flash-preview`** expuesto en la Gemini API de Google AI for Developers. Es el modelo más óptimo actualmente disponible para este caso de uso porque:

- Permite **edición conversacional multi-turno** del video ya grabado (cambiar fondo, iluminación, agregar elementos) manteniendo consistencia del sujeto, en lugar de regenerar el video desde cero.
- Procesa texto, imagen, audio y video en un mismo contexto (multimodalidad nativa), y genera audio sincronizado automáticamente.
- Tiene memoria de estado dentro de la sesión de edición: puedes pedir cambios incrementales ("ahora ilumínalo más cálido", "ralentiza el giro de cámara") sin perder al sujeto principal.
- Acepta hasta 7 imágenes de referencia y hasta 3 clips de video de referencia (≤3s c/u) como input adicional.
- Costo: aproximadamente $0.10 por segundo de video generado en 720p (~$1 por clip de 10s), facturado además por tokens de texto/imagen de entrada.

**Requisitos de implementación:**
- Cuenta de Google AI con acceso a la Gemini API (plan de pago; la edición conversacional vía API requiere el acceso empresarial/desarrollador que Google habilitó tras el anuncio de mayo 2026).
- Implementar una pantalla "Editar con IA" donde, tras capturar el clip, el usuario escriba (o dicte por voz) instrucciones en lenguaje natural (ej. "cambia el fondo a un salón navideño", "agrega nieve cayendo").
- La llamada a la API se hace directamente desde el módulo `/src/ai-edit` vía HTTPS (fetch/axios) usando la API key de Google AI almacenada de forma segura en el dispositivo (`react-native-keychain` / Keystore de Android — nunca hardcodeada en el bundle).
- Manejar límites: clips de salida de 3–10 segundos, resolución 720p (no hay 1080p/4K en este modelo — considerar Veo 3.1 vía API si en el futuro se necesita mayor resolución para uso profesional).
- Mostrar siempre la marca de agua invisible SynthID que Google aplica automáticamente al contenido generado, y respetar que la clonación de voz de personas reales está restringida por política de Google.
- Manejar estados de carga/error con claridad en la UI móvil (spinner con progreso, reintento, mensaje si no hay conexión a internet), ya que esta es la única funcionalidad que depende de la nube.

**Nota importante:** confirma en la documentación oficial (`ai.google.dev/gemini-api/docs/video`) el estado de disponibilidad regional y de cuota al momento de implementar, ya que es un modelo en fase "preview" con acceso que se ha ido ampliando progresivamente desde su lanzamiento en mayo de 2026.

---

## 6. REQUISITOS DE UX/UI

- Interfaz táctil pensada para pantalla de celular/tablet, con botones grandes tipo "un solo toque" para iniciar sesión de captura, similar al estándar de la industria (Touchpix/LumaBooth), y usable con el teléfono montado en un soporte/trípode junto a la plataforma.
- Modo "Automático" (secuencia de countdown → giro → preview → aplicar filtro → compartir) y modo "Manual/Jog" para pruebas y calibración, coherente con tu preferencia habitual de separar modos claros (Automático/Manual/Jog) que ya usas en tus proyectos de robótica.
- Preview en tiempo real de filtros, bordes y fondo ANTES de capturar, no solo en post-proceso.
- Pantalla de configuración simple para: velocidad de plataforma (control BLE), framerate/resolución de captura, ubicación de guardado, LUTs/overlays activos, y API key de Gemini.
- Sin pantallas de login/registro: la app abre directo a la pantalla de captura.
- Soporte para orientación tanto vertical (contenido para redes sociales/Stories) como horizontal.

---

## 7. REQUISITOS NO FUNCIONALES

- **Rendimiento**: preview en vivo a mínimo 30 fps sin drops perceptibles en gama media de celulares; usar GPU del dispositivo (Skia/Metal/Vulkan por debajo) y encoding acelerado por hardware para todo lo que sea posible.
- **Offline-first**: todo el pipeline de captura, filtros, bordes, fondo, slow-mo y time-lapse debe funcionar sin internet, corriendo enteramente on-device. Solo la edición con IA (Gemini Omni) requiere conexión.
- **Gestión de batería y almacenamiento**: al ser una app que graba mucho video en alta resolución/framerate para slow-motion, debe monitorear espacio disponible en el dispositivo y avisar al usuario antes de quedarse sin almacenamiento; optimizar uso de batería evitando procesamiento innecesario en segundo plano.
- **Permisos del sistema operativo**: manejar correctamente los permisos nativos de cámara, micrófono, Bluetooth, y almacenamiento en iOS (Info.plist) y Android (manifest + runtime permissions), con mensajes claros de por qué se necesitan.
- **Modularidad/escalabilidad**: cada funcionalidad (filtros, bordes, fondo, timelapse, slow-mo, IA) debe ser un módulo independiente y desacoplado, de forma que en el futuro se puedan agregar más (ej. reconocimiento facial, multi-cámara) sin reescribir el core, siguiendo tu patrón habitual de mantener lógica simple, legible y con cambios mínimos y focalizados al modificar código existente.
- **Manejo de errores robusto**: si la API de Gemini Omni falla o no hay internet, la app debe seguir funcionando en modo local sin bloquear el resto de funciones.
- **Preservación de configuraciones calibradas**: cualquier valor calibrado manualmente (velocidad de plataforma, offsets de cámara, timings) debe preservarse exactamente al hacer refactors o actualizaciones de código, evitando reescrituras completas que puedan perder ajustes finos ya validados.

---

## 8. ENTREGABLES ESPERADOS DEL AGENTE

1. Estructura completa del proyecto (monorepo) según la sección 4.
2. Módulo de captura + preview con filtros WebGL en tiempo real.
3. Módulo de overlays (bordes) y fondos personalizables con editor simple.
4. Módulo de time-lapse y slow-motion vía FFmpeg con parámetros configurables.
5. Integración funcional con la API de Gemini Omni (`gemini-omni-flash-preview`) para edición conversacional post-captura.
6. Sistema de compartición local vía QR sin login.
7. Documentación técnica (README) explicando cómo calibrar la plataforma giratoria y configurar la API key de Google AI.
8. Instalador empaquetado con `electron-builder` para distribución directa a tu entorno.

---

## 9. INSTRUCCIÓN FINAL PARA EL AGENTE

Antes de escribir código, propone primero la arquitectura de carpetas y los contratos de datos (tipos TS / esquemas Python) entre la UI y el motor de video. Luego implementa de forma incremental: (1) captura + preview con filtros, (2) bordes y fondos, (3) time-lapse/slow-mo, (4) integración con Gemini Omni, (5) compartición local. En cada etapa, prioriza código simple y legible sobre abstracciones innecesarias, y evita modificar lógica ya calibrada salvo que sea estrictamente necesario para el fix o feature solicitado.