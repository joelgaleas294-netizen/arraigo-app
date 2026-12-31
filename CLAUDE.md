# ARRAIGO (arraigo-app) — reglas de programación

## Cada informe sigue la estructura de la norma que aplica (14/12/2026, pedido de Joel Galeas)
Todo informe que la plataforma emita recorre, punto por punto, el contenido que exige su norma y muestra al inicio la
tabla de cumplimiento (contenido, estado, dónde está en el informe). Si falta un contenido obligatorio, el informe sale
como borrador y no declara conformidad.

| Estudio (selector «Estudio» de la barra superior) | Norma y cláusula del informe | Implementación |
|---|---|---|
| Huella de producto | ISO 14067:2018 completa: cláusulas 5 a 8 y anexos A, B, C y E (no solo 7.2 y 7.3) | `vistaInforme()`, `infSecciones()`, `INF_REQ`, `infCumplimiento()` |
| Inventario de la organización | ISO 14064-1:2018, cláusula 9.3.1, literales a) a t) | `contenido9311()`, `repInforme14064()` |
| ISO 14064-2 (antes «Biomasa de sombra») | ISO 14064-2:2019, cláusula 6.13 b), contenidos 1 a 15 | `contenido613()`, `reporteBiomasa()` |
| Neutralidad · ISO 14068 | ISO 14068:2026, cláusula 12, con ISO 14067 o 14064-1, 14064-2 y 14064-3 | `neuRequisitos()`, informe `ici` variante `n68` |

- Al agregar o cambiar un informe, se actualiza su tabla de cumplimiento y su prueba en `pruebas/`.
- Textos de las normas (18/12/2026, aportados por Joel Galeas para consulta): INTE/ISO/IEC 17029:2019, ISO 14065:2020,
  INTE/ISO 14064-1:2019, INTE/ISO 14067:2019, ISO 14064-2:2019, INTE/ISO 14068-1:2025, INTE/ISO 14064-3:2019, INTE/ISO 14066:2025
  (consulta), ISO 14044:2006 e ISO 14040. Licencia de un solo usuario: se consultan en la sesión de trabajo y nunca se suben al
  repositorio, a `sg/` ni a la plataforma; los informes citan la cláusula y resumen, no copian el texto. ISO 14068:2026 tiene el
  mismo contenido que ISO 14068-1:2023 (solo cambió número y título), así que las cláusulas 4 a 13 de la INTE 14068-1 aplican.
- PAS 2060 fue retirada por BSI el 30/11/2025; la sustituyó ISO 14068-1:2023, a su vez reemplazada por ISO 14068:2026
  (septiembre de 2026). Las remociones se informan aparte y, por defecto, no se restan; el criterio se justifica en los
  informes (ISO 14068, 8.1; ISO 14067, 6.4.9.6). Solo la neutralidad puede restarlas, con las cinco condiciones de `neuRemCond`.

## Inventario ISO 14064-1 (control operacional)
- Es un programa con panel y menú propios, como la biomasa, y usa la misma captura (facturas, fuentes, evidencias) de
  la huella del mismo año. La elección queda en cada equipo (`normaEst()`, localStorage).
- Las fincas de los productores no son de la organización: la aplicación de compost y todo lo que ocurre en ellas es
  indirecto, categoría 4 (`catInv()`). Solo una finca propia o arrendada, declarada como unidad operativa con control
  «Sí», pasa a la categoría 1. El compostaje en la compostera de la organización es directo, categoría 1.
- Año base: en «Período, año base y recálculo» se declara el inventario del ciclo anterior por categoría y por fuente,
  a mano o leído por la IA de un reporte o documento interno (`abLeerIA`), con confirmación antes de guardar; va al
  informe (literal k) y se compara con el período actual.
  Si el año base ya está en ARRAIGO, sus cifras se traen de ese estudio: cada estudio guarda al cargarse su resumen con
  las reglas de ISO 14064-1 (`S.perfil.invResumen`, `invResumenCalc`); `abTraer` lo lee del servidor o, si falta, abre ese
  estudio, lo calcula y vuelve. Siempre con vista previa y confirmación.
- Indirectas aguas arriba y aguas abajo (15/12/2026, pedido de Joel Galeas): cada fuente de las categorías 3 a 6 se
  ubica en su subcategoría del anexo B (`INV_SUB`, propuesta por tipo de fuente en `INV_SUB_ID`, la fabricación de
  insumos y las fincas de productores en 4 a) bienes comprados) y con ella en su sentido en la cadena. El responsable la
  confirma o la cambia en «Inventario por categoría» (`S.perfil.invSub`, con bitácora). `invCadena()` da los totales
  aguas arriba y aguas abajo (solo categorías que se informan; las no significativas aparte); va en la vista, en el
  informe ISO 14064-1 (9.3, literal j) y en el informe interno. Prueba: `pruebas/inventario-aguas.cjs`.
- Categorías 3 a 6 según la matriz de significancia (cláusula 5.2.4, POE-001); CO₂ biogénico aparte (anexo D).
- El flujograma de emisiones va siempre en el inventario, igual que en la huella: en el menú «Definir el inventario» y
  como apartado del informe ISO 14064-1, para dar contexto al lector y al verificador.
- La matriz de significancia es una pestaña propia de «Definir el estudio» (huella, `sigm`) y de «Definir el
  inventario» (`invsig`).
- Matriz de la huella editable (15/12/2026, pedido de Joel Galeas): cada fuente se arrastra a otra celda o se reclasifica
  en la tabla «Clasificación de cada fuente» con justificación (`S.perfil.sigAjuste`, `sigAjustar`); la acción de cada
  celda se reescribe (`S.perfil.sigConsigna`, `sigConsignas`). El ajuste manda sobre el cálculo en `sxDatos` (quedan
  `magC` y `calC` como lo calculado), va a figuras e informe y se anota en la bitácora. Prueba `pruebas/matriz-editable.cjs`.
- Matriz de evaluación por criterios del inventario (`invsig`) editable por completo (15/12/2026, pedido de Joel Galeas):
  magnitud ajustable («Calculada» o baja, media, alta; `g.mag`, `x.magC`, `x.magAj`) con aviso si falta la justificación;
  la escala de cada criterio se reescribe (`S.perfil.sigCritTxt`, `sigCrit()`); en la matriz de magnitud e influencia cada
  fuente se arrastra a otra casilla (cambia magnitud e influencia). Todo va a la bitácora. Prueba `pruebas/matriz-criterios.cjs`.

## Documentos que genera la plataforma
- Todo documento (informes, POE) sale con la hoja membretada de JJ Global, formato JJG-SGC-FOR-001: tabla de control con
  solo la insignia de ARRAIGO a la izquierda (19/12/2026, pedido de Joel Galeas: sin el sello de JJ Global, para que no se vea
  amontonado; también en Word, Excel, la hoja de la neutralidad y los Word y PDF de `sg/`), sistema y título al centro, código, versión, vigencia y página a la
  derecha; pie con línea dorada, contacto y leyenda de documento controlado (`isoCabHTML`, `isoPieHTML`).

## Panel de la Medición 2026 (biomasa, 14/12/2026)
- Siete pestañas: Resumen (A ficha del estudio, B avance de campo), Campo, Parcelas, Mapa, Resultados (tablero, C por
  estrato, E composición de la sombra), Calidad (D estadística, F alertas, G trazabilidad) e Informe (tabla 6.13 b).
- La cifra que se contabiliza es el límite inferior del intervalo al 90 % de las parcelas CERRADAS (`bioLevStats()`);
  la media es referencia. Una parcela abierta no entra en resultados, toneladas del proyecto ni informe.
- «Panel» del menú lleva, en la Medición 2026, a la portada del estudio (`bioPanelHTML`, BIO.tab 'pan'): estado por
  etapas, existencia por parcela, avance, calidad, pisos, especies y accesos a las secciones.
