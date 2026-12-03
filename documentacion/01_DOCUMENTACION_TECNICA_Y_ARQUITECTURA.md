# Documentación Técnica y Arquitectura — AURUM BPM Credit Core

**Versión del Sistema:** `2.0.0-SECURE` / UI `3.0.0-CLEAN-FACTORY`  
**Stack Principal:** Node.js + Express (`server.js`), SQLite 3 (Modo `WAL`), HTML5 + Tailwind CSS + JavaScript SPA (`public/index.html`)  

---

## 1. Descripción General y Objetivo de Negocio

**AURUM BPM Credit Core** es una plataforma bancaria y fintech diseñada para automatizar de extremo a extremo la originación, evaluación crediticia, verificación concurrente y formalización de **créditos de consumo**.

### Objetivo de Negocio
- **Eliminar cuellos de botella del crédito tradicional:** Pasar de procesos manuales de 48 horas a evaluaciones paramétricas en milisegundos (`< 1.5 s` SLA en Motor BRE).
- **Desacoplar las reglas de negocio del código fuente:** Permitir que la gerencia o administración ajuste umbrales de riesgo (monto máximo, ingresos mínimos, puntaje mínimo y DTI máximo) en caliente directamente sobre SQLite (`reglas_negocio`), sin reiniciar ni redesplegar el servidor.
- **Optimizar costos operativos mediante Fork-Join + Cortocircuito Fail-Fast:** Ejecutar verificaciones de domicilio y referencias telefónicas en paralelo y abortar inmediatamente las tareas restantes ante un primer rechazo, evitando costos estimados de **\$85.00 USD** y **4.5 horas** operativas innecesarias.
- **Garantizar cumplimiento regulatorio y antifraude:** Incorporar validación matemática oficial ecuatoriana (Módulo 10/11), consulta en tiempo real al SRI en Línea, cifrado simétrico autenticado en reposo (**AES-256-GCM**), firmas **HMAC-SHA256** para RBAC y bitácora forense inmutable (**WORM**) protegida por triggers SQLite.

---

## 2. Arquitectura General del Sistema

El sistema sigue una **arquitectura monolítica modular orientada a procesos BPM** compuesta por cuatro capas claramente separadas:

```mermaid
flowchart LR
    subgraph "Capa 1: Frontend SPA"
        UI["SPA HTML5 + Tailwind + JS<br/>(public/index.html)"]
    end

    subgraph "Capa 2: API REST & Seguridad"
        SEC["Helmet CSP/HSTS + Fail2Ban + Rate Limiters<br/>+ RBAC HMAC-SHA256 + Sanitización"]
        API["Controladores Express<br/>(auth, identity, credit, task, rule, audit)"]
    end

    subgraph "Capa 3: Motores BPM & Criptografía"
        KYC["Validador Módulo 10/11<br/>+ Cliente SRI en Línea"]
        BRE["Motor BRE Desacoplado<br/>(reglas_negocio + DTI + Amortización)"]
        WF["Orquestador BPM<br/>(Máquina de Estados + Fork-Join)"]
        CR["Crypto Service<br/>(AES-256-GCM + SHA-256)"]
    end

    subgraph "Capa 4: Persistencia & Auditoría"
        DB[("SQLite WAL<br/>(creditos.db)")]
        LOG[("Log Forense<br/>(logs/security-audit.log)")]
        SRI(("SRI en Línea<br/>srienlinea.sri.gob.ec"))
    end

    UI -->|HTTPS / HTTP JSON| SEC --> API
    API --> KYC --> SRI
    API --> BRE
    API --> WF
    API --> CR
    KYC --> DB
    BRE --> DB
    WF --> DB
    CR --> DB
    SEC --> LOG
```

### Componentes Arquitectónicos
1. **Frontend SPA (`public/index.html`, sincronizado en `index.html`, `docs/index.html` y `sistema_de_aprobaci_n_de_cr_ditos_bpm.html`):**
   - Interfaz institucional con 6 vistas principales: **Inicio / Resumen**, **Nueva Solicitud**, **Flujos & Tareas**, **Motor de Reglas (BRE)**, **Métricas SLA** e **Historial Inalterable (WORM)**.
   - Cotizador en vivo de capacidad de pago (DTI) y **Simulador de Tabla de Amortización Francesa** (TEA `16.00%`, TCEA `17.20%`, seguro de desgravamen `0.05%` mensual).
   - Visor gráfico interactivo del flujo BPM de 4 nodos y modales forenses (inspección AES-256-GCM, verificación SHA-256, pagaré digital y visor documental SVG).
