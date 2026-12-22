# Operatividad 2.0 · Visualización interactiva de indicadores

Segunda versión de una aplicación web orientada a presentar y analizar indicadores agregados mediante módulos, períodos, categorías, tablas y gráficos. La recreación descrita aquí utiliza exclusivamente datos ficticios.

## Arquitectura y tecnologías
HTML5, CSS3, JavaScript y servidor de desarrollo Node.js. La presentación y la lógica de la aplicación están separadas.

| Componente | Función |
| --- | --- |
| `index.html` | Estructura de interfaz |
| `css/` | Tema, componentes y adaptación |
| `js/` | Interacciones y procesamiento |
| `assets/` | Recursos gráficos |
| `serve.js` | Servidor local de desarrollo |

## Lenguajes y CSS
HTML estructura elementos y regiones; JavaScript administra estados, interacción y actualización de información; CSS describe la apariencia y el comportamiento del layout; Node.js sirve los archivos de desarrollo.

Las variables `--bg`, `--bg-secondary`, `--bg-tertiary`, `--bg-elevated`, `--card-bg` y `--card-bg-hover` centralizan fondos y estados; también existen tokens para acentos, texto, bordes y radios. El patrón modular separa estilos base, estructura, filtros, tarjetas, tablas, gráficos, modales, utilidades y estados de carga. CSS Grid organiza grupos de tarjetas y Flexbox alinea controles y componentes; `responsive.css` define máximos de 1200, 1024, 768 y 480 px, con rejillas de tres, dos y una columna. `presentation.css` agrega un módulo visual de presentación con disposición vertical Flexbox.

Para personalizar un tema, modificar tokens en lugar de repetir colores en cada componente. Al añadir una tarjeta, conservar la rejilla responsive; verificar los puntos de ruptura y evitar desbordamiento de tablas.

## Ejecución y recreación

Requisitos: navegador moderno, Node.js y una copia de demostración independiente y depurada. No utilizar fuentes, datos, imágenes, configuraciones o recursos institucionales. Preparar datos ficticios ordenados por período, categoría y valor; construir la interfaz, aplicar filtros/cálculos y representar el resultado.

```sh
node serve.js
```

Abrir http://localhost:3001. Finalizar con Ctrl+C. El servidor de desarrollo no está destinado a producción.

## Pruebas
- Contrastar agregados y filtros con datos sintéticos y cálculos manuales.
- Validar gráficos y tablas con distintas cantidades de datos, incluidos conjuntos vacíos.
- Revisar pantallas, navegación por teclado, contraste y errores de consola.
- Comprobar comportamiento tras actualizar dependencias.

## Servicios, despliegue y mantenimiento

GitHub conserva versiones de código. Publicar solo una copia de demostración previamente revisada y autorizada; mantener dependencias actualizadas y registrar modificaciones. Las integraciones y datos institucionales no forman parte de esta documentación pública.

**Autor:** José Manuel Martínez Silverio.

## Inventario técnico auditado
Corte público main, commit ebed0cd, anterior a este inventario. Recuento de líneas físicas (incluye comentarios y líneas vacías), no de instrucciones ejecutables. Para evitar divulgar procedimientos o información institucional, se detallan únicamente módulos generales; archivos con posibles detalles institucionales se agrupan por tipo.

| Lenguaje | Archivos auditados | Líneas |
|---|---:|---:|
| HTML | 1 | 672 |
| CSS | 16 | 8,878 |
| JavaScript | 10 | 7,885 |
| **Total código auditado** | **27** | **17,435** |

| Archivo | Líneas | Función |
|---|---:|---|
| index.html | 672 | Marcado de interfaz |
| serve.js | 91 | Servidor de desarrollo |
| css/animations.css | 321 | Animaciones |
| css/cards.css | 835 | Tarjetas y rejillas |
| css/charts.css | 118 | Presentación gráfica |
| css/enhancements.css | 903 | Mejoras visuales |
| css/filters.css | 258 | Controles y filtros |
| css/footer.css | 189 | Pie de página |
| css/header.css | 731 | Encabezado |
| css/loading.css | 185 | Estados de carga |
| css/modals.css | 417 | Ventanas y diálogos |
| css/presentation.css | 946 | Diseño del módulo de presentación |
| css/reset.css | 226 | Estilos base |
| css/responsive.css | 832 | Adaptación a pantallas |
| css/sidebar.css | 755 | Navegación lateral |
| css/tables.css | 1,165 | Presentación de tablas |
| css/utilities.css | 853 | Clases auxiliares |
| css/variables.css | 144 | Tokens de diseño |
| js/app.js | 721 | Inicialización |
| js/charts.js | 920 | Representaciones gráficas |
| js/components.js | 1,042 | Componentes de interfaz |
| js/dashboard.js | 1,054 | Composición de interfaz |
| js/effects.js | 394 | Efectos visuales |
| js/export.js | 835 | Herramientas de exportación |
| js/fullscreen.js | 1,878 | Vistas ampliadas |
| js/ui-utils.js | 667 | Ayudas de interfaz |
| js/utils.js | 283 | Utilidades JavaScript |
| robots.txt | 14 | Directivas de indexación; no equivale a control de acceso |

Árbol general: raíz index.html, serve.js, robots.txt y README; carpetas css/ y js/ con módulos de la tabla, más recursos agrupados. Inventario excluido (metadata únicamente): 2 CSS, 4 JS, 1 JSON, 4 PNG y 1 SVG. Total de 41 archivos (27 de código auditados + README y robots.txt + 12 agrupados). El recuento de 17,435 líneas es parcial y no incluye datos institucionales. No utilizar estos elementos en una demostración pública.

### GitHub Pages

El sitio estático se publica mediante GitHub Pages clásico, desde la rama `main` y la carpeta raíz (`/`).
