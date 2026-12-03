# Evidencia de Pruebas y Auditoría — AURUM BPM Credit Core

Resultados reales obtenidos tras ejecutar la batería completa de pruebas automatizadas del repositorio y verificar los controles de inmutabilidad WORM y ciberseguridad.

---

## 1. Resumen Ejecutivo de Ejecución de Pruebas

| Script (`package.json`) | Archivo Ejecutado | Resultado | Cobertura Verificada |
| :--- | :--- | :---: | :--- |
| `npm run test:identity` | [`test-identity-sri.js`](../test-identity-sri.js) | **17 / 17 PASS** (0 fallos) | Tabla `padron_ciudadanos`, Módulo 10/11 (cédula y RUC), casos académicos, Escenario C sin nombres inventados, auto-registro SQLite y consultas en vivo al SRI (`srienlinea.sri.gob.ec`) |
| `npm run test:security` | [`test-security.js`](../test-security.js) | **9 / 9 PASS** (100%) | Bloqueo XSS, bloqueo SQLi, RBAC 401/403 + HMAC-SHA256 `timingSafeEqual`, Parameter Pollution (`HPP`), Rate Limiters, Fail2Ban (jail 30 min), log forense y Fail-Fast KYC |
| `npm run test:finance` | [`test-amortization.js`](../test-amortization.js) | **5 / 5 bloques PASS** (100%) | Amortización francesa exacta con cierre `$0.00` (6 casos), tasas TEA `16%` / TEM `1.33%` / TCEA `17.2%`, DTI, validaciones HTTP 400 y Cortocircuito Fail-Fast Join |
| `npm run test:api` | [`test-credit-api.js`](../test-credit-api.js) | **6 / 6 bloques PASS** (100%) | Enrutamiento Verde/Ámbar/Rojo, creación de tareas paralelas, auditoría de solicitud, rechazo KYC por cédula inválida y nombre vacío, avance de `0931210702` |
| `npm run reset:factory` | [`reset-factory.js`](../reset-factory.js) | **PASS** | Restauración de fábrica (`0` solicitudes, `0` tareas, `0` notificaciones, triggers WORM activos y `PRAGMA wal_checkpoint(TRUNCATE)`) |

---

## 2. Evidencia Detallada por Suite de Pruebas

### 2.1 `npm run test:identity` (`node test-identity-sri.js`)
```text
[TEST 0] Verificación de tabla SQLite padron_ciudadanos:
  ✔ [PASS] Tabla padron_ciudadanos inicializada y sincronizada (0931210702: Sebastián Guillermo Menoscal Alvarado).

[TEST 1] Validación matemática Módulo 10 de Cédula Ecuatoriana:
  ✔ [PASS] Rechazo inmediato ante cédula de menos de 10 dígitos.
  ✔ [PASS] Rechazo ante provincia inexistente (99).
  ✔ [PASS] Rechazo ante tercer dígito mayor o igual a 6.
  ✔ [PASS] Escenario A (0912345678): Rechazo HTTP 400 con mensaje oficial ante fallo de Módulo 10.
  ✔ [PASS] Escenario A RUC 13 dígitos (0912345678001): Rechazo HTTP 400 con mensaje oficial ante fallo de Módulo 10.

[TEST 2] Compatibilidad con Padrón Institucional y Casos Académicos:
  ✔ [PASS] Cédula 0921656088 verificada: Ruth Soraida Alvarado Rodríguez [ACTIVO - REGISTRO CIVIL].
  ✔ [PASS] Cédula 0931210702 verificada en Padrón Institucional / SQLite.
  ✔ [PASS] Caso 1 (0928374651): Sofía Salgado Pardo verificado exitosamente.
  ✔ [PASS] Caso 2 (1719283747): Verificado exitosamente [Diego Montalvo Rueda - Padrón Institucional Verificado (Caso 2: Tareas Paralelas)].
  ✔ [PASS] Caso 3 (0912039484): Roberto Benítez Mendoza verificado exitosamente.

[TEST 3] Cédula válida sin RUC ni padrón (Sin nombres inventados -> ingreso manual):
  ✔ [PASS] Escenario C: Devuelve valida: true, encontrada: false, nombres vacío y mensaje para auto-registro.

[TEST 4] Auto-registro en padron_ciudadanos al enviar solicitud (POST /api/v1/creditos):
  ✔ [PASS] Cédula y nombre ingresados manualmente quedaron guardados en padron_ciudadanos para futuras consultas.

[TEST 5] Consulta en vivo al SRI en Línea (srienlinea.sri.gob.ec) y persistencia en SQLite:
  ✔ [PASS] Datos reales extraídos del SRI (Cédula 10 dígitos) y guardados en padron_ciudadanos: WRIGHT DURAN BALLEN RONALD OWEN
  ✔ [PASS] Datos reales extraídos del SRI vía body.ruc (1701529958001): WRIGHT DURAN BALLEN RONALD OWEN
  ✔ [PASS] Datos reales extraídos del SRI para 0921656070 vía body.ruc: ALVARADO RODRIGUEZ MARTHA ELIZABETH
  ✔ [PASS] Datos reales extraídos del SRI para RUC Sociedad vía body.ruc (1790016919001): CORPORACION FAVORITA C.A.

TOTAL PRUEBAS: 17 | EXITOSAS: 17 | FALLIDAS: 0
```