2. **Backend Node.js + Express (`server.js`):**
   - Servidor HTTP (puerto `3000` por defecto) y soporte HTTPS opcional (puerto `3443` usando certificados en `certs/`).
   - Cabeceras anti-caché para archivos `.html` (`Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate`) y protección Helmet.
3. **Motor de Reglas BRE & Orquestación (`credit.controller.js`, `rule.controller.js`, `task.controller.js`, `src/services/*`):**
   - Evaluación declarativa de reglas activas en `reglas_negocio`, cálculo financiero francés y coordinación de tareas concurrentes en `tareas_paralelas`.
4. **Persistencia SQLite en Modo WAL (`database.js` → `creditos.db`):**
   - Pragmas activos: `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `PRAGMA synchronous = NORMAL`, `PRAGMA busy_timeout = 5000`, `PRAGMA trusted_schema = OFF`.
   - Disparadores (`TRIGGER BEFORE UPDATE` y `BEFORE DELETE`) en tablas de auditoría para garantizar inmutabilidad estricta **WORM** (*Write Once, Read Many*).

---

## 3. Estructura Detallada del Repositorio

```text
proyecto-22/
├── server.js                              # Arranque Express HTTP/HTTPS, Helmet, Rate Limiters, montaje de rutas y servicio estático
├── database.js                            # Conexión SQLite WAL, creación de esquemas, semillas iniciales, triggers WORM y registrarLogAuditoria()
├── security.middleware.js                 # RBAC (ROLES, normalizarRol), firmas HMAC-SHA256, rate limiters, sanitización XSS/SQLi y HPP
├── security.logger.js                     # Motor lógico Fail2Ban (jail 30 min tras 5 incidentes) y escritura en logs/security-audit.log
├── auth.controller.js                     # Autenticación institucional, emisión de firma HMAC y registro de login en audit_logs
├── auth.routes.js                         # Rutas /api/v1/auth/* (login con limiter 30/15m, usuarios-prueba, me)
├── identity.controller.js                 # Validación Módulo 10/11, consulta paralela al SRI en Línea y respaldo en padron_ciudadanos
├── identity.routes.js                     # Rutas públicas/autenticadas /api/v1/identidad (GET y POST)
├── credit.controller.js                   # Originación, evaluación BRE desacoplada, cifrado AES-256, documentos SVG, amortización y CRUD
├── credit.routes.js                       # Rutas /api/v1/creditos* protegidas por RBAC y limiters
├── task.controller.js                     # Listado de tareas Fork-Join, resolución, compuerta Join y cortocircuito Fail-Fast
├── task.routes.js                         # Rutas /api/v1/tareas*
├── rule.controller.js                     # CRUD en caliente de reglas_negocio y simulador dry-run
├── rule.routes.js                         # Rutas /api/v1/reglas*
├── audit.controller.js                    # Consulta audit_logs, métricas SLA, verificación cadena SHA-256 y exportación CSV/JSON
├── audit.routes.js                        # Rutas /api/v1/auditoria*
├── reset-factory.js                       # Script de restauración limpia de fábrica (0 solicitudes/tareas/notificaciones, triggers activos)
├── src/services/
│   ├── crypto.service.js                  # Cifrado/descifrado AES-256-GCM (IV 12 bytes + tag 128 bits) y hash SHA-256 encadenado
│   ├── ruleEngine.js                      # Evaluador declarativo auxiliar de cláusulas and/or y semilla REGLAS_INICIALES
│   ├── workflowEngine.js                  # Máquina de estados TRANSICIONES_VALIDAS y sincronización Fork-Join
│   └── auditService.js                    # Servicio auxiliar de registro/lectura sobre bitacora_auditoria
├── public/index.html                      # SPA principal servida por Express
├── index.html                             # Espejo sincronizado en raíz
├── docs/index.html                        # Espejo para despliegue en GitHub Pages (.github/workflows/deploy-pages.yml)
├── sistema_de_aprobaci_n_de_cr_ditos_bpm.html # Copia maestra sincronizada de la SPA
├── certs/                                 # Certificados TLS locales (server.crt, server.cert, server.key)
├── logs/security-audit.log                # Bitácora forense JSONL de incidentes de ciberseguridad
├── test-identity-sri.js                   # Suite unitaria/integración SRI, Módulo 10 y padron_ciudadanos (npm run test:identity)
├── test-security.js                       # Suite de hardening XSS, SQLi, RBAC HMAC, HPP, Fail2Ban y KYC (npm run test:security)
├── test-amortization.js                   # Suite matemática francesa, TEA/TCEA, DTI y cortocircuito Join (npm run test:finance)
├── test-credit-api.js                     # Suite funcional de controlador de créditos y 4 pasos KYC (npm run test:api)
├── test-db.js                             # Verificación de esquema SQLite y triggers WORM
├── verify-db-wal.js                       # Verificación de modo WAL y llaves foráneas
├── tests/e2e_completo.spec.js             # Prueba E2E con Playwright
├── package.json                           # Dependencias y scripts npm
├── .env.example / .env                    # Variables de entorno (PORT, HTTPS_PORT, DB_PATH, AUTH_SECRET, ENCRYPTION_KEY)
└── iniciar_proyecto.bat                   # Script de inicio rápido en Windows
```

---

## 4. Modelo de Datos y Esquema SQLite (`creditos.db`)

La base de datos opera en modo `WAL` con integridad referencial activa (`PRAGMA foreign_keys = ON`).

### 4.1 Tabla `usuarios`
Almacena el directorio de cuentas operativas RBAC.

| Campo | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `TEXT` | `PRIMARY KEY` | Identificador único del operador (ej. `usr_admin_02`) |
| `email` | `TEXT` | `NOT NULL UNIQUE` | Correo institucional para inicio de sesión |
| `username` | `TEXT` | `NOT NULL UNIQUE` | Alias de usuario |
| `password` | `TEXT` | `NOT NULL` | Contraseña operativa |
| `nombre` | `TEXT` | `NOT NULL` | Nombre descriptivo del rol/cuenta |
| `role` | `TEXT` | `NOT NULL CHECK (...)` | Rol (`ADMIN`, `ASESOR`, `ANALISTA_JUNIOR`, `VERIFICADOR`, `GERENTE_RIESGOS`, `OFICIAL_CAMPO`, `COMITE_RIESGOS`, `AUDITOR_SOX`) |
| `cargo` | `TEXT` | Nullable | Cargo organizacional |
| `departamento` | `TEXT` | Nullable | Área institucional |
| `created_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | Fecha de alta |