- Discrepancias de campo (14/12/2026, pedido de Joel Galeas): una parcela atípica (fuera de Q1 − 1,5·RIC o Q3 + 1,5·RIC)
  no se borra ni se corrige a ojo. En Calidad, «Discrepancias de campo por aprobar» (`bioLevDiscHTML`) pide la
  justificación (mínimo 20 caracteres) y la aprueba (`q.discrepancia`, bitácora). La alerta pasa a verde
  (`bioDiscAprobada`); la aprobación queda ligada a la cifra y caduca si cambian los datos. Prueba:
  `pruebas/discrepancia-parcela.cjs`.
- Ecuaciones alométricas usadas y su fuente (16/12/2026, pedido de Joel Galeas): apartado H en Resultados
  (`bioLevEcuHTML`, `bioEcuUso`) con cada ecuación aplicada a las parcelas cerradas: nombre, publicación, nivel, zona y
  muestra de ajuste, expresión y coeficientes, rango de DAP válido y observado, árboles fuera de rango, especies, árboles,
  parcelas y biomasa aportada. Botón «Excel de ecuaciones alométricas» (`bioEcuExcel`): hojas «Ecuaciones usadas» y
  «Árboles por ecuación» con el cálculo de cada árbol. Prueba: `pruebas/ecuaciones-usadas.cjs`.
- Meta de error del estudio por defecto ± 10 % (`bioMetaU()`). En el mapa, el color por existencias usa verdes; el rojo
  queda para las emisiones.

## Textos de pantalla y documentos (14/12/2026, pedido de Joel Galeas)
- Redacción humanizada y natural, en español, como la escribiría una persona: palabras completas en encabezados (nada de
  «Mag.», «Infl.»), sin símbolos decorativos ni de código (estrellas ★, flechas →, ×) en lo que ve el usuario.
- Todo texto y toda tabla deben caber en el panel de la vista sin cortarse ni obligar a desplazar a lo ancho en una
  pantalla de computadora: agrupar columnas, permitir saltos de línea en los encabezados y usar campos de varias líneas
  para las justificaciones.

## Reglas que hace cumplir el servidor de Origen (18/12/2026, pedido de Joel Galeas)
- `lib/arraigo-protecciones.ts` en jjglobal-sgd, llamado desde /api/arraigo/db: una parcela cerrada de la Medición 2026 no
  cambia sus datos de campo (`firmaCampo`: finca, superficie, medidor, fecha, visita, esquinas y árboles) sin reabrirse con un
  motivo nuevo en `reaperturas`; solo la reabren y corrigen el autor (`medidor`), el administrador de la empresa o JJ Global;
  no se elimina (salvo JJ Global). Lo calculado (densidad, grupo) y la aprobación de discrepancias sí pueden cambiar.
  `protegerEmitidos` restituye las declaraciones (`neu.decEmit`) y constancias (`perfil.remConst`) emitidas: solo se agregan
  nuevas o se marcan reemplazada o anulada. `borradoProhibido`: bitácora y documentos con emisiones no se eliminan.
  Pruebas: tests/seguridad-arraigo-protecciones.test.ts. Si se agrega un documento emitido, se protege aquí también.
- Cuando el servidor rechaza un cambio de parcela, ARRAIGO muestra el motivo, lo anota en la bitácora y recarga (`protMsg`).

## Registro de documentos emitidos (vista `emi`, 18/12/2026, pedido de Joel Galeas)
- «Documentos emitidos» en el grupo Sistema de gestión de los cuatro estudios (`vistaEmitidos`, `emiLista`): informes
  internos (S.ici, S.iciInv, S.iciN68) con versión aprobada, actas, declaraciones (S.neu.decEmit) y constancias
  (S.perfil.remConst), con código, versión, fecha, quien, estado y renovación de las declaraciones (fin del período más un
  año, `emiRenov`); `emiAvisos` avisa a 90 y 30 días y al vencer (también en el menú de la neutralidad). Prueba:
  `pruebas/documentos-emitidos.cjs`. Un documento emitido nuevo se agrega a `emiLista`.

## Línea de pasos del estudio (18/12/2026, pedido de Joel Galeas)
- En la huella y el inventario, arriba de las vistas de trabajo (`RUTA_VISTAS`): Definir, Capturar, Calcular, Revisar,
  Informar y Verificar, con estado calculado (`rutaPasos`, memo) y clic para ir; se inserta en `pintar` (`rutaEstudio`). La
  neutralidad usa su línea de 12 pasos y la Medición 2026 su portada. Sin símbolos: el paso listo va en verde con su número.
  Prueba: `pruebas/ruta-estudio.cjs`.

## Pruebas
- `node pruebas/correr-todas.cjs [filtro]` corre todas (dos a la vez, tiempo límite, lista de fallas); con CHROME definido
  usa ese navegador (todas las pruebas lo aceptan). GitHub las corre en cada cambio (.github/workflows/pruebas.yml).
  `.vercelignore` deja fuera de la publicación las pruebas, .github y este CLAUDE.md.
- Todo el programa vive en un solo archivo con funciones globales: antes de crear una función, buscar que el nombre no
  exista (`grep -o "^function nombre" index.html`). El 15/12/2026 dos `abGuardar` (año base del inventario y año base 2025 de
  la biomasa) se pisaban; la del inventario pasó a `abInvGuardar`.
- `pruebas/medicion2026-panel.cjs`, `pruebas/inventario-14064.cjs`, `pruebas/biomasa-informe-14064-2.cjs`, `pruebas/yute-consolidado.cjs` y el resto de
  `pruebas/` se corren con Playwright antes de publicar.
- Cada publicación sube la versión de caché en `sw.js`.
- `pruebas/nombres-unicos.cjs` (15/12/2026) falla si dos funciones de nivel superior comparten nombre: la segunda
  reemplaza a la primera sin aviso. Las cinco repeticiones antiguas están anotadas en la prueba (JJG-ARR-INF-001, brecha 4).

## Informe interno de control (vista `ici`, 14/12/2026, pedido de Joel Galeas)
- Existe en los tres estudios, como el informe interno de Origen para Fairtrade u orgánico: criterio por criterio de la
  norma, con guía, borrador escrito con los datos («Actualizar con los datos»), redacción editable, documento de soporte,
  flujo borrador, revisión y aprobación, dictamen y acta. Secciones: huella `ICI_SEC` (ISO 14067), inventario
  `ICI_SEC_INV` (ISO 14064-1, 9.3.1), biomasa `ICI_SEC_BIO` (ISO 14064-2, 6.13 b). `iciTipo()` decide por el estudio.
- Cada informe se guarda aparte: huella y biomasa en `S.ici` (cada uno en su proyecto), inventario en `S.iciInv`
  (documento gestion/ici). Códigos INF-CI-, INF-CI-INV- e INF-CI-BIO-. Prueba: `pruebas/informe-interno-normas.cjs`.
- Al cambiar los contenidos de una norma (contenido9311, contenido613), se revisan también sus secciones aquí.
- Pantalla con la estructura del informe de inspección interna de Origen: encabezado (código, formato, norma, estado),
  botones Informe (PDF), Acta y Excel, pestañas por norma, barra «Informe X % completo», indicadores, «Resultados del
  período» y «Lo que falta», y dos columnas: índice fijo («Datos y tablas», «Redacción», «Cierre», con completa, en curso o
  vacía) y tarjetas. Variantes (`ICI_VAR`, `iciVar`): huella h67 (ISO 14067), inventario i64 (ISO 14064-1), biomasa b64
  (ISO 14064-2) y neutralidad n68 (ISO 14068, en el estudio `neu`). Las variantes h68 e i68 (ISO 14068-1) quedaron fuera
  del menú el 14/12/2026 por pedido de Joel Galeas: la neutralidad vive en un solo lugar. La tabla «Cumplimiento de la norma»
  (`iciCriterios`, `I.crit`) propone el estado con los datos y el control interno lo confirma.
