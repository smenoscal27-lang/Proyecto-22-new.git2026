# Manual de Usuario — AURUM BPM Credit Core

**Guía Operativa para Usuarios Finales y Operadores Bancarios**

---

## 1. Introducción y Primeros Pasos

**AURUM BPM Credit Core** permite originar solicitudes de crédito de consumo, validar automáticamente la identidad ecuatoriana en el SRI, simular cuotas de pago, coordinar verificaciones paralelas entre áreas y consultar métricas e historial inmutable de auditoría desde una sola interfaz web.

### Requisitos de Acceso
- Abre el navegador (Google Chrome o Microsoft Edge) y entra a **`http://localhost:3000`** con el servidor backend iniciado (`npm start`).
- Al ingresar, el sistema muestra primero la **Pantalla Institucional de Inicio** con el simulador rápido de crédito y el botón **Iniciar Sesión** (o **Solicitar Este Crédito Ahora**).

---

## 2. Roles Operativos del Sistema

El sistema aplica segregación estricta de funciones (RBAC). Cada cuenta está asociada a un rol institucional sin nombres propios fijos:

| Rol en la Plataforma | Equivalencia Operativa Bancaria | Funciones Principales |
| :--- | :--- | :--- |
| **Asesor Comercial (`ASESOR`)** | **Oficial de Crédito** | Captura nuevas solicitudes, valida cédulas/RUCs contra el SRI, usa el cotizador DTI y simula la Tabla de Amortización Francesa. |
| **Analista Junior (`ANALISTA_JUNIOR`)** | **Analista de Riesgos / Validación Telefónica** | Revisa expedientes en **Ruta Ámbar (Tareas Paralelas)** y ejecuta la rama de **Validación de Referencias Telefónicas**. |
| **Verificador de Campo (`VERIFICADOR`)** | **Analista de Campo / Verificación Documental y Legal** | Ejecuta la rama de **Verificación de Domicilio** y respaldo documental/arraigo en expedientes **Fork-Join**, pudiendo aprobar o activar el Cortocircuito Fail-Fast. |
| **Gerente de Riesgos (`GERENTE_RIESGOS`)** | **Gerente Financiero / Comité de Riesgos** | Resuelve expedientes de **Ruta Roja** (montos altos `> $15,000`, DTI `> 45%` o puntaje bajo `< 600`) emitiendo dictamen gerencial de aprobación o rechazo. |
| **Administrador del Sistema (`ADMIN`)** | **Administrador General & Auditoría SOX** | Acceso total: edita políticas del **Motor de Reglas (BRE)** en caliente, cambia de vista entre roles para supervisión, restaura datos de fábrica y audita la bitácora **WORM**. |

> [!NOTE]
> Únicamente el usuario autenticado como **`ADMIN`** tiene habilitado el selector/botón de cambio de roles para inspeccionar otras vistas. Los demás usuarios operan exclusivamente dentro de su propio rol.

---

## 3. Cómo Iniciar Sesión

1. En la pantalla principal haz clic en **Iniciar Sesión**.
2. Puedes autenticarte de dos maneras:
   - **Ingreso manual:** Escribe tu correo institucional y contraseña en el formulario izquierdo y pulsa **Iniciar Sesión Segura**.
   - **Acceso rápido (1 clic):** Haz clic sobre cualquiera de las 5 tarjetas de rol ubicadas a la derecha (*Asesor Comercial*, *Analista Junior*, *Verificador de Campo*, *Gerente de Riesgos* o *Administrador del Sistema*) para completar credenciales y acceder de inmediato.
3. Al ingresar, la primera pantalla visible será **Inicio / Resumen**, donde verás KPIs en tiempo real, accesos directos, expedientes recientes, resumen de reglas BRE y la estructura de roles.

---

## 4. Registrar una Nueva Solicitud y Validar Cédula / RUC con el SRI

*(Disponible con rol **`ASESOR`** o **`ADMIN`**)*

1. En el menú lateral izquierdo, haz clic en **Nueva Solicitud** (o en el botón azul **Nueva Solicitud** del panel de Inicio).
2. En el campo **CÉDULA O RUC (10 O 13 DÍGITOS)** escribe los 10 dígitos de una cédula ecuatoriana o los 13 dígitos de un RUC (o presiona **Consultar SRI** tras digitarlos). El sistema mostrará brevemente *"Validando identidad en el SRI en Línea..."* y resolverá uno de los **3 escenarios**:
   - **Escenario A — Cédula o RUC inválido (Módulo 10):** Si el dígito verificador falla (ej. `0912345678`), aparecerá una alerta roja: *"✕ Cédula o RUC inválido (fallo en verificación Módulo 10)"*, se limpiará el nombre y quedará bloqueado el botón de envío hasta corregir la identificación.
   - **Escenario B — Identidad verificada (SRI o Padrón SQLite):** Si el ciudadano consta en el SRI en Línea o en el padrón institucional, se rellenará automáticamente **NOMBRES COMPLETOS DEL TITULAR**, aparecerá el distintivo verde `"✓ Identidad Verificada (...)"` y se habilitará el avance.
   - **Escenario C — Cédula válida nueva sin RUC (Auto-Registro):** Si la cédula pasa Módulo 10 pero no tiene RUC público registrado, aparecerá el aviso `"✓ Cédula válida en Registro Civil (Módulo 10). Ingrese los nombres completos para registrarla en el padrón."` con etiqueta **Auto-Registro**. Escribe manualmente los nombres completos; al enviar la solicitud, quedará guardada automáticamente en SQLite `padron_ciudadanos` para futuras consultas.