### 4.2 Tabla `solicitudes_credito`
Entidad raíz de cada expediente crediticio en el flujo BPM.

| Campo | Tipo | Restricciones / Default | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Número de expediente (`SOL-<id>`) |
| `cliente_nombre` | `TEXT` | `NOT NULL` | Nombres completos del titular |
| `cliente_cedula` | `TEXT` | `NOT NULL` | Cédula (10) o RUC (13) del titular (indexado `idx_solicitudes_cedula`) |
| `ingresos_mensuales` | `REAL` | `NOT NULL CHECK (ingresos_mensuales >= 0)` | Ingresos mensuales declarados (USD) |
| `monto_solicitado` | `REAL` | `NOT NULL CHECK (monto_solicitado > 0)` | Capital solicitado (USD) |
| `plazo_meses` | `INTEGER` | `NOT NULL CHECK (plazo_meses > 0)` | Plazo en meses (`1..120`) |
| `estado_actual` | `TEXT` | `NOT NULL DEFAULT 'Recibido' CHECK (...)` | `Recibido`, `Revision_Riesgo`, `En_Evaluacion`, `Tareas_Paralelas`, `Aprobado`, `Rechazado`, `Cancelado` (indexado) |
| `nivel_riesgo` | `TEXT` | `DEFAULT 'Pendiente'` | `Bajo`, `Medio`, `Alto`, `Alto (Fraude / KYC Fallido)` |
| `asesor_id` | `TEXT` | Nullable | Usuario o canal originador |
| `empresa_empleadora` | `TEXT` | Nullable | Empresa o actividad económica |
| `antiguedad_meses` | `INTEGER` | `DEFAULT 12` | Meses de antigüedad laboral |
| `gastos_fijos` | `REAL` | `DEFAULT 0` | Gastos fijos mensuales (USD) |
| `telefono_celular` | `TEXT` | Nullable | Teléfono celular para SMS |
| `referencia_personal` | `TEXT` | Nullable | Nombre y teléfono de referencia |
| `articulo_financiar` | `TEXT` | Nullable | Destino o artículo |
| `score_crediticio` | `INTEGER` | `DEFAULT 700` | Puntaje de buró (`300..999`) |
| `dti_ratio` | `REAL` | `DEFAULT 0` | Porcentaje DTI calculado `(gastos + cuota) / ingresos * 100` |
| `cedula_cifrada` | `TEXT` | Nullable | Cédula cifrada con **AES-256-GCM** (`aes256gcm:<iv>:<tag>:<cipher>`) |
| `ingresos_cifrados` | `TEXT` | Nullable | Ingresos cifrados con **AES-256-GCM** |
| `kyc_estado` | `TEXT` | `DEFAULT 'Aprobado'` | Estado del Nodo 1 KYC (`APROBADO` / `Rechazado`) |
| `kyc_detalle` | `TEXT` | `DEFAULT '...'` | Detalle de verificación Módulo 10 / SRI |
| `documento_cedula_mime` | `TEXT` | Nullable | Tipo MIME certificado del documento de identidad |
| `documento_cedula_hash` | `TEXT` | Nullable | Hash SHA-256 del documento sintético KYC |
| `documentos_adjuntos_json` | `TEXT` | Nullable | JSON con respaldos SVG/adjuntos (comprobante ingresos y planilla servicio) |
| `created_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | Fecha de creación |
| `updated_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | Última actualización |