- La neutralidad se trabaja solo en el estudio `neu`; las remociones no se restan.
- Todo informe interno se amarra a ISO 14064-3:2019 (pedido de Joel Galeas): grupo «Verificación ISO 14064-3» en el
  índice con planificación (nivel de aseguramiento, objetivos, criterios, alcance, materialidad, equipo e independencia),
  análisis estratégico y riesgos (`v3Areas`), plan de muestreo y pruebas (`v3Proponer`), errores frente a la materialidad
  (`v3Errores`) y opinión con revisión independiente y hechos posteriores (`v3OpinionTexto`); y siete secciones
  (`ICI_SEC_V3`) antes de «Decisión del comité». Datos en `I.v3`. Sin opinión no se envía a revisión. Es verificación
  interna: no sustituye al organismo acreditado (ISO 14065, ISO/IEC 17029).
- Cada sección se presenta como hoja de trabajo de un organismo certificador (14/12/2026, pedido de Joel Galeas):
  número, título, cláusula de la norma (`iciClausula`), estado y última edición (`I.edit`); «Lo que exige la norma» siempre
  visible; texto en hoja Times New Roman justificada con conteo de palabras y de datos entre corchetes (`iciCuenta`);
  evidencia de soporte y revisión de la sección (Conforme, Con observación, No conformidad, `I.rev`, también en revisión).
- Bloque 1 de calidad del informe interno (15/12/2026, pedido de Joel Galeas, igual en h67, i64, b64 y n68): cada cifra en
  t CO₂e que cita la redacción se coteja con los datos del estudio (`iciValores`, `iciCifras`) y se liga a su evidencia
  (tabla «Cifras citadas y su evidencia» en cada sección); las que no coinciden van a «Lo que falta» (`iciConciliacion`).
  Las pruebas de cotejo, de parcelas y de créditos eligen la muestra al azar con semilla registrada (`v3Seleccionar`,
  `v3Tam` según el riesgo) y el error se proyecta a la población (`v3EvalSel`); el resultado y el error de esas pruebas
  los calcula ARRAIGO (`v3ResP`, `v3ErrP`). Al aprobar se guarda `I.foto` (`iciFotoTomar`) y, si la cifra verificada
  cambia después, el informe avisa (`iciFotoDif`). Prueba: `pruebas/informe-interno-bloque1.cjs`.
- Las secciones usan el id `ici-s-<sección>` (no chocan con las tarjetas). El índice salta con `iciIr`, que descuenta la
  barra superior, y resalta la parte a la vista al desplazarse.

## Sistema de gestión (vista `sgd`, menú lateral, 14/12/2026)
- Grupo «Sistema de gestión» en el menú de todos los estudios: POE (`SG_DOCS` con tipo 'poe'), manuales (tipo 'man') y
  documentos vinculantes (`SG_VINCULANTES`, solo la cita: el texto de las normas ISO no se distribuye; el protocolo
  confidencial no se lista). Abajo, los documentos propios del proyecto (carpeta 10 del Archivo de evidencias).
- En la biomasa no aparece el Archivo de evidencias de la huella ni el aviso «medición propia» de la vista (lo declara
  el encabezado). En computadora el interruptor Huella/Biomasa se oculta: el estudio se elige en la barra superior.

## Archivos del Sistema de Gestión (carpeta 10)
- Los procedimientos (POE) del programa viven en `sg/` (Word y PDF) y se registran en `SG_DOCS` con el tipo de estudio al
  que aplican (huella, inv, bio). La carpeta 10 «Archivos del Sistema de Gestión» aparece en todo proyecto y muestra
  primero los del estudio elegido; los informes los citan en «Sustentos metodológicos» (`sgSeccionRep`).
- `sg/` está protegido por la sesión (middleware). Un POE nuevo: archivo en `sg/`, entrada en `SG_DOCS` y su prueba.
- JJG-ARR-POE-002: materialidad del inventario (umbral 5 % del protocolo). Omisiones contra el total del período
  (`matBasePeriodo`); recálculo contra el inventario del año base (`matBaseRecalculo`); el peso de cada exclusión se declara
  en por ciento y el acumulado es la suma de esos por cientos (`pesoExclusiones`); tarjeta `matTarjetaHTML`.
- JJG-ARR-POE-003: carga de evidencias al portal («Subir factura» y «Cargar documento»), huella e inventario. Si cambia el
  flujo de captura o de lectura asistida, se actualiza este POE.
- JJG-ARR-POE-004: muestreo y medición de parcelas permanentes de biomasa de sombra (estudio bio). Generado con la hoja
  membretada de POE-002 como plantilla (encabezado y pie) y convertido a PDF con LibreOffice.
- JJG-ARR-POE-005: selección y asignación de la ecuación alométrica por especie y por Tier (`ecuacionDe`, `descuentoEcu`,
  `bioTier`). Si cambia la jerarquía, los rangos o los descuentos, se actualiza este POE. Generadores en el mismo estilo.
- JJG-ARR-POE-006: descuentos por intervención de la sombra (GRUPOS A a F, CLASES I0 a I5, tabla DESC, `descuento()`), con
  figuras. En la biomasa (porTier) el nivel de la ecuación se declara y no se descuenta; POE-005 va en versión 02 por eso.
- Grupo funcional por especie (14/12/2026): `bioGrupoDeNombre()` resuelve la especie por el nombre común (variantes y
  apellidos incluidos); sin coincidencia se usa el grupo A (conservador), nunca B ni 0 %. La ficha de la Medición 2026
  muestra el grupo y los porcentajes mientras se escribe (`bioLevIntHTML`) y `bioLevSync` reasigna los árboles guardados.
- `ARB_HN` (14/12/2026): 93 árboles registrados en Honduras con nombre común y científico, de ICF (Inventario 2005-2006),
  ESNACIFOR/UNACIFOR con la OIMT, COHDEFOR/FAO y Zamorano; `bioArbHN` los busca después del catálogo. Si la especie no
  está en `ESP`, se usa la densidad media del grupo (`rhoGrupo`) y queda declarado.
- Fuentes del catálogo de especies (14/12/2026, pedido de Joel Galeas: nada con «Catálogo de ARRAIGO» como única fuente):
  densidad de la Global Wood Density Database v2 (Fischer y otros 2026, conjunto wsg_estimates de BIOMASS 3.0.2), especie,
  si falta media del género y si falta de la familia; Pinus oocarpa y Grevillea robusta conservan su publicación regional.
  En `ESP` el campo 4 es la fuente de la densidad y el 5 la del nombre; en `ARB_HN` el 3 es la fuente del nombre, el 4 la
  densidad y el 5 su fuente. Solo se citan documentos cotejados (ICF 2006 y 2019, FAO, ESNACIFOR/OIMT, PROINEL, FHIA,
  Zamorano, Ceiba 2018, Winrock); un nombre sin registro se declara así. `bioLevSync` actualiza la densidad guardada.
- JJG-ARR-LST-001 (carpeta Manuales, bio): listado de especies por grupo funcional con nombre común, científico, densidad y
  fuente, en hoja membretada. Si cambian `ESP`, `ARB_HN` o un grupo, se regenera y sube de versión.
- La vista Sistema de gestión muestra solo los documentos del estudio abierto.
- Plásticos de empaque con DESNZ 2026 (15/12/2026, pedido de Joel Galeas): big bag con PP (incl. forming) 2 575,25 kg CO₂e
  por tonelada; bolsa hermética con el más alto de los comparables, HDPE (incl. forming) 3 092,89 (LDPE y LLDPE 2 963,59).
  Se cita la edición y el valor anterior (2023: 3 090,82). Catálogo `big_bag`, `bolsa_hermetica` y `MAT_EMP`.
