# Cabina 360° Personal - Mobile App with Gemini Omni AI Edition

Esta es una aplicación móvil profesional, offline-first, desarrollada con **React Native (Expo Bare Workflow)** diseñada para la captura y post-procesamiento de video 360° en cabinas fotográficas personales o eventos privados. Integra la API multimodal **Gemini Omni** para edición conversacional inteligente mediante comandos de voz o texto.

---

## 🚀 Arquitectura y Componentes Clave

La estructura del código sigue un diseño modular y desacoplado, facilitando el desarrollo rápido y la escalabilidad del sistema:

1. **`src/types`**: Define los modelos de datos tipados del hardware, filtros, capas y clips.
2. **`src/state`**: Máquina de estados global con **Zustand** que gestiona la secuencia de captura, countdown, progresos, y transiciones.
3. **`src/hardware`**: Controlador híbrido que maneja comandos de baja latencia a través de Bluetooth Low Energy (BLE) a microcontroladores ESP32 (motor de rotación) y llamadas HTTP/BLE a la API de cámaras GoPro.
4. **`src/video-engine`**: Motor de post-procesamiento local que genera y encadena comandos de **FFmpeg Kit** para acelerar/desacelerar fragmentos de video (slow-mo), superponer marcos decorativos (PNG) y aplicar filtros de color LUT.
5. **`src/ai-edit`**: Módulo cliente de Google Generative Language para realizar uploads multipart de video y llamar a `gemini-omni-flash-preview` para ediciones multimodales.
6. **`src/sharing`**: Servidor local embebido que expone endpoints de descarga en la red local y genera códigos QR dinámicos.

---

## 🔧 Calibración de Hardware (Plataforma Giratoria ESP32)

La plataforma giratoria es controlada por un microcontrolador (ej. ESP32-S3 o similar) que acciona un driver de motor paso a paso o CC. La app móvil se conecta vía **BLE** y envía paquetes binarios de control.

### Contrato de Mensajes BLE (ESP32):
* **UUID de Servicio por Defecto**: `0000ffe0-0000-1000-8000-00805f9b34fb`
* **UUID de Característica de Escritura**: `0000ffe1-0000-1000-8000-00805f9b34fb`

### Protocolo de Comandos (Binario):
* **Iniciar Rotación**: `[0x01, <Velocidad (0-100)>]` (Ej. `[0x01, 0x32]` para velocidad 50%).
* **Detener Rotación**: `[0x02, 0x00]`.
* **Giro Jog (Movimiento Corto de Prueba)**: `[0x03, <Velocidad>]`.

### Pasos para Calibración:
1. Enciende la plataforma giratoria.
2. Abre la app, ve a **Ajustes** (ícono de engranaje) y presiona **Buscar Dispositivos BLE**.
3. Selecciona tu dispositivo de la lista.
4. Ajusta la velocidad por defecto (25%, 50%, 75%, 100%) según el peso del brazo y la inercia necesaria.
5. Puedes probar la rotación de forma manual en la pestaña **Motor** de la pantalla de captura antes de disparar la secuencia.

---

## 🤖 Configuración de Google Gemini Omni API

La edición de video conversacional por IA se realiza directamente desde el dispositivo del usuario utilizando la API de Google AI Studio.

### Obtención de la API Key:
1. Ve a [Google AI Studio](https://aistudio.google.com/).
2. Crea un nuevo proyecto u obtén tu **API Key**.
3. Asegúrate de habilitar facturación si tu volumen de clips supera la cuota gratuita de prueba del modelo `gemini-omni-flash-preview`.

### Configuración en la App:
1. Ve a la pantalla de **Ajustes** en la app.
2. Introduce tu API Key en la sección **Edición IA (Google Gemini)** y presiona Guardar.
3. La app guardará la clave localmente en el llavero seguro del dispositivo (`Keychain` / `Keystore`).
4. **Nota de Privacidad**: Al ser offline-first y serverless, tu API key nunca pasa por servidores intermediarios externos, viaja directamente a Google.

---

## 📲 Compartición Local (QR Code)

Para evitar la dependencia de nubes públicas y conexiones lentas a internet en eventos cerrados, la app monta un servidor HTTP ligero en el puerto `8080` de la red Wi-Fi local.

### Funcionamiento:
1. Asegúrate de que el celular de captura y el celular de los invitados estén conectados al **mismo punto de acceso Wi-Fi** (Router local, sin necesidad de salida a internet).
2. Tras grabar un video, abre el menú de compartir.
3. Se generará un código QR apuntando a la IP local de tu dispositivo (ej. `http://192.168.1.100:8080/download?id=clip-1234`).
4. Los invitados escanean el código QR y descargarán instantáneamente el archivo MP4 HD en su navegador móvil de manera fluida y ultra-rápida.