### 2.2 `npm run test:security` (`node test-security.js`)
```text
[TEST 1] Inyectando payload XSS en cliente_nombre: "<script>alert('XSS')</script>"
 -> Código HTTP: 400 | Código de Seguridad: SEC_INVALID_NAME -> [ÉXITO]
[TEST 2] Inyectando vector XSS avanzado: "Carlos <img src=x onerror=alert(1)>"
 -> Código HTTP: 400 | Código de Seguridad: SEC_INVALID_NAME -> [ÉXITO]
[TEST 3] Inyectando payload SQLi en cliente_cedula: "' OR '1'='1"
 -> Código HTTP: 400 | Código de Seguridad: SEC_INVALID_DOCUMENT -> [ÉXITO]
[TEST 4] Evaluando Control de Acceso Basado en Roles (RBAC):
 -> 4.1 Petición anónima -> HTTP 401
 -> 4.2 OFICIAL_CAMPO intentando crear créditos -> HTTP 403
 -> 4.3 ASESOR con firma HMAC válida -> Acceso concedido (timing-safe)
[TEST 5] Prevención de Parameter Pollution (HPP) -> SEC_HPP_DETECTED [ÉXITO]
[TEST 6] Rate Limiters: Creación 5/15m | Transición 5/15m | Directorios 100/15m [ÉXITO]
[TEST 7] Fail2Ban: IP 198.51.100.44 bloqueada 30 min tras 5 incidentes -> HTTP 403 (SEC_IP_TEMPORARILY_BLOCKED)
[TEST 8] Archivo forense activo: logs/security-audit.log (167 eventos registrados en la corrida)
[TEST 9] Rechazo Fail-Fast KYC Módulo 10 -> HTTP 400 (FAIL_FAST_NODO_1_KYC)
```

### 2.3 `npm run test:finance` (`node test-amortization.js`)
```text
[TEST 1] Amortización francesa y cierre exacto en 0.00:
  ✔ Microcrédito 12m ($1,000): Cuota Base $90.73 | Total Pagar: $1092.07 | Saldo Final: $0.00 | Capital: $1000.00
  ✔ Consumo Estándar 18m ($3,500): Cuota Base $220 | Total Pagar: $3977.22 | Saldo Final: $0.00 | Capital: $3500.00
  ✔ Riesgo Medio 24m ($7,500): Cuota Base $367.22 | Total Pagar: $8862.64 | Saldo Final: $0.00 | Capital: $7500.00
  ✔ Crédito Mayor 36m ($15,000): Cuota Base $527.36 | Total Pagar: $19134.22 | Saldo Final: $0.00 | Capital: $15000.00
  ✔ Borde Decimal Impar 6m ($490.55): Cuota Base $85.62 | Total Pagar: $514.59 | Saldo Final: $0.00 | Capital: $490.55
  ✔ Borde Mínimo 1m ($50.00): Cuota Base $50.67 | Total Pagar: $50.7 | Saldo Final: $0.00 | Capital: $50.00
[TEST 2] Tasas reguladas: TEA Base 16% | TEM 1.33% | TCEA Total 17.2% (TEA 16.00% + Desgravamen 0.60% + Costos 0.60%)
[TEST 3] DTI: Caso Moderado 29.43% | Sobreendeudamiento 261.46% detectado
[TEST 4] Validaciones API: HTTP 400 ante monto negativo (-500), ingresos $0 y plazo 240 meses
[TEST 5] Compuerta Join Cortocircuito Fail-Fast: SOL-1 -> Rechazado, Tarea ID 2 -> Cancelada, ahorro $85.00 USD / 4.5h, evento [CORTOCIRCUITO_FAIL_FAST]
```