- JJG-ARR-POE-007: selección del factor de emisión por origen (dato propio, N1 nacional, N2 regional, N3 IPCC con descuento
  conservador) y por Tier; modo estricto de país (`admisibleFactor`, `derivadaKm`, `proxyAut`). Si cambia esa lógica, se
  actualiza este POE. Antes de numerar un POE nuevo, revisar `SG_DOCS` en origin/main: varias sesiones publican POE.
- La descripción de cada fuente (pie de la tabla de cálculo, `cxFactorTexto`, y fichas, `capFormula`) dice el factor exacto
  utilizado con su unidad (kg CO₂e por unidad), la conversión y el ajuste si los hay, y luego la fuente, el año y el nivel
  (15/12/2026, pedido de Joel Galeas). Prueba: `pruebas/factor-en-fuente.cjs`.
- «Cómo se obtuvo este factor» (`facComoHTML`, `facComoPasos`, 15/12/2026, pedido de Joel Galeas): en la ficha de la fuente y en el
  pie de la tabla de cálculo. La red de Honduras (`RED_HN` por año) muestra la cuenta completa del promedio con el IEASEN:
  generación neta, combustible, energía, emisiones con el IPCC 2006 y el AR6, y división (0,364 en 2025; 0,397 en 2024).
  Si cambia el IEASEN o el factor, se actualizan juntos el catálogo y `RED_HN`. Los demás factores muestran su campo `doc`.
- Evidencias de la ficha de cada fuente (15/12/2026): Origen suma los adjuntos de `evi` por identificador (`unirEvidencia`)
  y respeta `quitados`, que `quitarAdjunto` anota; `eviRecuperar` devuelve a su fuente, una vez por estudio, los archivos que
  quedaron fuera (en el equipo o en el almacén con la etiqueta de la fuente) y lo deja en la bitácora. La ficha muestra
  además las facturas de la fuente en «Facturas y registros» (`eviFacturasHTML`). Prueba: `pruebas/evidencia-fuente.cjs`.
- JJG-ARR-POE-008: identificación, clasificación y selección de las fuentes de emisión (límites, búsqueda por flujograma,
  compras y catálogo, clasificación por categoría, subcategoría del anexo B y sentido, significancia, exclusiones, vacíos).
  El informe declara cómo se hizo con los datos del estudio (`fuentesSeleccionTexto`, `fuentesSeleccionTabla`): apartado 5.2 del
  informe ISO 14064-1, límite del sistema (3.2) del informe ISO 14067 y sección «Límites de informe» del informe interno.
  Generador en /home/claude/poe (poe8.js, cuerpo8.js). Prueba: `pruebas/seleccion-fuentes.cjs`.
- Los POE, manuales y textos del programa son generales para todos los proyectos (15/12/2026, pedido de Joel Galeas): no
  mencionan ni toman como ejemplo a una organización ni a un país en particular; los ejemplos se escriben para café y cacao
  en general. Solo el pie del membrete lleva los datos de JJ Global.
- Fecha única de los POE 001, 002, 003, 007 y 008 (15/12/2026, pedido de Joel Galeas): versión 01, vigencia 10/12/2026 y una
  sola fila en el control de cambios con esa fecha (generadores en /home/claude/poe; `SG_DOCS` con fecha '2026-12-10').
- JJG-ARR-POE-001: evaluación de la significancia de las emisiones indirectas (ISO 14064-1, 5.2.4).

## Neutralidad de carbono · ISO 14068 (estudio `neu`, 14/12/2026, pedido de Joel Galeas)
- Cuarta opción del selector «Estudio» (`normaEst()==='i14068'`, `modoNeu()`), sobre el proyecto y la captura de la huella.
  La biomasa se muestra como «ISO 14064-2» en el selector, el interruptor y el menú.
- Menú propio por etapas del proceso (`NT_PASOS`, `navNeuHTML`), vista `neu` con `NT.tab`: ruta (etapas, requisitos,
  normas de referencia y conceptos), compromiso (cl. 6), objeto y límite (cl. 7), huella (cl. 8, ISO 14067 o 14064-1),
  remociones ISO 14064-2, plan (cl. 9), reducciones (cl. 10), créditos (cl. 11, criterios `NT_CRIT`), balance,
  informe (vista `ici`, variante `n68`, secciones `ICI_SEC_N68`), validación y verificación (ISO 14064-3, 14065, 14066,
  ISO/IEC 17029) y declaración (cl. 13, ISO 14021).
- Datos en `S.neu`; informe en `S.iciN68`; ambos en el documento gestion/ici. Campos con `data-ruta="neu.x"`.
- Reglas: existencias nunca en el balance; remociones aparte y sin restar por defecto (ver abajo); ajuste conservador por incertidumbre; un
  crédito cuenta solo con los seis criterios, serie y fecha de retiro. La declaración se habilita sola cuando los ocho
  requisitos se cumplen, incluida la verificación de tercera parte favorable; si no, todo es informe preparatorio.
- Único lugar de la neutralidad: no se agregan pestañas de neutralidad a la huella ni al inventario.
- Presentación de documento controlado (14/12/2026, pedido de Joel Galeas: programa de alto nivel, elegante): línea de 12
  pasos clicable arriba (`neuCab`); cada paso es una hoja (`.neu-papel`) en Times New Roman con encabezado de control
  (programa, paso, título, referencia normativa `NT_REF`, estado del paso y de la declaración), nota orientativa plegada
  (`neuQue`), secciones numeradas (`neuTarjeta`), campos en ficha de dos columnas (etiqueta y valor), «Revisar la
  redacción» como enlace discreto y pie con paso anterior y siguiente (`neuPie`). Nada de cajas enormes ni botones a lo ancho.
- Portada «Ruta hacia la neutralidad» (15/12/2026): membrete con la insignia de ARRAIGO, cifras con
  barra superior de color, anillo de requisitos, barra de balance (huella frente a créditos válidos), requisitos numerados
  con estado y la jerarquía de gestión dibujada como pirámide (reducir, aumentar remociones, compensar, verificar).
- `limpiarRemo` (limpieza antigua que borra tarjetas con «remociones» o «existencias») no toca `v-neu` ni `v-ici`.
- Sistema de gestión propio por estudio: los POE y manuales no se heredan de otro estudio (`SG_DOCS.aplica`); los
  documentos propios de la carpeta 10 quedan marcados con el estudio en que se cargan (`arcNuevo().estudio`,
  `arcDelEstudio`); los anteriores, sin marca, son de la huella y del inventario.
- Declaración imprimible propia (17/12/2026, pedido de Joel Galeas): en el paso 12, tarjeta «Documento de la declaración»
  (`neuDecHTML`). Documento en hoja membretada (`neuDecDocHTML`, datos de `neuDecDatos`): declaración, organización, objeto y
  período, huella, reducciones, créditos válidos retirados con serie, remociones aparte, verificación, compromiso y metas,
  informe de respaldo, alcance y limitaciones (ISO 14021) y firma de la alta dirección. Sin los ocho requisitos sale como
  «Proyecto de declaración» con la marca «BORRADOR, NO DECLARABLE» y la lista de lo pendiente. Con ellos se emite
  (`neuDecEmitir`, código DEC-NEU-<estudio>-<año>, versión, bitácora); los datos quedan congelados en `S.neu.decEmit` y
  una emisión nueva reemplaza a la anterior. Prueba: `pruebas/declaracion-neutralidad.cjs`.