3. Completa los datos laborales (**Empresa Empleadora**, **Antigüedad en meses**), contacto (**Teléfono celular 10 dígitos**, **Correo electrónico**, **Referencia personal**), datos financieros (**Ingresos**, **Gastos Fijos**, **Monto**, **Plazo**) y mueve el deslizador de **Puntaje Crediticio** (`300–999`).
   - *Atajo para pruebas:* En la parte superior del formulario dispones de 3 botones de relleno automático: **Caso 1: Auto-aprobación**, **Caso 2: Tareas Paralelas** y **Caso 3: Escalar a Gerencia**.
4. Observa en el panel derecho (**Simulador de Capacidad de Pago en Vivo**) la cuota mensual estimada, la barra de endeudamiento (**DTI %**) y la ruta prevista del Motor BRE. Puedes presionar **Simular Tabla de Amortización Francesa (TEA / TCEA)** para revisar el cronograma mes a mes y descargarlo en CSV o imprimirlo.
5. Opcionalmente adjunta los **2 documentos de respaldo digital** (comprobante de ingresos y certificado laboral/planilla); si no subes archivos, el sistema genera comprobantes digitales SVG de respaldo.
6. Presiona **Procesar y Enrutar Solicitud (Motor Desacoplado)**.

---

## 5. Trabajar en Bandejas Paralelas (Flujos & Tareas)

Haz clic en **Flujos & Tareas** en el menú lateral para ver todos los expedientes. En la cabecera puedes filtrar por texto, estado o nivel de riesgo, revisar los 4 KPIs (tasa de aprobación, capital colocado, SLA promedio y ahorro por cortocircuito) y exportar la cartera a **CSV** o **JSON**.

### 5.1 Solicitudes en Ruta Ámbar (`Tareas_Paralelas` — Fork-Join)
Cada solicitud de riesgo medio abre **dos tareas simultáneas**:
1. Inicia sesión como **`ANALISTA_JUNIOR`** (o cambia de vista si eres `ADMIN`), localiza el expediente y en la tarea **Validación de Referencias Telefónicas** pulsa **Aprobar** (o **Rechazar**).
   - Al aprobar la primera tarea, el progreso avanza a `1/2 completadas` (el crédito aún espera la segunda rama).
2. Inicia sesión como **`VERIFICADOR`** y en la tarea **Verificación de Domicilio** pulsa **Aprobar** (o **Rechazar**):
   - **Si ambas se aprueban (2/2):** La compuerta **Join** sincroniza automáticamente y el crédito pasa a estado **`Aprobado`**, habilitando el botón para ver el **Pagaré Digital** y Tabla de Amortización.
   - **Si cualquiera de las dos rechaza:** Se dispara el **Cortocircuito Fail-Fast**, pasando el crédito a **`Rechazado`** en milisegundos, cancelando automáticamente la otra tarea pendiente y contabilizando **\$85.00 USD** de ahorro operativo.

### 5.2 Solicitudes en Ruta Roja (`Revision_Riesgo` — Gerencia)
1. Inicia sesión como **`GERENTE_RIESGOS`** (o usa la vista gerencial desde `ADMIN`).
2. Localiza la solicitud con etiqueta **Revisión de Gerencia**, abre el visor de documentos o el diagrama BPM si necesitas revisar los indicadores (Score, DTI, cifrado) y elige **Aprobar por Excepción** o **Rechazar**.

---

## 6. Modificar Políticas en el Motor de Reglas (BRE)

*(Edición exclusiva del rol **`ADMIN`**; los demás roles ven las tarjetas en modo solo lectura)*

1. Haz clic en **Motor de Reglas** en el menú lateral.
2. Verás las tarjetas de las 3 políticas dinámicas almacenadas en SQLite `reglas_negocio`:
   - **Ruta Verde (`RULE_01`)** — Aprobación Automática.
   - **Ruta Ámbar (`RULE_02`)** — Compuerta Paralela Fork-Join.
   - **Ruta Roja (`RULE_03`)** — Escalamiento a Gerencia.
3. Como `ADMIN`, modifica cualquiera de los parámetros (**Monto Máx ($)**, **Ingreso Mín ($)**, **Score Mín**, **DTI Máx (%)**, **Rol Autorizador Asignado** o casilla activa/inactiva).
4. Haz clic en **Guardar Cambios** en la tarjeta editada. El nuevo umbral entra en vigor de inmediato para la siguiente solicitud sin reiniciar el servidor.
5. Si deseas recargar los valores persistidos en SQLite, pulsa **Sincronizar SQLite**.

---

## 7. Consultar Métricas SLA e Historial Inalterable (WORM)

### Métricas SLA
1. Entra a **Métricas SLA** en el menú lateral.
2. Consulta el **Capital Colocado**, **Tasa de Aprobación**, **Latencia del Motor BRE (`0.18s` frente a límite `< 1.5s`)**, **Cuello de Botella**, comparativa de tiempos por etapa y distribución porcentual de rutas BPM.
3. Usa **Exportar Reporte CSV** para descargar el informe gerencial.

### Historial Inalterable (WORM)
1. Entra a **Historial Inalterable (WORM)** en el menú lateral.
2. Utiliza el buscador superior para filtrar por número de solicitud (ej. `SOL-1`), responsable o tipo de evento.
3. Haz clic sobre cualquier **Hash SHA-256** de la última columna para abrir el inspector forense y comprobar la firma criptográfica del evento.
4. Usa **Verificar Cadena SHA-256** para auditar la integridad completa, **Probar Bloqueo WORM** para comprobar que los triggers SQLite impiden alterar registros, o **Exportar CSV / JSON** para respaldo regulatorio.