### 2.4 `npm run test:api` (`node test-credit-api.js`)
```text
[TEST 1] Aprobación Directa ($3,000 / $2,200) -> HTTP 201 | Estado: Aprobado | Riesgo: Bajo
[TEST 2] Tareas Paralelas ($7,500 / $1,800) -> HTTP 201 | Estado: Tareas_Paralelas | Tareas: ['Verificacion_Domicilio', 'Referencias_Telefonicas']
[TEST 3] Revisión de Riesgo ($22,000 / $3,500) -> HTTP 201 | Estado: Revision_Riesgo | Riesgo: Alto
[TEST 4] Listado de solicitudes -> Total encontradas: 4
[TEST 5] Detalle Solicitud ID 3 -> 2 Tareas Paralelas | 2 Eventos audit_logs (SOLICITUD_ORIGINADA_AES256, DISPARO_TAREAS_PARALELAS_FORK)
[TEST 6] Rechazo Fail-Fast Nodo 1 KYC (Módulo 10) -> HTTP 400 (FAIL_FAST_NODO_1_KYC)
[TEST 6b] Cédula 0931210702 sin archivo adjunto -> HTTP 201 | KYC Aprobado: true | Estado: Aprobado
[TEST 6c] Rechazo Fail-Fast Nodo 1 KYC con nombre vacío -> [ÉXITO]
```

---

## 3. Ejemplos Reales de Registros de Auditoría Inalterables (WORM)

### 3.1 Registros Reales Capturados de SQLite `audit_logs`
Cada evento queda encadenado criptográficamente con el hash `SHA-256` del registro anterior (`registrarLogAuditoria` en [`database.js`](../database.js)):

```json
[
  {
    "id": 15,
    "timestamp": "2026-12-03 01:18:11",
    "responsable": "ASESOR (usr_asesor_01)",
    "accion": "SOLICITUD_ORIGINADA_AES256",
    "solicitud_id": 8,
    "tiempo_ms": 1,
    "transicion_estado": "NUEVA -> Aprobado",
    "estado_anterior": "NUEVA",
    "estado_nuevo": "Aprobado",
    "hash_sha256": "05433bd4b8402f093a3bad859fa8ab8612ac6ad9aff957e3413ed220cd183718",
    "ip": "127.0.0.1"
  },
  {
    "id": 16,
    "timestamp": "2026-12-03 01:18:12",
    "responsable": "MOTOR_BPM (KYC_MODULO_10)",
    "accion": "KYC_IDENTIDAD_RECHAZADO",
    "solicitud_id": 9,
    "tiempo_ms": 8,
    "transicion_estado": "NUEVA -> Rechazado",
    "estado_anterior": "NUEVA",
    "estado_nuevo": "Rechazado",
    "hash_sha256": "a416ad808df4868a2e41993ba5f17deb2ea9f32014fb307f9b6300b33f001b8f",
    "ip": "127.0.0.1"
  }
]
```

### 3.2 Prueba Real de Bloqueo de Triggers WORM (`DELETE` y `UPDATE`)
Al intentar ejecutar `DELETE FROM audit_logs WHERE id = 16` o `UPDATE audit_logs SET accion = 'TAMPER' WHERE id = 16`, SQLite aborta la operación y [`database.js`](../database.js) emite una alerta crítica hacia [`logs/security-audit.log`](../logs/security-audit.log):

```text
WORM_DELETE_BLOCKED: SQLITE_CONSTRAINT: VIOLACION CRITICA DE AUDITORIA: Los registros en audit_logs son estrictamente inmutables. Operacion DELETE denegada.
WORM_UPDATE_BLOCKED: SQLITE_CONSTRAINT: VIOLACION CRITICA DE AUDITORIA: Los registros en audit_logs son estrictamente inmutables. Operacion UPDATE denegada.
```