- Remociones en la huella (18/12/2026, pedido de Joel Galeas; ISO 14068, 3.2.4, 8.1 y 10.2): por defecto no se restan y
  `neuRemJust` justifica el criterio en el informe n68 (cuantificación y remociones) y en la declaración; la huella ISO 14067
  lo justifica con `hueRemJust` (6.4.9.6, apartado «Uso del suelo» y narrativa nBiogenico). Se restan solo si `neu.remIncluir`
  es «Sí» y se cumplen las cinco condiciones de `neuRemCond`: dos remediciones (`remCiclos`), verificación de tercera parte del
  ISO 14064-2 (`remVerOrg`, `remVerFecha`, `remVerConcl` favorable), constancia vigente con reserva y cifra igual a lo asignado
  a la neutralidad, lo de terceros fuera, y reversiones del período declaradas (`remRev`, se suman). `neuBalance` da `E` (sin
  restar), `En` (neta), `inc`, `remInc` y `rev`; la huella por compensar sale de `En`. Pantalla: tarjeta «Remociones en la
  huella» (`neuRemHTML`) en el paso 5. Prueba: `pruebas/remociones-neutralidad.cjs`.
- Prueba: `pruebas/neutralidad-14068.cjs`.

## Año base 2025 y remedición (biomasa, 15/12/2026, pedido de Joel Galeas)
- Las boletas en papel del año base 2025 se tabulan en «Año base 2025» (menú lateral de la Medición 2026, BIO.tab 'ab',
  `abVistaTab`, `abFormHTML`); la remoción por pares está en «Remedición y remoción» (BIO.tab 'rmd', `abVistaRmd`).
- Cada boleta es una parcela con id «ab25-…» y la marca `ab25`, guardada en la colección de parcelas pero apartada en
  `S.ab25` (no en `S.parcelas`), para que no entre en ningún otro cálculo. El cálculo es el mismo de la Medición 2026
  (`abCalcQ` sobre `bioParcelaCalc`); la medida se anota como circunferencia o DAP según la boleta (`q.medida`).
- Estados: borrador, tabulada y revisada; la revisa una persona distinta de quien tabuló. Toda corrección de una boleta
  tabulada o revisada la devuelve a borrador y queda en la bitácora.
- Remoción por parcela = (existencia 2026 − existencia 2025) por ha ÷ años entre fechas (`abPar`), con desglose por número
  de árbol (crecimiento, pérdida, ingreso). Contabilizable: límite inferior al 90 % de los pares válidos (boleta revisada,
  parcela 2026 cerrada, al menos medio año), nunca negativo (`abRemocion`). Se informa aparte, sin restarse.
- Prueba: `pruebas/anio-base-2025.cjs`.
- Límites de campo en la Medición 2026 (15/12/2026): más de 400 cm de circunferencia, más de 35 m o menos de 1,3 m de altura
  no se guardan sin justificación escrita (`t.justMedida`, bitácora); la Calidad marca en rojo el árbol que pesa más de la
  mitad de su parcela.
- Reabrir una parcela cerrada para corregirla (15/12/2026, pedido de Joel Galeas): botón «Reabrir» en la tabla de Parcelas y
  «Reabrir para corregir» en la ficha. Solo quien la reportó (`q.medidor`), el administrador de la empresa (rol `admin`) y el de
  JJ Global (rol `jj` o superadmin) (`bioRolAcceso`, `bioEsAutorParcela`, `bioPuedeReabrir`). Pide el motivo, va a la bitácora
  y a `q.reaperturas`; mientras está reabierta solo ellos la modifican (`bioPuedeEditarParcela`, también en
  `bioLevGuardarArbol`). Se corrigen productor y lugar (`bioLevCabHTML`, `bioLevCabGuardar`) y cada árbol (nombre,
  circunferencia o DAP, altura). Una parcela cerrada no se modifica sin reabrirla. Prueba `pruebas/parcela-reabrir.cjs`.
- Polígono de la finca en el mapa (16/12/2026, pedido de Joel Galeas): botón «Polígonos de fincas» en el mapa de la biomasa
  (`bfpPanelHTML`): elige qué fincas se ven (todas, ninguna o una), carga el contorno completo de la finca desde KML, KMZ,
  GeoJSON, GPX, WKT o lista de coordenadas (`bfpTexto`, `bfpParse`, con confirmación y aviso si el contorno queda lejos de las
  parcelas) o lo dibuja tocando el mapa. Se guarda en `f.poligono` (anillos, ha, fuente, archivo, fecha, quien; bitácora).
  `bfpVerif` comprueba centro, esquinas y árboles: lo que queda fuera se marca en rojo en el mapa, en la ficha y como alerta
  grave en el control de calidad (`bioLevAlertas`); sin polígono, alerta ámbar. Prueba `pruebas/finca-poligono.cjs`.
  Las ventanas de confirmación (`#dialogo`, z-index 9600) y los avisos (`.msg`) van por encima del mapa, también en pantalla
  completa; `.blm-marco` aísla las capas de Leaflet (`isolation:isolate`). Antes el diálogo quedaba detrás y la pantalla se trababa.
- Constancia interna de remociones (`cirHTML`, `cirEmitir`, `cirDocHTML`, en «Remedición y remoción»): remoción
  contabilizable por ha por la superficie de sombra, menos la reserva por reversión (20 % por defecto), y registro de uso
  (neutralidad, terceros, sin asignar). Se guarda en `S.perfil.remConst` del estudio ISO 14064-2; la neutralidad la trae
  con `neuTraerConstancia` (pestaña Remociones) y avisa si la cifra está escrita a mano sin constancia.
- Las funciones de este módulo no pueden llamarse como las del año base del inventario (`abGuardar`, `abTraer`…): por eso
  la de las boletas es `a25Guardar`.

## Análisis de riesgos (vista `rsg`, módulo aparte, 15/12/2026, pedido de Joel Galeas)
- Bloque propio en el menú de cada estudio (huella e inventario antes del informe interno; biomasa junto al informe; en la
  neutralidad, etapa 5). Vinculado al informe interno de la variante abierta: usa `I.v3.riesgo` e `I.v3.pruebas` con los
  mismos manejadores (`data-v3`, `data-v3act`), así que lo que se cambia aquí aparece en «Análisis estratégico y riesgos».
- Contenido: vínculo al informe (código y estado; solo lectura si no está en borrador), cifras, mapa de riesgos inherente por
  control con arrastre (`data-rsgk`, `data-rsgc`), evaluación por área con nivel y muestra (`rsgPunt`, `rsgNivel`,
  `rsgMuestra`, misma regla que `v3Tam`), método plegado y pruebas vinculadas. Prueba `pruebas/analisis-riesgos.cjs`.

## Confidencialidad de los datos (vista `conf`, 15/12/2026, pedido de Joel Galeas)
- Acuerdo JJG-ARR-FOR-001 del Programa ARRAIGO, no de una empresa (versión `CONF_VER`, texto en `confTexto(tipo)`: usuario y
  verificador). Protege los datos y la información de los clientes del programa; lo de cada empresa va en sus contratos
  aparte (pedido de Joel Galeas). Lo firma una sola vez toda persona con acceso a la plataforma y vale para todos los
  proyectos: se guarda en el espacio del programa (`CONF_PRY`, pry-programa-sg). Cada cuenta ve sus firmas; el registro
  completo, solo JJ Global. Sin nombre de empresa ni de estudio y sin puntos medios en los textos del acuerdo.
- La firma la arma el servidor de Origen (op `firmarConf` en /api/arraigo/db, `lib/arraigo-confidencialidad.ts`): cuenta,
  hora del servidor, dirección, huella SHA-256 del texto aceptado (`confSha`) y sello. Las firmas no se cambian ni se
  borran (`puedeEscribir` las rechaza); si cambia el texto, se sube `CONF_VER` y todos firman de nuevo.
- `confGate()` bloquea la pantalla mientras la cuenta no firme la versión vigente; sin conexión no bloquea.
  Es un bloqueo de la interfaz: el servidor sigue entregando los datos a quien tiene permiso.
- Módulo «Confidencialidad de los datos» en el grupo Sistema de gestión de todos los estudios: estado, firmas, constancia
  membretada (`confConstancia`) y formato en blanco. Prueba: `pruebas/confidencialidad.cjs`.