### 4.3 Tabla `padron_ciudadanos`
Caché local y padrón institucional verificado para autocompletado instantáneo de nombres.

| Campo | Tipo | Restricciones / Default | Descripción |
| :--- | :--- | :--- | :--- |
| `cedula` | `TEXT` | `PRIMARY KEY` | Cédula (10) o RUC (13) |
| `nombres` | `TEXT` | `NOT NULL` | Nombres completos o razón social |
| `estado` | `TEXT` | `NOT NULL DEFAULT 'ACTIVO - REGISTRO CIVIL'` | Estado reportado por SRI o Registro Civil |
| `actividad` | `TEXT` | `DEFAULT 'Ciudadano Verificado'` | Actividad económica |
| `empresa` | `TEXT` | `DEFAULT ''` | Empresa empleadora conocida |
| `fuente` | `TEXT` | `DEFAULT 'Padrón Institucional Verificado (Registro Civil)'` | Fuente (`API Pública SRI en Línea`, Padrón o Auto-registro) |
| `created_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | Timestamp de registro/actualización |

### 4.4 Tabla `reglas_negocio`
Políticas declarativas del Motor de Reglas (BRE) editables en caliente.

| Campo | Tipo | Restricciones / Default | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | ID secuencial de evaluación (`ORDER BY id ASC`) |
| `nombre_regla` | `TEXT` | `NOT NULL UNIQUE` | Clave única (`RULE_01_AUTO_APROBACION`, `RULE_02_TAREAS_PARALELAS`, `RULE_03_ESCALAR_GERENCIA`) |
| `condicion_json` | `TEXT` | `NOT NULL` | Objeto JSON con `maxMonto`, `minIngresos`, `minScore`, `maxDti`, `rolAutorizador`, `ruta`, `descripcion` |
| `accion_resultado` | `TEXT` | `NOT NULL` | `APROBACION_DIRECTA`, `DISPARAR_TAREAS_PARALELAS`, `REVISION_GERENCIA` |
| `activo` | `INTEGER` | `NOT NULL DEFAULT 1 CHECK (activo IN (0, 1))` | Bandera de activación (`1` = activa, `0` = inactiva) |
| `created_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | Fecha de creación |

### 4.5 Tabla `tareas_paralelas`
Sub-flujos generados por la compuerta **Fork** en solicitudes de riesgo medio.