### 3.3 Eventos Forenses Reales en `logs/security-audit.log`
```json
{"timestamp":"2026-12-03T01:18:12.648Z","severidad":"WARN","tipo_evento":"AUTH_MISSING_CREDENTIALS","ip":"127.0.0.1","usuario":"ANONIMO","rol":"SIN_ROL","endpoint":"N/A N/A","detalle":{"mensaje":"Intento de acceso sin cabeceras x-user-id ni x-user-role"}}
{"timestamp":"2026-12-03T01:18:12.649Z","severidad":"WARN","tipo_evento":"RBAC_FORBIDDEN_ACCESS","ip":"127.0.0.1","usuario":"oficial_campo_99","rol":"VERIFICADOR","endpoint":"N/A N/A","detalle":{"usuario":"oficial_campo_99","rol_actual":"VERIFICADOR","roles_requeridos":["ASESOR","ADMIN"],"endpoint":"undefined undefined"}}
{"timestamp":"2026-12-03T01:18:12.650Z","severidad":"CRITICAL","tipo_evento":"FAIL2BAN_IP_JAILED","ip":"SYSTEM","usuario":"ANONIMO","rol":"SIN_ROL","endpoint":"N/A N/A","detalle":{"ip":"198.51.100.44","motivo":"IP bloqueada por 30 minutos tras registrar 5 incidentes maliciosos","incidentes_previos":["ATAQUE_REITERADO_1","ATAQUE_REITERADO_2","ATAQUE_REITERADO_3","ATAQUE_REITERADO_4","ATAQUE_REITERADO_5"]}}
{"timestamp":"2026-12-03T01:21:08.741Z","severidad":"CRITICAL","tipo_evento":"WORM_AUDIT_TAMPER_TRIGGER_BLOCKED","ip":"SYSTEM","usuario":"ANONIMO","rol":"SIN_ROL","endpoint":"N/A N/A","detalle":{"sql_ejecutado":"DELETE FROM audit_logs WHERE id = ?","parametros":[16],"error_sqlite":"SQLITE_CONSTRAINT: VIOLACION CRITICA DE AUDITORIA: Los registros en audit_logs son estrictamente inmutables. Operacion DELETE denegada."}}
```

---

## 4. Medidas de Seguridad Implementadas

| Capa de Seguridad | Mecanismo Implementado | Archivo Fuente |
| :--- | :--- | :--- |
| **Cifrado en Reposo** | **AES-256-GCM** con IV aleatorio de 12 bytes y tag de autenticación de 128 bits (`aes256gcm:<iv>:<tag>:<cipher>`) para cédula e ingresos | [`src/services/crypto.service.js`](../src/services/crypto.service.js) |
| **Integridad de Auditoría (WORM)** | Triggers `BEFORE UPDATE` y `BEFORE DELETE` (`trg_prevent_*`) + encadenamiento **SHA-256** | [`database.js`](../database.js) |
| **Autenticación y RBAC** | Normalización estricta de roles (`ADMIN`, `ASESOR`, `ANALISTA_JUNIOR`, `VERIFICADOR`, `GERENTE_RIESGOS`) + firmas **HMAC-SHA256** comparadas con `crypto.timingSafeEqual` | [`security.middleware.js`](../security.middleware.js) |
| **Hardening HTTP (Helmet)** | `Content-Security-Policy`, `X-Frame-Options: DENY`, `noSniff`, HSTS en producción y cabeceras `no-store` para HTML | [`server.js`](../server.js) |
| **Fail2Ban Lógico & Logs Forenses** | Bloqueo temporal de IP por **30 minutos** tras **5 incidentes** en ventana de **15 minutos**, persistiendo eventos JSONL | [`security.logger.js`](../security.logger.js) |
| **Rate Limiting Diferenciado** | `5 req / 15m` (creación de créditos y transiciones de riesgo), `30 req / 15m` (login), `100 req / 15m` (directorios/auditoría), `150 req / 15m` (API global) | [`security.middleware.js`](../security.middleware.js), [`auth.routes.js`](../auth.routes.js) |
| **Validación y Anti-Inyección** | Sanitización de caracteres de control/HTML (`SEC_INVALID_NAME`), detección de SQLi (`SEC_INVALID_DOCUMENT`), prevención de `HPP` (`SEC_HPP_DETECTED`), límite de body JSON `1mb` (`SEC_MALFORMED_JSON`), `PRAGMA trusted_schema = OFF` | [`security.middleware.js`](../security.middleware.js), [`server.js`](../server.js), [`database.js`](../database.js) |