## Gestión de los archivos del Sistema de gestión (15/12/2026, pedido de Joel Galeas)
- Programa (solo JJ Global, `sgEsJJ`): editar datos, reemplazar PDF o Word, retirar, restablecer y agregar documentos;
  vale para todos los proyectos. Datos en `sistema/sgdocs` (`SGP`, `sgDocsVig`), archivos en el espacio `pry-programa-sg`
  del almacén de originales (Origen solo deja escribir a JJ Global y deja leer a toda cuenta).
- Proyecto (`puedeEditar`): sustituir un documento del programa por una versión propia (`d.sustituye`) o retirarlo
  (`S.archivo.sgRetirados`), y agregar, cambiar, reemplazar (la anterior queda «sustituido») o eliminar documentos propios
  de la carpeta 10. Los informes citan la lista vigente (`sgSustentos`). Todo va a la bitácora. Prueba: `pruebas/sg-gestion.cjs`.
- JJG-ARR-MAN-001: manual de uso de la plataforma (generador /home/claude/poe/man1.js, cuerpoM1.js, capturas en poe/man
  con un proyecto de ejemplo, nunca con datos de un cliente). Si cambia una pantalla importante, se actualiza el manual.

## Acuerdo de confidencialidad: cerrar y volver (15/12/2026, pedido de Joel Galeas)
- La ventana del acuerdo (`confGate`) tiene «Cerrar y volver al panel» arriba y junto a «Firmar»; ya no obliga a cerrar la
  sesión (queda como botón secundario). Al cerrar, `CONF.pospuesto=PRY`: se va al panel, los datos del estudio quedan
  borrosos (`body.conf-pend`, salvo confidencialidad, Sistema de gestión y proyectos) y una franja (`confFranja`, llamada
  en cada `pintar`) ofrece «Leer y firmar el acuerdo». La constancia firmada trae «Cerrar y volver a ARRAIGO».
  Prueba: `pruebas/confidencialidad.cjs`.

## Combustión estacionaria frente a móvil (15/12/2026, pedido de Joel Galeas)
- El diésel y la gasolina de bombas y plantas generadoras son combustión estacionaria (IPCC 2006, vol. 2, cap. 2) y van en
  su propio renglón: organización `diesel_gen` y `gasolina_gen` (cuadro 2.3: CH₄ 3 y N₂O 0,6 kg/TJ); fincas
  `diesel_est_finca` y `gasolina_est_finca` (cuadro 2.5: CH₄ 10 y N₂O 0,6 kg/TJ). Vehículos (`diesel_org`, `gasolina_org`,
  cuadros 3.2.1 y 3.2.2) y maquinaria móvil de finca (`diesel_finca`, `gasolina_finca`, cuadro 3.3.1) siguen aparte.
- Los clasificadores (`SINON_REN`, `CAP_CLAVES`) revisan primero lo estacionario (generador, planta eléctrica, motobomba,
  bomba con combustible). `anomaliasRaw` avisa cuando una factura de un renglón móvil dice bomba o planta generadora, y la
  carga de tablas lo marca en la fila (no bloquea). Prueba: `pruebas/combustion-estacionaria.cjs`.
- Se informa así (pedido de Joel Galeas): `combTipo(lid)` da el tipo de fuente de la categoría 1 del anexo B (1.1 estacionaria,
  1.2 móvil, 1.3 procesos, 1.4 fugitivas, 1.5 suelo; `COMB_TIPOS`). Tarjeta «Emisiones directas por tipo de fuente» en
  «Inventario por categoría» (`invCat1HTML`), tabla en el informe ISO 14064-1 (9.3) y, en el informe ISO 14067, tabla de
  combustión estacionaria y móvil con el factor usado en la sección 4.1 (`combResumenFilas`). JJG-ARR-POE-008, apartado 7.3,
  lleva la regla (versión 01, fecha única).

## La huella ISO 14067 se trabaja por ciclo de vida, no como ISO 14064-1 (15/12/2026, pedido de Joel Galeas)
- Las categorías 1 a 6 son del inventario de la organización (ISO 14064-1) y no se usan para presentar ni para delimitar la
  huella de producto. Cada fuente se ubica en su etapa (`cvEtapa`, `infEtapa`, `CV_ETAPAS`) y cada etapa en la de ISO 14067
  6.3.4: producción agrícola (adquisición de materias primas), beneficiado y preparación para la exportación (producción),
  transporte internacional (distribución), uso y fin de vida; lo que no es proceso del producto queda fuera del sistema.
- El límite del sistema se decide por etapas (`LIMITES_PROD[].etapas`, `cvClave`, `enLimiteCV`); `cats` queda solo por
  compatibilidad. La fabricación de un insumo va en la etapa del renglón que lo usa. Totales por etapa: `porEtapaCV()`.
- En la huella (`!modoInv()`): captura por etapa y tipo de insumo (`bloqueEtapas`, `renglonLineaHTML`, `subtotalGrupo`), hoja de
  cálculo, tablero, panel, declaración al cliente, figura del límite, memoria, Excel de la calculadora y del verificador,
  informe interno h67 y taller de exclusiones por etapa o por procesos (`catCab`, `catCol`, `etiquetaFuente`, `TALLER_GRP_HUE`).
  El inventario sigue con sus categorías. Prueba: `pruebas/huella-ciclo-vida.cjs`.

## Asignación entre el café exportable y los coproductos de la reclasificación (17/12/2026, pedido de Joel Galeas)
- ISO 14067, 6.4.6: la huella no se asigna toda al café exportable. Antes el porcentaje al producto principal se escribía a
  mano y venía en 100 %; ese campo ya no existe y el porcentaje se calcula (`asigDatos`, dentro de `huellaProducto`, que
  devuelve `HP.A`; `HP.asig` es el porcentaje efectivo del total).
- Orden de la norma: 1) los procesos que solo sirven al café exportable después de la clasificación van completos al producto
  (`asigExcl`, por defecto `ASIG_EXCL_DEF`: flete internacional, empaque de exportación, flete y km al puerto; editable por
  renglón en `S.prod.asigExcl`); 2) lo común hasta la trilla y la clasificación se reparte entre el café exportable
  (producción × kg por unidad) y los coproductos con valor de `S.prod.asigCo` (café de segunda, reclasificado o vendido en el
  país; el primero toma `ventaNacionalKg`) por masa o, si se declara, por valor económico (`asigPrecio` y precio de cada
  coproducto; sin precios se usa la masa y se avisa). Residuos y lo reaprovechado dentro del sistema no reciben carga.
- La suma de lo asignado a todos los productos es igual al total; la tarjeta 6 del Estudio ISO 14067 (`asigCardHTML`) muestra
  productos, procesos exclusivos, resultado, comprobación y sensibilidad (masa, económica, sin asignación). Las tablas por etapa
  y proceso del informe usan el factor de cada renglón (`asigFactorLinea`). Texto común en informes y narrativas (`asigTexto`).
  El requisito 6.4.6 queda en aviso mientras falten los kilos de los coproductos. Prueba: `pruebas/asignacion-14067.cjs`.

## Regla de categoría de producto declarada (15/12/2026, pedido de Joel Galeas)
- En «Estudio ISO 14067», tarjeta 8, se elige la RCP adoptada (`PCR_CAT`, `pcrSel`): PCR 2025:03 Alimentos y bebidas del
  International EPD System (por defecto), INTE/RCP 01:2020 Café verde de Costa Rica, otra (nombre, programa y vigencia) o
  ninguna; referencia complementaria (`pcrComp`, por defecto la INTE/RCP 01:2020), justificación (ISO 14067, 6.2) y
  desviaciones. Va al informe ISO 14067, apartado 3.2 (6.2 y 7.3 s), y a la narrativa `nPCR` con `pcrBloques`/`pcrTexto`.
  La opción antigua «Se adoptó…» se lee como «otra». Prueba: `pruebas/pcr-declarada.cjs`.

