# Pick Slide

**Pick Slide** es una aplicación web interactiva, fluida y responsiva para cargar colecciones de imágenes locales, visualizarlas en una galería limpia y elegir una al azar mediante una **línea horizontal estilo ruleta con efecto ojo de pez, sonido en tiempo real, confeti y visor 3D en pantalla completa**.

Todo funciona **100% en el navegador** (sin subir tus fotos a ningún servidor) y está optimizado para mantener 60 FPS incluso con decenas o cientos de imágenes.

---

## Características principales

- **Carga flexible (archivos, carpetas y Drag & Drop)**
  - Arrastra imágenes individuales o carpetas completas (lectura recursiva de subcarpetas).
  - Selector directo de carpeta (`Abrir carpeta`) o selección múltiple (`Elegir imágenes`), compatible con **desktop y mobile**.
  - Soporta `JPG`, `PNG`, `WebP`, `GIF`, `AVIF`, `BMP` y `SVG`.

- **Optimización automática con pantalla de progreso**
  - Barra de carga y porcentaje en tiempo real (`0%` – `100%`).
  - Genera miniaturas ligeras en WebP (máx. `640px`) por lotes concurrentes para que la galería y la animación giren sin lag, manteniendo intacto el archivo original para el fondo y la vista en pantalla completa.

- **Galería en cuadrícula limpia (3 a 4 columnas)**
  - Diseño editorial sin texto sobre las imágenes: 3 columnas en móvil/tablet y 4 columnas en desktop, con filas infinitas según la cantidad de fotos.
  - Animación fluida de entrada al hacer scroll (`IntersectionObserver` + `content-visibility: auto`).

- **Línea horizontal tipo ruleta con efecto ojo de pez**
  - Pista horizontal virtualizada con curva física de aceleración y desaceleración realista.
  - Efecto **ojo de pez ligero** en tamaño y espaciado: la imagen central destaca al frente mientras las laterales disminuyen progresivamente hacia los bordes.
  - Interfaz limpia durante el giro: **ningún botón visible mientras las imágenes pasan**.
  - Al detenerse: la imagen elegida destaca en el centro, aparece de fondo en máxima resolución, salta **confeti** y reaparece el botón **Girar** (todas las imágenes siguen disponibles en cada giro).

- **Efectos de sonido sintetizados (Web Audio API)**
  - Tics mecánicos generados en tiempo real sincronizados con cada tarjeta que cruza el centro, adaptando tono y cadencia a la velocidad del giro.
  - Sonidos de inicio, victoria al detenerse y transición al abrir/cerrar pantalla completa, sin archivos MP3/WAV externos ni retrasos de carga.

- **Visor 3D interactivo en pantalla completa**
  - Al pasar el cursor sobre la imagen ganadora proyecta sombra trasera y crece ligeramente.
  - Al hacer click se expande con una transición fluida desde la tarjeta central hasta pantalla completa en máxima resolución.
  - Efecto **3D tilt** siguiendo el puntero (o arrastre táctil en móvil) con sombra dinámica y reflejo especular; un click en cualquier parte la devuelve al centro de la línea.

---

## Tecnologías utilizadas

- [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite 6](https://vite.dev/)
- [Tailwind CSS v4](https://tailwindcss.com/)
- [canvas-confetti](https://www.npmjs.com/package/canvas-confetti)
- [Lucide React](https://lucide.dev/)
- **Web Audio API** & **Canvas API** nativas del navegador

---

## Cómo ejecutarlo localmente

### Requisitos previos

- [Node.js](https://nodejs.org/) (v18 o superior recomendado) y `npm`.

### Instalación y uso

1. Clona el repositorio:
   ```bash
   git clone <url-del-repositorio>
   cd pick-slide
   ```

2. Instala las dependencias:
   ```bash
   npm install
   ```

3. Inicia el servidor de desarrollo:
   ```bash
   npm run dev
   ```
   Abre la URL local que muestre Vite en la terminal (por defecto `http://localhost:5173/`).

### Otros scripts disponibles

- **Compilar para producción** (verifica tipos con TypeScript y genera la carpeta `dist/`):
  ```bash
  npm run build
  ```
- **Previsualizar el build de producción**:
  ```bash
  npm run preview
  ```

---

## Estructura del proyecto

```text
pick-slide/
├── index.html
├── package.json
├── vite.config.ts
└── src/
    ├── App.tsx                       # Flujo principal (upload -> loading -> grid -> carousel)
    ├── index.css                     # Estilos globales, animaciones de scroll y utilidades
    ├── types.ts                      # Tipos compartidos (SlideImage, AppStage)
    ├── components/
    │   ├── UploadScreen.tsx          # Zona drag & drop y selector de carpeta/imágenes
    │   ├── LoadingScreen.tsx         # Pantalla de carga con barra y porcentaje
    │   ├── ImageGrid.tsx             # Cuadrícula responsive (3-4 columnas) y botón Iniciar
    │   ├── CarouselStage.tsx         # Línea horizontal 3D ojo de pez, confeti y fondo ganador
    │   └── FullscreenViewer.tsx      # Transición fluida y visor 3D interactivo en pantalla completa
    └── utils/
        ├── imageLoader.ts            # Lectura recursiva de carpetas y creación de miniaturas WebP
        └── soundEngine.ts            # Sintetizador de efectos de sonido con Web Audio API
```

---

## Uso libre y contribuciones

Este proyecto está publicado bajo la licencia **[MIT](LICENSE)**: puedes usarlo, adaptarlo, compartirlo o integrarlo como prefieras en tus propios proyectos o eventos (sorteos, dinámicas, galerías interactivas, presentaciones, etc.).

Si deseas proponer o agregar mejoras (por ejemplo: modo sin repetición de ganadoras, control de volumen/silencio, soporte para videos cortos, personalización de colores, etc.), los **Pull Requests y sugerencias son bienvenidos** — estaré revisando cada mejora antes de integrarla.
