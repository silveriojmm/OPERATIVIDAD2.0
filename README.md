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