| Campo | Tipo | Restricciones / Default | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Identificador de tarea |
| `solicitud_id` | `INTEGER` | `NOT NULL`, `FK -> solicitudes_credito(id) ON DELETE RESTRICT` | Expediente padre (indexado `idx_tareas_solicitud`) |
| `tipo_tarea` | `TEXT` | `NOT NULL CHECK (...)` | `Verificacion_Domicilio`, `Validacion_Referencias`, `Referencias_Telefonicas`, `Validacion_Laboral`, `Consulta_Buro`, `Inspeccion_Garantias` |
| `estado` | `TEXT` | `NOT NULL DEFAULT 'Pendiente' CHECK (...)` | `Pendiente`, `En_Proceso`, `Completada`, `Rechazada`, `Cancelada` (indexado) |
| `asignado_a` | `TEXT` | Nullable | Rol operador responsable (`VERIFICADOR`, `ANALISTA_JUNIOR`) |
| `observaciones` | `TEXT` | Nullable | Notas de campo o motivo de cancelación por cortocircuito |
| `resultado` | `TEXT` | Nullable | Resultado auxiliar |
| `created_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | Fecha de apertura |
| `completed_at` | `DATETIME` | Nullable | Fecha de cierre o cancelación |

### 4.6 Tablas de Auditoría Inmutable WORM (`audit_logs`, `bitacora_auditoria`, `trazabilidad_auditoria`)
La tabla principal forense es **`audit_logs`**, sincronizada con `bitacora_auditoria`.

| Campo (`audit_logs`) | Tipo | Restricciones / Default | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Secuencia correlativa |
| `timestamp` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | Fecha y hora UTC del evento (indexado) |
| `responsable` | `TEXT` | `NOT NULL` | Rol/usuario o módulo del motor (`ASESOR`, `MOTOR_BPM`, etc.) |
| `accion` | `TEXT` | `NOT NULL` | Código de evento (ej. `SOLICITUD_ORIGINADA_AES256`, `CORTOCIRCUITO_FAIL_FAST`) |
| `solicitud_id` | `INTEGER` | `FK -> solicitudes_credito(id) ON DELETE SET NULL` | Expediente asociado (indexado) |
| `tiempo_ms` | `REAL` | `DEFAULT 0` | Latencia de procesamiento en milisegundos |
| `transicion_estado` | `TEXT` | Nullable | Cadena `ANTERIOR -> NUEVO` |
| `estado_anterior` | `TEXT` | Nullable | Estado previo |
| `estado_nuevo` | `TEXT` | Nullable | Estado resultante |
| `estado_json` | `TEXT` | Nullable | Snapshot JSON de payload/decisión/cifrado |
| `hash_sha256` | `TEXT` | Nullable | Hash SHA-256 encadenado con el registro anterior |
| `ip` | `TEXT` | Nullable | Dirección IP de origen |

> [!IMPORTANT]
> **Blindaje WORM en Base de Datos:** Los triggers `trg_prevent_update_audit_logs` y `trg_prevent_delete_audit_logs` (así como sus homólogos en `bitacora_auditoria` y `trazabilidad_auditoria`) ejecutan `RAISE(ABORT, 'VIOLACION CRITICA DE AUDITORIA...')` ante cualquier `UPDATE` o `DELETE`, registrando automáticamente el intento de manipulación como incidente `CRITICAL` en `logs/security-audit.log`.

### 4.7 Tabla `notificaciones`
Historial de alertas simuladas por canal `EMAIL`, `SMS` o `PUSH` vinculadas por `solicitud_id` (`ON DELETE SET NULL`).

---

## 5. Flujo BPM, Nodos de Decisión y Reglas BRE

Cada solicitud atraviesa un flujo de **4 nodos secuenciales** seguido de un **enrutamiento dinámico en 3 rutas**:

```mermaid
flowchart TD
    IN([Inicio: Captura Digital /api/v1/creditos]) --> N1[Nodo 1: KYC & Identidad<br/>Módulo 10/11 + SRI + AES-256-GCM]
    N1 -->|Fallo Módulo 10 o Nombre Vacío| FF1[Fail-Fast HTTP 400 -> Rechazado]
    N1 -->|KYC Aprobado| N2[Nodo 2: Score Bureau<br/>Puntaje 300 - 999]
    N2 --> N3[Nodo 3: Capacidad Financiera<br/>Cuota Francesa 16% TEA + DTI %]
    N3 --> N4{Nodo 4: Motor BRE<br/>Lectura SQLite reglas_negocio}

    N4 -->|RULE_01: Monto <= 5000, Ing >= 900,<br/>Score >= 700, DTI <= 35%| RV[Ruta Verde: Aprobado Inmediato]
    N4 -->|RULE_02: Monto <= 15000, Ing >= 600,<br/>Score >= 600, DTI <= 45%| RA[Ruta Ámbar: Fork Tareas_Paralelas]
    N4 -->|RULE_03 o Default: Monto > 15000,<br/>Score < 600 o DTI > 45%| RR[Ruta Roja: Revision_Riesgo Gerencia]

    subgraph "Compuerta Paralela Fork-Join"
        RA --> T1[Tarea 1: Verificacion_Domicilio<br/>Rol: VERIFICADOR]
        RA --> T2[Tarea 2: Referencias_Telefonicas<br/>Rol: ANALISTA_JUNIOR]
        T1 & T2 --> J{Compuerta Join}
        J -->|2/2 Completadas| RV
        J -->|1/2 Rechazada| CF[Cortocircuito Fail-Fast 30ms<br/>Cancela tarea restante · Ahorra $85]
    end

    RR -->|GERENTE_RIESGOS Dictamina| GD{Resolución Comité}
    GD -->|Aprobar| RV
    GD -->|Rechazar| RECH[Rechazado]
    CF --> RECH