## Informe ISO 14067 con la norma completa (15/12/2026, pedido de Joel Galeas)
- El informe sigue la estructura de ISO 14067:2018 de la cláusula 5 a la 8, no solo los apartados 7.2 y 7.3: 1 organización
  (7.1), 2 principios (5.2 a 5.12), 3 método y objetivo (6.1, 6.2, 6.3.1), 4 alcance (6.3.2 a 6.3.8), 5 inventario (6.4.1 a
  6.4.9.8), 6 evaluación del impacto (6.5), 7 resultados (7.2), 8 interpretación (6.6 y anexo A), 9 revisión crítica y otros
  requisitos (8, anexos B y C, 7.4). El orden y la numeración salen de `ORDEN` al final de `infSecciones()`.
- La tabla de cumplimiento va al inicio (`infCumplimiento`, id `anCum`, sin número) con los 62 requisitos de `INF_REQ`
  (contenidos resumidos, nunca el texto de la norma); si falta uno, el informe dice que es borrador y no declara conformidad.
  Anexos del informe: A inventario de datos de actividad, B ODS. Prueba: `pruebas/informe-14067-completo.cjs`.

## Ecuación alométrica en el informe ISO 14064-2 (16/12/2026, pedido de Joel Galeas)
- El informe de biomasa (`reporteBiomasa`) lleva el apartado «Ecuaciones alométricas usadas y su fuente» después del método
  de cálculo: por ecuación, nombre, publicación y nivel, expresión y coeficientes, rango de DAP válido y observado, árboles,
  parcelas y biomasa aportada (`bioEcuUso(Q)`, el mismo cálculo del apartado H de Resultados y del Excel). El contenido 9 de
  la tabla 6.13 b) remite a él. Prueba: `pruebas/ecuaciones-usadas.cjs`.

## Excel de las parcelas con selección (16/12/2026, pedido de Joel Galeas)
- «Descargar Excel de biomasa» abre un diálogo (`bioExcel(soloId)`, `bioExcelOpcHTML`, `pedir` con `html` y `leer`): un solo
  libro con las parcelas elegidas o un libro por parcela, lista de parcelas (Todas, Ninguna) y contenido (`BXL_INC`: portada,
  resumen, productor y ubicación, hoja árbol por árbol, fórmulas, ecuaciones, parámetros, estadística). La elección se recuerda
  (localStorage `arraigo-bioexcel-inc`). Cada fila de la tabla de Parcelas tiene «Excel» para esa parcela sola.
- `bioExcelLibro(P,inc,PRX,codPar)` arma el libro; las columnas del Resumen se calculan (`RC`, `RL`), así que las fórmulas
  siguen bien sin las de ubicación. Con hojas por parcela va siempre Parámetros; sin ellas, el Resumen lleva valores.
  `bioExcelGenerar(op)` descarga sin diálogo (pruebas). Prueba: `pruebas/medicion2026.cjs` (SELX).

## Autoevaluación de cumplimiento con ISO 14067 (16/12/2026, pedido de Joel Galeas)
- El módulo «Informe ISO 14067» (vista `inf`) tiene dos pestañas (`INF.tab`): «Informe del estudio» y «Autoevaluación de
  cumplimiento» (`ae67HTML`). La autoevaluación recorre 72 criterios: los once principios (5.2 a 5.12, `AE67_PRIN`) uno por
  uno y el resto de `INF_REQ`, cada uno con su pregunta de verificación (`AE67_GUIA`). ARRAIGO propone el estado con los datos
  del apartado del informe; el evaluador lo confirma: cumple, en parte, no cumple o no aplica, con evidencia y, si falta algo,
  acción, responsable y plazo. Datos en `S.prod.ae67.c[clave]` (`ae67Clave`, ruta `ae67.<clave>.<campo>` en `ponRuta`), con
  quién y cuándo; «Aceptar la propuesta» (`ae67AceptarProp`) llena solo los no evaluados y va a la bitácora.
- Cumplimiento = (cumple + ½ en parte) ÷ aplicables; dictamen (`ae67Eval`): incompleta, no conforme, conforme con
  observaciones o conforme. Reporte membretado `abrirModal('ae67')` (`reporteAE67`): objeto, resultado y dictamen, por
  cláusula, criterio por criterio, plan de acción y alcance (revisión interna, no verificación de tercera parte).
  Si cambia `INF_REQ`, se revisan `AE67_GUIA` y esta prueba: `pruebas/autoevaluacion-14067.cjs`.
- Sin trabajo duplicado: la tabla «Cumplimiento de la norma» del informe interno de la huella (variante h67) es la misma
  autoevaluación: `iciCriterios` da los 72 criterios con id `ae:<clave>`, `iciCritReg` lee `S.prod.ae67` y el cambio en el
  informe interno se escribe ahí (estado no ↔ nocumple, evidencia ↔ obs). La tabla de cumplimiento del informe ISO 14067
  (`infCumplimiento`) muestra el resultado del evaluador cuando el criterio ya se evaluó (los principios toman el peor de
  los once). La lista de cierre (`listaCierre`) queda solo como revisión operativa del panel, ya no en el informe interno.

## Insignia del programa legible (16/12/2026, pedido de Joel Galeas)
- `INSIGNIA_ARRAIGO` (PNG 400 px, generada de `icons/arraigo-insignia.svg`): «ARRAIGO» arriba y «JJ GLOBAL» abajo en
  Montserrat gruesa y grande, aros más anchos, brote al centro. Se usa en membretes (`.iso-ins` 58 pt), firma de reportes
  (80 px / 60 pt), Word (0,75 pulgadas en el encabezado), portada, marca de agua y arranque. `MARCA_ARRAIGO` (sin letras) va en
  la barra lateral y la barra móvil (`marca-ins`, `marca-ins-cmp`, `tb-logo`), porque el nombre ya está escrito al lado.
- Prueba `pruebas/membrete-insignia.cjs`: ni el membrete HTML ni la hoja de la neutralidad ni los Word de `sg/` llevan el sello.
- Los Word y PDF de `sg/` llevan la misma insignia (se cambió la imagen y se agrandó 25 % en el encabezado, sin tocar el
  contenido ni la versión); `/home/claude/poe/INSIGNIA_ARRAIGO.png` es la nueva para los generadores.

## Actualización en segundo plano sin sacar al usuario (16/12/2026, pedido de Joel Galeas)
- La versión nueva (`/api/version`, `verComprobar`) se aplica sola solo cuando la pestaña lleva al menos tres minutos oculta
  (`VER_OCULTA`, `VER_MIN_OCULTA`) y no hay trabajo en curso (`verLibre`: cámara, lectura de la IA, facturas o cambios por
  subir, ventana abierta o campo con el cursor). Con la pestaña visible nunca recarga; queda «Versión nueva lista».
- Antes de recargar (`actualizarApp`, también el botón «Actualizar ARRAIGO») se guarda el punto de retorno en sessionStorage
  (`retornoGuardar`: estudio, vista, `sel`, `BIO`, `INF`, `NT`, altura) y al terminar el arranque se vuelve ahí
  (`retornoAplicar`, `retornoScroll`; vale seis horas y solo para el mismo estudio). Prueba: `pruebas/actualizacion-fondo.cjs`.

## Servidor propio de ARRAIGO (25/12/2026, pedido de Joel Galeas: cada programa con su servidor y sus accesos)
- ARRAIGO y Origen son independientes: usuarios, empresas, base, archivos, claves y respaldos propios. El código del servidor
  está en `servidor/src` y se une en `api/_servidor.mjs` (generado, no se edita a mano): `cd servidor && npm run verificar`.
- Interruptor: `ARRAIGO_SERVIDOR=propio` en Vercel. Sin esa variable, `api/_destino.mjs` sigue llamando a Origen. Con ella hacen
  falta el almacén Blob propio (`BLOB_READ_WRITE_TOKEN`), `AUTH_SECRET` propio (32 o más), `CRON_SECRET` y la clave de IA.
