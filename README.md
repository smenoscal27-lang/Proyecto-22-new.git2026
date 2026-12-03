# AURUM BPM Credit Core 💳🏛️

> **Motor Inteligente de Aprobación de Créditos de Consumo mediante Flujos Dinámicos (BPM)**  
> Plataforma bancaria y fintech en Node.js + Express + SQLite (`WAL`) con consulta en tiempo real al SRI de Ecuador y validación Módulo 10/11, orquestación paralela (*Fork-Join*) con cortocircuito *Fail-Fast*, motor de reglas BRE desacoplado en caliente, simulador y Tabla de Amortización Francesa, RBAC con firmas HMAC-SHA256, cifrado en reposo **AES-256-GCM** y bitácora forense inmutable **WORM** encadenada con SHA-256.

---

## 📋 Resumen Ejecutivo

**AURUM BPM Credit Core** automatiza el ciclo completo de originación, evaluación paramétrica, verificación concurrente y formalización de créditos de consumo:

- **Validación Telemática Ecuador (KYC):** Verifica matemáticamente cédulas (10 dígitos, Módulo 10) y RUCs (13 dígitos, Módulo 10/11) y consulta en vivo los servicios públicos del **SRI en Línea** (`ConsolidadoContribuyente/obtenerPorNumerosRuc` y `Persona/obtenerPorTipoIdentificacion`), con caché y auto-registro en SQLite `padron_ciudadanos`.
- **Motor BRE Desacoplado en SQLite (`reglas_negocio`):** Evalúa en tiempo real 3 rutas configurables en caliente sin reiniciar el servidor:
  - **Ruta Verde (`RULE_01_AUTO_APROBACION`):** Auto-aprobación instantánea de bajo riesgo (`Monto <= $5,000`, `Ingresos >= $900`, `Score >= 700`, `DTI <= 35%`).
  - **Ruta Ámbar (`RULE_02_TAREAS_PARALELAS`):** Bifurcación **Fork-Join** simultánea entre verificación domiciliaria (`VERIFICADOR`) y validación telefónica (`ANALISTA_JUNIOR`). Ante un rechazo se activa el **Cortocircuito Fail-Fast** en `30 ms`, cancelando la tarea restante y ahorrando **\$85.00 USD** y **4.5 horas**.
  - **Ruta Roja (`RULE_03_ESCALAR_GERENCIA`):** Escalamiento obligatorio a **Gerencia de Riesgos** (`GERENTE_RIESGOS`) para montos elevados o perfiles fuera de rango automático.
- **Seguridad y Auditoría Bancaria:** Cifrado **AES-256-GCM** en reposo, **Helmet**, **Fail2Ban lógico**, *Rate Limiting* diferenciado, validación de entrada anti-XSS/SQLi/HPP y tabla `audit_logs` protegida por disparadores **WORM** que bloquean `UPDATE` y `DELETE`.

---

## 📚 Documentación Completa (`documentacion/`)

Toda la documentación técnica, operativa, de pruebas y auditoría se encuentra organizada en la carpeta [`documentacion/`](./documentacion):

| Documento | Contenido |
| :--- | :--- |
| [01 — Documentación Técnica y Arquitectura](./documentacion/01_DOCUMENTACION_TECNICA_Y_ARQUITECTURA.md) | Objetivo de negocio, arquitectura por capas, estructura completa de archivos, esquema SQLite (`WAL` + triggers WORM), flujo BPM de 4 nodos, endpoints REST, Módulo 10/11 y conexión SRI. |
| [02 — Manual de Usuario](./documentacion/02_MANUAL_DE_USUARIO.md) | Guía paso a paso para usuarios finales: inicio de sesión, roles operativos, registro de solicitudes, validación SRI/Auto-registro, bandejas Fork-Join, edición del Motor BRE, Métricas SLA e Historial WORM. |
| [03 — Credenciales y Casos de Prueba](./documentacion/03_CREDENCIALES_Y_CASOS_DE_PRUEBA.md) | Directorio oficial de usuarios, contraseñas y permisos RBAC, cédulas y RUCs verificados (inválida, SRI en vivo, padrón local y auto-registro) y escenarios detallados Ruta Verde / Ámbar / Roja. |
| [04 — Evidencia de Pruebas y Auditoría](./documentacion/04_EVIDENCIA_PRUEBAS_Y_AUDITORIA.md) | Resultados reales de `test:identity` (`17/17`), `test:security` (`9/9`), `test:finance` (`5/5`) y `test:api` (`6/6`), ejemplos reales de registros `audit_logs` SHA-256, bloqueos WORM y controles de seguridad. |

