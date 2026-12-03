# Credenciales y Casos de Prueba — AURUM BPM Credit Core

Documento de referencia con las cuentas institucionales RBAC, identificaciones ecuatorianas verificadas y escenarios paso a paso para pruebas funcionales y demostración técnica.

---

## 1. Directorio de Usuarios, Contraseñas y Permisos por Rol

Definidos en [`auth.controller.js`](../auth.controller.js) y sincronizados en la tabla `usuarios` de SQLite ([`database.js`](../database.js)):

| ID Usuario | Rol del Sistema | Correo Institucional | Usuario | Contraseña | Cargo / Alcance |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `usr_admin_02` | **`ADMIN`** | `smenoscal27@gmail.com` | `smenoscal27` | `Flowsixsongs2009*` | Administrador General & Seguridad (gestión BRE, roles y auditoría WORM) |
| `usr_admin_01` | **`ADMIN`** | `admin@aurum.com` | `admin` | `Admin2026*` | Administrador General & Políticas (gestión BRE, observabilidad y WORM) |
| `usr_asesor_01` | **`ASESOR`** | `asesor@aurum.com` | `asesor` | `Venta2026*` | Asesor Comercial (originación digital, consulta SRI/Módulo 10, cotizador DTI) |
| `usr_analista_01` | **`ANALISTA_JUNIOR`** | `analista@aurum.com` | `analista` | `Analista2026*` | Analista Junior de Mesa de Control (validación de referencias telefónicas Fork-Join) |
| `usr_verificador_01` | **`VERIFICADOR`** | `verificador@aurum.com` | `verificador` | `Verif2026*` | Verificador de Campo (verificación domiciliaria presencial Fork-Join) |
| `usr_gerente_01` | **`GERENTE_RIESGOS`** | `gerencia@aurum.com` | `gerencia` | `Gerencia2026*` | Gerente Principal de Riesgo Crediticio (dictamen de expedientes escalados) |

### Cuentas de Retrocompatibilidad para Scripts Automatizados (`auth.controller.js`)
| ID Usuario | Correo | Contraseña | Rol Normalizado | Uso |
| :--- | :--- | :--- | :--- | :--- |
| `usr_oficial_01` | `oficial@aurum.com` | `Password123!` | `VERIFICADOR` (`OFICIAL_CAMPO`) | Pruebas automatizadas de tareas de campo |
| `usr_comite_01` | `comite@aurum.com` | `Password123!` | `GERENTE_RIESGOS` (`COMITE_RIESGOS`) | Pruebas automatizadas de comité/gerencia |
| `usr_auditor_01` | `auditor@aurum.com` | `Password123!` | `ADMIN` (`AUDITOR_SOX`) | Pruebas automatizadas de auditoría SOX |

### Matriz de Permisos por Endpoint y Funcionalidad

| Funcionalidad / Endpoint | `ADMIN` | `ASESOR` | `ANALISTA_JUNIOR` | `VERIFICADOR` | `GERENTE_RIESGOS` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Consulta SRI / Módulo 10 (`GET/POST /api/v1/identidad`) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Crear Solicitud (`POST /api/v1/creditos`) | ✅ | ✅ | ❌ | ❌ | ❌ |
| Simular Amortización (`POST /api/v1/creditos/simular-amortizacion`) | ✅ | ✅ | ❌ | ❌ | ❌ |
| Listar Solicitudes (`GET /api/v1/creditos`) | ✅ | ✅ | ❌ *(usa UI/tareas)* | ❌ *(usa UI/tareas)* | ✅ *(Comité)* |
| Inspeccionar Expediente AES-256 (`GET /api/v1/creditos/:id/expediente`) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Visor Documental (`GET /api/v1/creditos/:id/documentos`) | ✅ | ❌ | ✅ | ✅ | ✅ |
| Completar/Rechazar Tareas Fork-Join (`PATCH /api/v1/tareas/:id/completar`) | ✅ | ❌ | ✅ | ✅ | ❌ |
| Dictamen Manual / Escalamiento (`PATCH /api/v1/creditos/:id/transicionar`) | ✅ | ❌ | ❌ | ❌ | ✅ |
| Editar Reglas BRE (`POST/PATCH/PUT /api/v1/reglas`) | ✅ *(Exclusivo)* | ❌ | ❌ | ❌ | ❌ |
| Cambiar Vista de Roles en UI & `POST /api/v1/admin/reset-factory` | ✅ *(Exclusivo)* | ❌ | ❌ | ❌ | ❌ |
| Consultar Bitácora WORM / Verificar Hash / Exportar (`GET /api/v1/auditoria*`) | ✅ | ❌ | ❌ | ❌ | ✅ *(lectura bitácora)* |

---

## 2. Cédulas y RUCs Verificados para Pruebas de Identidad

Configurados y verificados en [`identity.controller.js`](../identity.controller.js) y [`test-identity-sri.js`](../test-identity-sri.js):