- ARRAIGO se sigue abriendo en sgd.jjglobalsa.com/arraigo-app (los equipos guardan ahí lo pendiente de subir): se acepta ese dominio
  hasta definir `ARRAIGO_DOMINIO`. En Origen, `ARRAIGO_SEPARADO=si` cierra los cambios de ARRAIGO (`lib/arraigo-separado.ts`).
- Mientras el interruptor no esté activo, un cambio de reglas del servidor se hace en los dos lados (Origen `lib/arraigo-*` y
  `servidor/src`). Al terminar la separación, se borran de Origen.
- Traslado: `TRASLADO_SECRETO` igual en ambos proyectos; botón en «Usuarios y mi cuenta» (solo JJ Global). Solo lee de Origen y
  compara cada registro por SHA-256. Se cierra solo al activar el servidor propio; después se borra la variable.
- Las empresas las crea JJ Global en esa misma pantalla. Pruebas: `servidor/pruebas` y `pruebas/servidor-propio.cjs`.

## Reingeniería por etapas (31/12/2026, pedido de Joel Galeas: «Publícalo todos me parecen perfectos tus mejoras propuestas»)

Quince mejoras aprobadas, publicadas por etapas. Etapa 1, correcciones:
- **Textos.** `limpiaTexto()` es el único lugar que limpia lo que se muestra: parte los textos con coma (nunca « · »), escribe ×
  en las fórmulas y quita las citas del protocolo interno, que es confidencial. Un observador la aplica a la pantalla y se llama
  al componer cada documento (impresión, HTML, Word, Excel, SVG). No cambia los datos guardados ni lo que el usuario escribe.
  Al escribir textos nuevos, use coma directamente; en pruebas, busque el texto ya limpio.
- **Nada del cliente en el código.** El documento propio de una empresa va en `FLU_DOC_ORG`, por siglas; los textos fijos dicen «la planta».
- **Medición por año.** El estudio de biomasa pide el año (`bioLevPedirAnio`); las parcelas llevan `anioMed` y código `M27-001`. El
  servidor numera con ese año y conserva el código de las que ya existen. El año base es `S.perfil.abAnio` (por defecto, el anterior).
- **Estudio vacío.** `sinDatosEstudio()`: sin datos no hay calificaciones, porcentajes ni hallazgos, dice «sin datos todavía».
- **Fincas y productores** siempre está en el menú. «Dashboard» se llama «Panel de resultados».
- Pruebas: `pruebas/reingenieria-correcciones.cjs`. En GitHub también corren en las ramas `reingenieria/**`.

Etapa 2, propuestas 1 a 3:
- **Arranque** (`vistaArranque`, vista `arq`): cinco preguntas o copia del año anterior sin cantidades (`arqPaquete`, listas `ARQ_PERFIL` y `ARQ_PROD`).
  Las respuestas quedan en `S.perfil.opera` y deciden las fuentes (`fuenteActiva`). Un estudio sin respuestas conserva todas.
- **Menú de ocho entradas** (`NAV_ENT`, `NAV_NOM`, `NAV_ROL`); lo nuevo se agrega ahí. `NAV_ANTES` dice dónde quedó cada pantalla.
- **Inicio** con «Lo que sigue» (`loQueSigue`, `inicioHTML`): cada pendiente lleva su botón, responsable y fecha (`S.perfil.asig`).
- **Ficha única** (`FICHA`, `vistaFicha`): cada dato se escribe una vez y `ficSeguir` lo copia a los demás lugares; si dos difieren, se elige.

Etapa 3, propuestas 4 a 7:
- **Biblioteca de factores** (`sistema/biblioteca`): versiones por país y año que solo aprueba JJ Global. El estudio guarda la que usó en
  `S.factores.bib`; una versión nueva se avisa y nunca se aplica sola. Con versión aprobada, solo JJ Global cambia el factor (`facEditable`).
- **Bandeja** (`bandejaHTML`): facturas, fotos y documentos por revisar, y lo que falta por fuente y mes. Lo que no es factura pasa al archivo.
- **Fuentes** (`fteLista`, `fteFilas`): solo las de la operación; las demás con «Agregar una fuente» (`S.perfil.fuentesMas`).
- **Cinco datos por finca** (`vistaCinco`, vista `cin`): área, cosecha, fertilizantes, abonos y pulpa. Usan los mismos campos de la finca y de sus
  insumos; solo lo nuevo va en `f.cinco`. «Traer de Origen» lee GeoJSON, CSV o Excel; las plataformas siguen separadas.
- Pruebas: `reingenieria-arranque.cjs` y `reingenieria-captura.cjs`; las imágenes quedan en el artefacto «pantallas» de GitHub.

Etapa 4, propuestas 8 a 10:
- **Resultados** (`resultadoHTML`, vista `dsh`): la huella por presentación, de dónde sale y los enlaces al detalle; el tablero anterior queda en un desplegable.
  Evolución, intensidad y matriz se abren desde ahí. «Comparar con el año anterior» lee la instantánea `gestion/<proyecto>__auditoria` (`fuentesKg`).
- **Informe** (`infAsistente`, `INF_PREG`): pregunta lo que falta, de uno en uno, con un texto propuesto que la persona acepta o cambia. Solo se emite
  completo (`infEmitir`, `S.prod.infEmit`) y las firmas las ponen las personas en el documento.
- **Revisión** (`revItems`, vista `rvs`): une hallazgos, lista de cierre, autoevaluación y requisitos. Si dos listas revisan la misma cláusula, manda lo que
  decidió el evaluador. El enfoque de consolidación y el año base son de ISO 14064-1 y no se le exigen a la huella.
- **Auditor** (`vistaAuditor`, vista `aud`; rol `auditor`): sus hallazgos van en `gestion/<proyecto>__hallazgos`, que en el servidor solo escriben el auditor y
  JJ Global. La empresa responde en `S.perfil.audResp`. Prueba: `reingenieria-resultados.cjs`.

Etapa 5, propuestas 11 a 13:
- **Inventario** (`invPreguntasHTML`): toma la ficha y las facturas de la huella y pregunta solo enfoque, instalaciones y año base. Si el año base es el
  del propio estudio, su inventario es el mismo (`invBasePropia`).
- **Sombra** (`vistaSombra`, `somMinimosHTML`, vista `som` y pestaña del estudio de biomasa): cobertura de 30 %, 5 especies, 3 nativas y podas por finca, en
  `f.sombra`. Las especies salen de los árboles medidos, sin musáceas. `SOM_NAT` solo propone cuáles son nativas; la decisión queda en `S.perfil.espNat`.
- **Neutralidad en cinco pasos** (`NT_CINCO`, `neuPasoHTML`): cada paso junta los apartados de antes en una hoja; los requisitos (`neuRequisitos`) y sus
  cláusulas no cambiaron. Sin huella y sin nada escrito se muestra qué falta primero (`neuSinHuella`).

Etapa 6, propuestas 14 y 15:
- **Lo que pide la norma ARRAIGO** (`vistaNorma`, vista `nor`): resumen por apartado, con enlace a la pantalla donde se cumple. No emite ni promete el sello.
  La norma ARRAIGO no lleva requisitos sociales ni laborales: no agregarlos aquí.
- **Plan de reducción** (`vistaPlanRed`, `plr`, en `S.perfil.planRed`), **adaptación** (`vistaAdapta`, `ada`, en `S.perfil.adap`) e **inspección y acuerdo por
  finca** (`vistaInspec`, `isp`, en `f.insp`). Una visita no se guarda sin declarar que quien inspecciona es independiente de la finca.
- **Documentos** (`sgd`): desde ahí se abren los emitidos y los ODS; el menú los muestra solo cuando están abiertos.
- **Cómo se hace** (`COMO_HACE`, `comoSeHaceHTML`): botón del encabezado de cada módulo con el procedimiento o manual que le toca.