---

## ⚡ Guía Rápida de Instalación y Puesta en Marcha

### Requisitos
- **Node.js** 18.x LTS o superior (verificado en Node.js `v24.14.0`).
- **npm** 9.x o superior.

### Instalación y Arranque
1. **Instalar dependencias:**
   ```bash
   npm install
   ```
2. **Configurar variables de entorno:**
   Copia `.env.example` a `.env` (puerto por defecto `3000`, HTTPS opcional `3443` y SQLite `./creditos.db`):
   ```powershell
   copy .env.example .env
   ```
3. **Iniciar el servidor:**
   ```bash
   npm start
   ```
   *(Para desarrollo con recarga automática usa `npm run dev`; para dejar la base limpia de fábrica ejecuta `npm run reset:factory`.)*
4. **Abrir en el navegador:**
   - Local HTTP: **`http://localhost:3000`**
   - Local HTTPS (si hay certificados en `certs/`): **`https://localhost:3443`**

---

## 🧪 Scripts Disponibles en `package.json`

| Comando | Descripción |
| :--- | :--- |
| `npm start` | Inicia el servidor Express HTTP/HTTPS (`node server.js`). |
| `npm run dev` | Inicia el servidor en modo observador (`node --watch server.js`). |
| `npm run reset:factory` | Restaura SQLite a estado de fábrica (`0` solicitudes, tareas y notificaciones; triggers WORM activos). |
| `npm run test:identity` | Ejecuta 17 pruebas unitarias y en vivo de Módulo 10/11, `padron_ciudadanos` y API SRI. |
| `npm run test:security` | Ejecuta 9 pruebas de hardening (XSS, SQLi, RBAC HMAC, HPP, Rate Limit, Fail2Ban y KYC). |
| `npm run test:finance` | Audita Tabla de Amortización Francesa, TEA/TCEA, DTI y cortocircuito Fail-Fast. |
| `npm run test:api` | Prueba el ciclo de vida del crédito, tareas paralelas y rechazo Fail-Fast en Nodo 1 KYC. |
| `npm run test:db` / `npm run test:wal` | Verifica esquemas relacionales, modo `WAL`, llaves foráneas y triggers WORM. |

---

## 👥 Acceso Rápido por Roles

| Rol | Correo | Contraseña | Función Principal |
| :--- | :--- | :--- | :--- |
| **`ADMIN`** | `smenoscal27@gmail.com` / `admin@aurum.com` | `Flowsixsongs2009*` / `Admin2026*` | Administración total, Motor BRE, cambio de vistas de rol, fábrica y WORM |
| **`ASESOR`** | `asesor@aurum.com` | `Venta2026*` | Originación de créditos, validación SRI y simulador DTI/Amortización |
| **`ANALISTA_JUNIOR`** | `analista@aurum.com` | `Analista2026*` | Validación telefónica de referencias en Ruta Ámbar (Fork-Join) |
| **`VERIFICADOR`** | `verificador@aurum.com` | `Verif2026*` | Verificación domiciliaria y de campo en Ruta Ámbar (Fork-Join) |
| **`GERENTE_RIESGOS`** | `gerencia@aurum.com` | `Gerencia2026*` | Resolución y dictamen de expedientes escalados en Ruta Roja |

*(Para pruebas heredadas o detalle completo de permisos y casos de prueba, consulta [`documentacion/03_CREDENCIALES_Y_CASOS_DE_PRUEBA.md`](./documentacion/03_CREDENCIALES_Y_CASOS_DE_PRUEBA.md).)*

---

## 📄 Licencia

Distribuido bajo licencia `ISC` con fines de evaluación técnica, certificación académica y desarrollo profesional.