| Categoría / Escenario | Identificación | Tipo | Resultado Esperado | Fuente / Observación |
| :--- | :--- | :--- | :--- | :--- |
| **Escenario A: Inválida (Módulo 10)** | `0912345678` | Cédula (10) | **HTTP 400** (`SEC_INVALID_MODULO10`): *"Cédula o RUC inválido (fallo en verificación Módulo 10)"*. Limpia nombres y bloquea envío. | Falla dígito verificador |
| **Escenario A: RUC Inválido** | `0912345678001` | RUC (13) | **HTTP 400** (`SEC_INVALID_MODULO10`) | Falla Módulo 10 en primeros 10 dígitos |
| **Escenario A: Provincia / 3er dígito** | `9912345678` / `0962345678` | Cédula (10) | **HTTP 400** (`SEC_INVALID_PROVINCE` / `SEC_INVALID_THIRD_DIGIT`) | Validación estructural Ecuador |
| **Escenario B: Consulta en Vivo SRI** | `0924168248` / `0924168248001` | Cédula / RUC | **HTTP 200** → Autocompleta **`MENOSCAL TUMBACO JHON JAVIER`** (`estado: ACTIVO`) | `API Pública SRI en Línea` |
| **Escenario B: Consulta en Vivo SRI** | `1701529958` / `1701529958001` | Cédula / RUC | **HTTP 200** → Autocompleta **`WRIGHT DURAN BALLEN RONALD OWEN`** | `API Pública SRI en Línea` |
| **Escenario B: Consulta en Vivo SRI** | `0921656070` / `0921656070001` | Cédula / RUC | **HTTP 200** → Autocompleta **`ALVARADO RODRIGUEZ MARTHA ELIZABETH`** | `API Pública SRI en Línea` |
| **Escenario B: RUC Sociedad SRI** | `1790016919001` | RUC Sociedad (13) | **HTTP 200** → Autocompleta **`CORPORACION FAVORITA C.A.`** | Módulo 11 (tercer dígito `9`) + SRI |
| **Escenario B: Padrón SQLite** | `0931210702` | Cédula (10) | **HTTP 200** → **`Sebastián Guillermo Menoscal Alvarado`** | `padron_ciudadanos` (SQLite) |
| **Escenario B: Padrón SQLite** | `0921656088` | Cédula (10) | **HTTP 200** → **`Ruth Soraida Alvarado Rodríguez`** | `padron_ciudadanos` (SQLite) |
| **Escenario B: Caso 1 Demo** | `0928374651` | Cédula (10) | **HTTP 200** → **`Sofía Salgado Pardo`** (`Banco Internacional S.A.`) | `padron_ciudadanos` (Caso 1) |
| **Escenario B: Caso 2 Demo** | `1719283747` | Cédula (10) | **HTTP 200** → **`Diego Montalvo Rueda`** (`Logística Express Ltda.`) | `padron_ciudadanos` (Caso 2) |
| **Escenario B: Caso 3 Demo** | `0912039484` | Cédula (10) | **HTTP 200** → **`Roberto Benítez Mendoza`** (`Constructora Andina S.A.`) | `padron_ciudadanos` (Caso 3) |
| **Escenario C: Auto-Registro** | Cédula Módulo 10 válida sin RUC ni padrón *(p. ej. generada como en `test-identity-sri.js`)* | Cédula (10) | **HTTP 200** con `{ valida: true, encontrada: false, nombres: "" }`. Deja campo editable y al enviar `POST /api/v1/creditos` lo guarda en `padron_ciudadanos`. | Primera consulta manual; segunda consulta autocompleta |

---

## 3. Escenarios de Prueba Paso a Paso (Rutas BPM)

Los 3 escenarios pueden ejecutarse manualmente o mediante los botones rápidos en **Nueva Solicitud** (`fillDemoCase` en [`public/index.html`](../public/index.html)).

### 3.1 Escenario 1 — Ruta Verde: Aprobación Automática (`RULE_01_AUTO_APROBACION`)
- **Precondición:** Sesión iniciada como `ASESOR` (`asesor@aurum.com` / `Venta2026*`) o `ADMIN`.
- **Datos de Entrada:**
  - **Cédula:** `0928374651`
  - **Nombres Completos:** `Sofía Salgado Pardo` *(autocompletado)*
  - **Empresa / Antigüedad:** `Banco Internacional S.A.` / `42` meses
  - **Teléfono / Email / Referencia:** `0995123498` / `ssalgado@correo.com` / `Elena Torres - 0984123987`
  - **Ingresos Mensuales:** `$1,600` | **Gastos Fijos:** `$200`
  - **Monto Solicitado:** `$490` | **Plazo:** `12` meses | **Score Crediticio:** `840` pts