```

### Política Declarativa por Defecto en `reglas_negocio`
1. **`RULE_01_AUTO_APROBACION` (Ruta Verde):** `maxMonto: 5000`, `minIngresos: 900`, `minScore: 700`, `maxDti: 35`, `rolAutorizador: "SISTEMA_AUTO"`, `accion_resultado: "APROBACION_DIRECTA"`.
2. **`RULE_02_TAREAS_PARALELAS` (Ruta Ámbar Fork-Join):** `maxMonto: 15000`, `minIngresos: 600`, `minScore: 600`, `maxDti: 45`, `rolAutorizador: "ANALISTA + VERIFICADOR"`, `accion_resultado: "DISPARAR_TAREAS_PARALELAS"`. Instancia simultáneamente `Verificacion_Domicilio` (`VERIFICADOR`) y `Referencias_Telefonicas` (`ANALISTA_JUNIOR`).
3. **`RULE_03_ESCALAR_GERENCIA` (Ruta Roja / Fallback `DEFAULT_GERENCIA`):** `maxMonto: 500000`, `minIngresos: 400`, `minScore: 300`, `maxDti: 65`, `rolAutorizador: "GERENTE_RIESGOS"`, `accion_resultado: "REVISION_GERENCIA"`. Si ninguna regla coincide, se aplica `DEFAULT_GERENCIA` derivando a `Revision_Riesgo`.

---

## 6. Documentación de Endpoints REST

Todas las rutas bajo `/api` están sujetas al limitador global `apiGeneralLimiter` (**150 req / 15 min / IP**) y a `fail2banMiddleware`. Las rutas privadas exigen cabeceras `x-user-id` y `x-user-role` (y opcionalmente `x-auth-signature` HMAC-SHA256 verificada con `crypto.timingSafeEqual`).

### 6.1 Validación de Identidad Ecuatoriana y SRI (`/api/v1/identidad`)

- **Endpoints soportados:**
  - `GET /api/v1/identidad/:identificacion`
  - `GET /api/v1/identidad?ruc=...` (o `?numeroRuc=...`)
  - `POST /api/v1/identidad` con body `{ "ruc": "0924168248001" }`
- **Algoritmo Oficial Módulo 10 / 11 (`validarCedulaOficial`):**
  1. Acepta 10 dígitos (Cédula) o 13 dígitos (RUC). Rechaza establecimiento `000` en RUCs.
  2. Verifica código de provincia (`01` a `24`, o `30` para ecuatorianos en el exterior).
  3. Evalúa el tercer dígito: `< 6` (Persona natural, coeficientes Módulo 10 `[2,1,2,1,2,1,2,1,2]`), `6` (Entidad pública, Módulo 11 `[3,2,7,6,5,4,3,2]`), `9` (Sociedad privada/extranjero, Módulo 11 `[4,3,2,7,6,5,4,3,2]`).
- **Integración en Tiempo Real con Web Service Público del SRI:**
  - Construye `numeroRuc`: si tiene 10 dígitos concatena `"001"` (`${identificacion}001`); si tiene 13 dígitos usa el valor directo.
  - Consulta en paralelo (`Promise.allSettled`, timeout `15000 ms`, cabeceras `Accept: application/json` y `User-Agent`):
    1. `https://srienlinea.sri.gob.ec/sri-catastro-sujeto-servicio-internet/rest/ConsolidadoContribuyente/obtenerPorNumerosRuc?numeroRuc=${numeroRuc}&ruc=${numeroRuc}` (extrayendo `data[0].razonSocial`, `estadoContribuyenteRuc`, `actividadEconomicaPrincipal`).
    2. `https://srienlinea.sri.gob.ec/sri-catastro-sujeto-servicio-internet/rest/Persona/obtenerPorTipoIdentificacion?numeroIdentificacion=${cedula10}&tipoIdentificacion=C` (respaldo de persona natural sin RUC).
  - Si responde el SRI, almacena en caché en `padron_ciudadanos`; si devuelve vacío, busca en SQLite `padron_ciudadanos`; si tampoco consta, devuelve `encontrada: false` habilitando ingreso manual (y auto-registro al enviar el crédito).

