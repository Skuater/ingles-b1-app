# Inglés B2 · PWA de seguimiento

App instalable en Android (versión 2.2) para el **Plan B2 First (Cambridge) v2**: del martes 8 dic 2026 (S1) al examen B2 First Digital en la semana del 17–23 ene 2028 (S59).
Funciona sin conexión y guarda todo en el móvil.

Dirección: https://skuater.github.io/ingles-b1-app/ · Repositorio: `Skuater/ingles-b1-app`
(El nombre del repositorio sigue diciendo «b1» a propósito: si se cambia, cambia la dirección y habría que reinstalar la app.)

## Pantallas

| Pantalla | Para qué sirve |
| --- | --- |
| Hoy | Semana, fase y la sesión exacta del día. Tocas cada bloque al terminarlo. Modo mínimo, cronómetro, contador de palabras de Writing, repaso de errores, nota del día y cierre del domingo |
| Semana | Los 7 días con lo hecho y lo previsto |
| Errores | Cuaderno de errores con las columnas del Excel. Avisa cuando una etiqueta llega a 3 veces (→ Anki). «Copiar para el Excel» copia las filas nuevas listas para pegar |
| Progreso | Señales de alarma, metas de la fase, notas de Writing, ritmo, simulacros, % de partes de examen, Write & Improve y Part 4 |
| Datos | «Copiar para Claude», copia de seguridad, importar y fecha de prueba |

## Pasarle los datos a Claude

En Datos (o el domingo en Hoy), pulsa **«Copiar para Claude»** y pega el texto en el chat del proyecto. Copia las sesiones desde la última vez, los errores nuevos, las tarjetas Anki y los resultados.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | Página principal y aviso de versión nueva |
| `plan_b2.js` | El calendario día a día del plan. **Se genera**, no se edita a mano |
| `herramientas/generar_plan.py` | Crea `plan_b2.js` a partir del texto del plan (`python3 herramientas/generar_plan.py Plan_B2_First_v2.docx.txt`) |
| `db.js` | Guardado local (IndexedDB, base `inglesB2`) y borrado de los datos del B1 |
| `app.js` | Pantallas, errores, resultados, copias |
| `styles.css` | Diseño |
| `sw.js` | Funcionamiento sin conexión y actualizaciones |
| `manifest.webmanifest` + `icons/` | Nombre e icono al instalarla |

## Si cambia el plan

Si se mueve el bloque del bebé, la Semana Santa o la ruta del Murphy, Claude regenera `plan_b2.js` desde el plan nuevo. Tus registros no se pierden: van por fecha.

## Actualizar la app

1. Cambia los archivos en el repositorio.
2. En `sw.js`, sube `const VERSION = 'b2-v1';` a `'b2-v2'` (y así sucesivamente). En `app.js`, actualiza `VERSION_APP`.
3. En el móvil aparece **«Hay una versión nueva · Actualizar»**. Púlsalo.

## Copia de seguridad

Datos → «Exportar copia (JSON)». Importar una copia comprueba el archivo entero antes de tocar nada y descarga antes una copia de lo que tienes.

## Historial de versiones

| Versión | Fecha | Cambios |
| --- | --- | --- |
| 2.2 (b2-v3) | 7 dic 2026 | Icono y nombre «Inglés B2». Anki nuevas automáticas, aviso de copia cada 7 días, cierre del domingo en lista, errores más repetidos, cronómetro, repaso activo del cuaderno, contador de palabras y revisión mensual |
| 2.1 (b2-v2) | 7 dic 2026 | Notas de Writing (0–5 en los 4 criterios), metas de la fase (Murphy, Anki, textos) y señales de alarma de la sección 11 |
| 2.0 (b2-v1) | 7 dic 2026 | Cambio al plan Cambridge B2 First v2: calendario día a día de S1 a S59, modo mínimo, cuaderno de errores, resultados, «Copiar para Claude». Los datos del B1 se borran desde un aviso en Hoy (con copia opcional) |
| 1.7.1 (b1-v11) | 18 oct 2026 | Corrección: si tras «Hecha» o la pulsación larga se cancela la hoja (Cancelar, atrás o Escape), la ficha vuelve a como estaba. Guardar la deja hecha |
| 1.7 (b1-v10) | 18 oct 2026 | Modelo 3 «Ficha en mano»: en Hoy, la ficha que toca sale grande con los botones «Hecha» y «Anotar resultado», después va la cola y las hechas se pliegan en una línea. Ruta en 30 filas verticales por fase, con las horas en la misma fila. Cabecera de Hoy en una línea. Copia de la 1.6 en la rama `copia-v1.6-antes-rediseno` |
| 1.6 (b1-v9) | 18 oct 2026 | Recupera notas, racha de Anki, resumen de hoy, tendencias y resumen global (perdidos el 8 oct). Listening medido con dictado o preguntas. Criterios con el formato real del examen. Gramática B1 completa. Importación segura. Aviso de versión nueva |
| 1.5 (b1-v8) | 18 oct 2026 | Unidad de Murphy por día y recuperación de S2 |
| 1.5 (b1-v7) | 8 oct 2026 | Reparto comparado con lo previsto a fecha de hoy; segundo episodio de listening |
| 1.4 (b1-v6) | 2 oct 2026 | Notas, racha de Anki, tendencias |