- **Pasos:** Ir a **Nueva Solicitud** → presionar **Caso 1: Auto-aprobación** (o llenar datos) → presionar **Procesar y Enrutar Solicitud (Motor Desacoplado)**.
- **Resultados Esperados:**
  - Cuota estimada: **`$44.46 / mes`** | DTI calculado: **`15.28%`** ($\le 35\%$).
  - Regla aplicada: `RULE_01_AUTO_APROBACION` | Rol autorizador: `SISTEMA_AUTO`.
  - Estado resultante inmediato: **`Aprobado`** (`nivel_riesgo: Bajo`, `tareas_paralelas: []`).
  - Se emiten notificaciones `EMAIL` y `SMS`, se habilita el **Pagaré Digital** y se sella `SOLICITUD_ORIGINADA_AES256` en `audit_logs`.

### 3.2 Escenario 2 — Ruta Ámbar: Compuerta Paralela Fork-Join (`RULE_02_TAREAS_PARALELAS`)
- **Precondición:** Sesión iniciada como `ASESOR` (o `ADMIN`).
- **Datos de Entrada (`Caso 2: Tareas Paralelas`):**
  - **Cédula:** `1719283747` (`Diego Montalvo Rueda`)
  - **Empresa / Antigüedad:** `Logística Express Ltda.` / `14` meses
  - **Teléfono / Email / Referencia:** `0983214567` / `dmontalvo@correo.com` / `Marco Vera - 0997654321`
  - **Ingresos Mensuales:** `$1,100` | **Gastos Fijos:** `$250`
  - **Monto Solicitado:** `$1,450` | **Plazo:** `18` meses | **Score Crediticio:** `695` pts *(Score entre `600` y `699`, por debajo del mínimo `700` de `RULE_01`)*
  - *(Nota: también entra en Ruta Ámbar un crédito con Monto `$7,500`, Ingresos `$1,800`, Gastos `$200`, Plazo `24`, Score `720`, como en `test-credit-api.js` Test 2).*
- **Pasos y Variantes:**
  1. Enviar la solicitud → el estado inicial será **`Tareas_Paralelas`** (`nivel_riesgo: Medio`) y se instanciarán 2 tareas en `tareas_paralelas`: `Verificacion_Domicilio` (`VERIFICADOR`) y `Referencias_Telefonicas` (`ANALISTA_JUNIOR`).
  2. **Variante A — Convergencia Favorable (2/2):**
     - Como **`ANALISTA_JUNIOR`** (`analista@aurum.com`), aprobar `Referencias_Telefonicas` → progreso `1/2` (sigue en `Tareas_Paralelas`).
     - Como **`VERIFICADOR`** (`verificador@aurum.com`), aprobar `Verificacion_Domicilio` → progreso `2/2`, la compuerta Join transiciona automáticamente el crédito a **`Aprobado`**.
  3. **Variante B — Cortocircuito Fail-Fast:**
     - Si **`VERIFICADOR`** (o **`ANALISTA_JUNIOR`**) marca **Rechazar** en su tarea, la solicitud pasa de inmediato a **`Rechazado`**, la otra tarea pendiente cambia a **`Cancelada`** (*"Cancelado por Cortocircuito Fail-Fast"*), se registra `CORTOCIRCUITO_FAIL_FAST` en `audit_logs` y se contabiliza un ahorro de **\$85.00 USD** y **4.5 horas**.

### 3.3 Escenario 3 — Ruta Roja: Escalamiento a Gerencia (`RULE_03_ESCALAR_GERENCIA`)
- **Precondición:** Sesión iniciada como `ASESOR` (o `ADMIN`).
- **Datos de Entrada (`Caso 3: Escalar a Gerencia`):**
  - **Cédula:** `0912039484` (`Roberto Benítez Mendoza`)
  - **Empresa / Antigüedad:** `Constructora Andina S.A.` / `60` meses
  - **Teléfono / Email / Referencia:** `0992345678` / `rbenitez@correo.com` / `Jorge Ortiz - 0981239876`
  - **Ingresos Mensuales:** `$3,500` | **Gastos Fijos:** `$750`
  - **Monto Solicitado:** `$22,000` *(supera `maxMonto: 15000` de `RULE_02`)* | **Plazo:** `24` meses | **Score Crediticio:** `650` pts
- **Pasos:**
  1. Enviar la solicitud → el Motor BRE aplica `RULE_03_ESCALAR_GERENCIA` (`rolAutorizador: GERENTE_RIESGOS`) y deja la solicitud en estado **`Revision_Riesgo`** (`nivel_riesgo: Alto`).
  2. Iniciar sesión como **`GERENTE_RIESGOS`** (`gerencia@aurum.com` / `Gerencia2026*`) o usar vista `GERENTE_RIESGOS` desde `ADMIN`.
  3. Ir a **Flujos & Tareas**, revisar los indicadores del expediente y dictaminar **Aprobar** o **Rechazar** (ejecuta `PATCH /api/v1/creditos/:id/transicionar`), quedando sellado en `audit_logs`.