**Ejemplo Petición:**
```http
GET /api/v1/identidad/0924168248 HTTP/1.1
Host: localhost:3000
```

**Ejemplo Respuesta 200 (Encontrada en SRI):**
```json
{
  "exito": true,
  "valida": true,
  "valido": true,
  "encontrada": true,
  "encontradaEnSri": true,
  "encontradaEnPadron": false,
  "numeroRuc": "0924168248001",
  "nombres": "MENOSCAL TUMBACO JHON JAVIER",
  "razonSocial": "MENOSCAL TUMBACO JHON JAVIER",
  "estado": "ACTIVO",
  "actividad": "ACTIVIDADES DE PRODUCCIÓN DE PELÍCULAS CINEMATOGRÁFICAS, VIDEOS, PRODUCCIÓN PROGRAMAS Y ANUNCIOS DE TELEVISIÓN.",
  "fuente": "API Pública SRI en Línea",
  "tiempo_consulta_ms": 25.21
}
```

**Ejemplo Respuesta 400 (Fallo Módulo 10 — p. ej. `0912345678`):**
```json
{
  "exito": false,
  "valida": false,
  "valido": false,
  "encontrada": false,
  "codigo": "SEC_INVALID_MODULO10",
  "error": "Cédula o RUC inválido (fallo en verificación Módulo 10)"
}
```

### 6.2 Autenticación y Salud (`/health`, `/api/v1/auth/*`)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Público | Estado del servicio, latencia SQLite, `journal_mode: WAL` y memoria |
| `POST` | `/api/v1/auth/login` | Público (`30 req / 15m`) | Valida credenciales, emite firma `signature` HMAC-SHA256 y registra `LOGIN_EXITOSO`/`LOGIN_FALLIDO` en `audit_logs` |
| `GET` | `/api/v1/auth/usuarios-prueba` | Público | Lista el directorio de operadores disponibles |
| `GET` | `/api/v1/auth/me` | Privado | Devuelve la sesión autenticada según cabeceras RBAC |

### 6.3 Créditos y Motor BPM (`/api/v1/creditos`)

| Método | Ruta | Roles Permitidos | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/creditos` | `ASESOR`, `ADMIN` *(Limit: 5/15m)* | Origina solicitud, valida KYC Módulo 10, cifra cédula/ingresos con AES-256-GCM, evalúa `reglas_negocio`, instancia `tareas_paralelas` si aplica y auto-registra en `padron_ciudadanos` |
| `GET` | `/api/v1/creditos` | `ASESOR`, `COMITE_RIESGOS`, `AUDITOR_SOX`, `ADMIN` | Lista solicitudes con filtros |
| `GET` | `/api/v1/creditos/:id` | Todos los roles operativos | Detalle de solicitud, tareas paralelas e historial de auditoría |
| `GET` | `/api/v1/creditos/:id/expediente` | `ASESOR`, `VERIFICADOR`, `ANALISTA_JUNIOR`, `GERENTE_RIESGOS`, `ADMIN` | Inspección forense de datos cifrados AES-256-GCM vs descifrados |
| `GET` | `/api/v1/creditos/:id/documentos` | `ADMIN`, `ANALISTA_JUNIOR`, `VERIFICADOR`, `GERENTE_RIESGOS` | Visor de respaldos documentales del expediente |
| `GET` | `/api/v1/creditos/:id/amortizacion` | Todos los roles operativos | Tabla de amortización francesa del expediente |
| `POST` | `/api/v1/creditos/simular-amortizacion` | `ASESOR`, `ADMIN` | Simulación financiera independiente |
| `PATCH` | `/api/v1/creditos/:id/transicionar` | `COMITE_RIESGOS` (`GERENTE_RIESGOS`), `ADMIN` *(Limit: 5/15m)* | Dictamen manual gerencial validado por máquina de estados |
| `DELETE` | `/api/v1/creditos/:id` | `ADMIN`, `ASESOR`, `GERENTE_RIESGOS` | Elimina solicitud y sus tareas asociadas |

**Ejemplo `POST /api/v1/creditos` (Petición):**
```json
{
  "cliente_nombre": "Sofía Salgado Pardo",
  "cliente_cedula": "0928374651",
  "empresa_empleadora": "Banco Internacional S.A.",
  "antiguedad_meses": 42,
  "telefono_celular": "0995123498",
  "referencia_personal": "Elena Torres - 0984123987",
  "ingresos_mensuales": 1600,
  "gastos_fijos": 200,
  "monto_solicitado": 490,
  "plazo_meses": 12,
  "score_crediticio": 840
}
```

**Ejemplo Respuesta `201 Created`:**
```json
{
  "exito": true,
  "mensaje": "Solicitud procesada exitosamente por el motor de reglas desacoplado AURUM BPM.",
  "data": {
    "solicitud": { "id": 1, "estado_actual": "Aprobado", "nivel_riesgo": "Bajo", "dti_ratio": 15.28 },
    "decision_bpm": {
      "nodo_kyc": { "aprobado": true, "estado": "APROBADO", "tiempo_ms": 12 },
      "estado_asignado": "Aprobado",
      "nivel_riesgo": "Bajo",
      "regla_aplicada": "RULE_01_AUTO_APROBACION",
      "rol_autorizador": "SISTEMA_AUTO",
      "cuota_estimada": 44.46,
      "dti_calculado": 15.28,
      "tareas_paralelas": []
    }
  }
}
```

### 6.4 Tareas Paralelas, Reglas BRE, Auditoría WORM y Administración

| Método | Ruta | Roles Permitidos | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/tareas` | `OFICIAL_CAMPO`, `VERIFICADOR`, `ANALISTA_JUNIOR`, `ANALISTA`, `ADMIN` | Lista tareas paralelas con filtros (`solicitud_id`, `estado`, `tipo_tarea`) |
| `PATCH` | `/api/v1/tareas/:id/completar` | `OFICIAL_CAMPO`, `VERIFICADOR`, `ANALISTA_JUNIOR`, `ANALISTA`, `ADMIN` | Dictamina `Completada` o `Rechazada`; evalúa Compuerta Join y dispara Cortocircuito Fail-Fast si aplica |
| `GET` | `/api/v1/reglas` | Lectura pública / Portal BPM | Lista reglas declarativas en SQLite (`reglas_negocio`) |
| `POST` | `/api/v1/reglas` | `ADMIN` | Crea nueva regla declarativa en caliente |
| `PATCH` / `PUT` | `/api/v1/reglas/:id` | `ADMIN` | Modifica umbrales (`maxMonto`, `minIngresos`, `minScore`, `maxDti`, `rolAutorizador`, `activa`) en caliente con auditoría WORM |
| `POST` | `/api/v1/reglas/simular` | `ADMIN`, `COMITE_RIESGOS`, `ASESOR` | Evaluación *Dry-Run* sin persistencia |
| `GET` | `/api/v1/auditoria` | `ADMIN`, `GERENTE_RIESGOS`, `AUDITOR_SOX`, `COMITE_RIESGOS` | Consulta eventos de `audit_logs` con filtros |
| `GET` | `/api/v1/auditoria/metricas-sla` | Autenticado (todos) | KPIs ejecutivos y tiempos promedio por etapa vs SLA |
| `GET` | `/api/v1/auditoria/verificar-integridad` | `AUDITOR_SOX`, `ADMIN` | Recalcula cadena SHA-256 desde `GENESIS_BLOCK_AURUM_BPM_CREDIT_CORE` |
| `GET` | `/api/v1/auditoria/exportar` | `AUDITOR_SOX`, `ADMIN` | Descarga reportes CSV (UTF-8 BOM) o JSON de solicitudes o auditoría |
| `GET` / `DELETE` | `/api/v1/notificaciones` | Portal BPM | Consulta o limpia historial de notificaciones Email/SMS |
| `POST` | `/api/v1/admin/reset-factory` | `ADMIN` *(estricto)* | Purga solicitudes/tareas/notificaciones y restaura estado de fábrica con triggers activos |
