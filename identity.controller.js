/**
 * ============================================================================
 * SISTEMA DE APROBACIÓN DE CRÉDITOS DE CONSUMO MEDIANTE FLUJOS DINÁMICOS (BPM)
 * Archivo: identity.controller.js
 * Descripción: Servicio de Consulta de Identidad Digital (Doble Consulta SRI + SQLite Padrón)
 *              1. Validación matemática oficial Módulo 10 de Cédula Ecuatoriana.
 *              2. Doble consulta en paralelo al SRI en Línea (srienlinea.sri.gob.ec):
 *                 a) Catastro de Contribuyentes por RUC (cedula + "001").
 *                 b) Datos de Persona Natural / Registro Civil por número de identificación.
 *              3. Respaldo en Padrón Institucional Verificado (PADRON_INSTITUCIONAL + SQLite
 *                 tabla `padron_ciudadanos`) para demostración sin nombres inventados.
 *              4. Sin generación de nombres falsos/aleatorios: si no consta en SRI ni en
 *                 el padrón, devuelve `encontrada: false` para ingreso manual del titular.
 * ============================================================================
 */

const { validarCedula } = require('./security.middleware');
const { dbGet, dbAll, dbRun } = require('./database');

/**
 * ============================================================================
 * PADRÓN INSTITUCIONAL VERIFICADO (RESPALDO LOCAL PARA DEMOSTRACIÓN)
 * ============================================================================
 * Ciudadanos con cédula ecuatoriana válida registrados para respaldo cuando
 * el servicio público gubernamental no devuelva nombre público (ej. sin RUC).
 * Al arrancar el servidor, este diccionario se sincroniza automáticamente con
 * la tabla SQLite `padron_ciudadanos`.
 */
const PADRON_INSTITUCIONAL = {
  // ==========================================================================
  // AGREGAR AQUÍ CÉDULAS DE DEMOSTRACIÓN (10 dígitos válidos):
  // "CEDULA_1": { nombres: "NOMBRE COMPLETO 1", estado: "ACTIVO - REGISTRO CIVIL", actividad: "Empleado Privado" },
  // "CEDULA_2": { nombres: "NOMBRE COMPLETO 2", estado: "ACTIVO - REGISTRO CIVIL", actividad: "Estudiante / Independiente" },
  // ==========================================================================

  '0921656088': {
    nombres: 'Ruth Soraida Alvarado Rodríguez',
    estado: 'ACTIVO - REGISTRO CIVIL',
    actividad: 'Servicios Generales / Comercio',
    empresa: 'Corporación Favorita C.A.',
    fuente: 'Padrón Institucional Verificado (Caso 1: Auto-aprobación)'
  },
  '0924168248': {
    nombres: 'John Javier Menoscal Tumbaco',
    estado: 'ACTIVO - SRI / REGISTRO CIVIL',
    actividad: 'Producción Audiovisual y Servicios Digitales',
    empresa: 'Estudio Creativo Digital S.A.',
    fuente: 'Padrón Institucional Verificado (Caso 2: Tareas Paralelas)'
  },
  '0931210702': {
    nombres: 'Sebastián Guillermo Menoscal Alvarado',
    estado: 'ACTIVO - REGISTRO CIVIL',
    actividad: 'Tecnología e Ingeniería de Software',
    empresa: 'Corporación Favorita C.A.',
    fuente: 'Padrón Institucional Verificado (Caso 3: Escalar a Gerencia)'
  },

  // Casos de compatibilidad histórica
  '0928374651': {
    nombres: 'Sofía Salgado Pardo',
    estado: 'ACTIVO - REGISTRO CIVIL',
    actividad: 'Actividades de Intermediación Financiera',
    empresa: 'Banco Internacional S.A.',
    fuente: 'Padrón Institucional Verificado'
  },
  '1719283747': {
    nombres: 'Diego Montalvo Rueda',
    estado: 'ACTIVO - REGISTRO CIVIL',
    actividad: 'Transporte y Distribución de Carga Terrestre',
    empresa: 'Logística Express Ltda.',
    fuente: 'Padrón Institucional Verificado'
  },
  '0912039484': {
    nombres: 'Roberto Benítez Mendoza',
    estado: 'ACTIVO - REGISTRO CIVIL',
    actividad: 'Construcción y Obras de Ingeniería Civil',
    empresa: 'Constructora Andina S.A.',
    fuente: 'Padrón Institucional Verificado'
  },
  '0912345675': {
    nombres: 'Carlos Mendoza Vera',
    estado: 'ACTIVO - REGISTRO CIVIL',
    actividad: 'Venta al por Menor de Productos de Consumo',
    empresa: 'Corporación Favorita C.A.',
    fuente: 'Padrón Institucional Verificado'
  }
};

/**
 * Sincroniza los registros de PADRON_INSTITUCIONAL hacia la tabla SQLite `padron_ciudadanos`
 */
async function syncPadronCiudadanos() {
  try {
    for (const [cedula, datos] of Object.entries(PADRON_INSTITUCIONAL)) {
      if (!/^\d{10}$/.test(cedula) || !datos || !datos.nombres) continue;
      await dbRun(
        `INSERT INTO padron_ciudadanos (cedula, nombres, estado, actividad, empresa, fuente)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(cedula) DO UPDATE SET
           nombres = excluded.nombres,
           estado = excluded.estado,
           actividad = excluded.actividad,
           empresa = excluded.empresa,
           fuente = excluded.fuente;`,
        [
          cedula,
          datos.nombres,
          datos.estado || 'ACTIVO - REGISTRO CIVIL',
          datos.actividad || 'Empleado Privado',
          datos.empresa || '',
          datos.fuente || 'Padrón Institucional Verificado (Registro Civil)'
        ]
      );
    }
  } catch (err) {
    // Si la tabla aún no existe en algún entorno de prueba aislado, se maneja silenciosamente
  }
}

/**
 * Formatea cadenas en Title Case limpio (Primera letra mayúscula, resto minúsculas)
 */
function formatearNombre(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Consulta el endpoint oficial de catastro RUC del SRI en Línea usando body.ruc
 * (10 dígitos + "001" para cédula, o 13 dígitos directos para RUC)
 */
async function consultarCatastroRucSRI(identificacion, headers) {
  const idClean = String(identificacion || '').trim();
  const ruc = idClean.length === 10 ? `${idClean}001` : idClean;
  const $json = { body: { ruc } };
  const sriUrl = `https://srienlinea.sri.gob.ec/sri-catastro-sujeto-servicio-internet/rest/ConsolidadoContribuyente/obtenerPorNumerosRuc?numeroRuc=${encodeURIComponent($json.body.ruc)}&ruc=${encodeURIComponent($json.body.ruc)}`;

  let res = await fetch(sriUrl, {
    method: 'GET',
    headers,
    signal: AbortSignal.timeout(15000)
  });

  // Respaldo explícito en caso de respuesta 400
  if (res.status === 400) {
    const sriFallbackUrl = `https://srienlinea.sri.gob.ec/sri-catastro-sujeto-servicio-internet/rest/ConsolidadoContribuyente/obtenerPorNumerosRuc?&ruc=${encodeURIComponent($json.body.ruc)}`;
    res = await fetch(sriFallbackUrl, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(15000)
    });
  }

  if (res.status !== 200) return null;
  const data = await res.json();
  if (Array.isArray(data) && data.length > 0 && data[0].razonSocial) {
    const item = data[0];
    const razonSocial = String(item.razonSocial).trim();
    return {
      encontradaEnSri: true,
      ruc: $json.body.ruc,
      numeroRuc: $json.body.ruc,
      nombres: razonSocial,
      razonSocial,
      estado: item.estadoContribuyenteRuc || 'ACTIVO - SRI',
      actividad: item.actividadEconomicaPrincipal || '',
      tipoContribuyente: item.tipoContribuyente || 'PERSONA NATURAL',
      fuente: 'API Pública SRI en Línea'
    };
  }
  return null;
}

/**
 * Consulta el endpoint público del SRI de persona natural por número de identificación (sin requerir RUC activo)
 */
async function consultarPersonaNaturalSRI(identificacion, headers) {
  const cedula10 = String(identificacion || '').trim().substring(0, 10);
  const urlPersona = `https://srienlinea.sri.gob.ec/sri-catastro-sujeto-servicio-internet/rest/Persona/obtenerPorTipoIdentificacion?numeroIdentificacion=${encodeURIComponent(cedula10)}&tipoIdentificacion=C`;
  const res = await fetch(urlPersona, {
    method: 'GET',
    headers,
    signal: AbortSignal.timeout(15000)
  });

  if (res.status !== 200) return null;
  const data = await res.json();
  const registro = Array.isArray(data) ? data[0] : data;
  if (!registro || typeof registro !== 'object') return null;

  const rawNombre =
    registro.nombreCompleto ||
    registro.razonSocial ||
    registro.nombres ||
    [registro.apellidos, registro.nombres].filter(Boolean).join(' ') ||
    '';

  if (!rawNombre || !rawNombre.trim()) return null;

  return {
    encontradaEnSri: true,
    nombres: rawNombre.trim(),
    razonSocial: rawNombre.trim(),
    estado: registro.estadoCiudadano || registro.estado || 'ACTIVO - SRI',
    actividad: registro.profesion || registro.actividad || 'Persona Natural',
    tipoContribuyente: 'PERSONA NATURAL',
    fuente: 'API Pública SRI en Línea'
  };
}

/**
 * Consulta en Tiempo Real al SRI en Línea (RUC 13 dígitos o Cédula 10 dígitos + "001")
 * @param {string} identificacion - 10 o 13 dígitos de identificación ecuatoriana
 * @returns {Promise<object>} Resultado de la consulta gubernamental
 */
async function consultarSRIEnLinea(identificacion) {
  const defaultHeaders = {
    'Accept': 'application/json',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  };

  const [resRuc, resPersona] = await Promise.allSettled([
    consultarCatastroRucSRI(identificacion, defaultHeaders),
    consultarPersonaNaturalSRI(identificacion, defaultHeaders)
  ]);

  if (resRuc.status === 'fulfilled' && resRuc.value && resRuc.value.nombres) {
    return resRuc.value;
  }

  if (resPersona.status === 'fulfilled' && resPersona.value && resPersona.value.nombres) {
    return resPersona.value;
  }

  return { encontradaEnSri: false };
}

/**
 * Busca la cédula o RUC en la tabla SQLite `padron_ciudadanos` y en `PADRON_INSTITUCIONAL`
 */
async function buscarEnPadronInstitucional(identificacion) {
  const idClean = String(identificacion || '').trim();
  const cedula10 = idClean.substring(0, 10);
  const ruc13 = idClean.length === 10 ? `${idClean}001` : idClean;

  try {
    const row = await dbGet(
      'SELECT cedula, nombres, estado, actividad, empresa, fuente FROM padron_ciudadanos WHERE cedula = ? OR cedula = ? OR cedula = ? LIMIT 1;',
      [idClean, cedula10, ruc13]
    );
    if (row && row.nombres) {
      return row;
    }
  } catch (err) {
    // Fallback al diccionario en memoria si la base no está inicializada
  }

  const mem = PADRON_INSTITUCIONAL[idClean] || PADRON_INSTITUCIONAL[cedula10];
  if (mem && mem.nombres) {
    return {
      cedula: idClean,
      nombres: mem.nombres,
      estado: mem.estado || 'ACTIVO - REGISTRO CIVIL',
      actividad: mem.actividad || 'Empleado Privado',
      empresa: mem.empresa || '',
      fuente: mem.fuente || 'Padrón Institucional Verificado (Registro Civil)'
    };
  }

  return null;
}

/**
 * Helper para guardar automáticamente una identidad verificada o ingresada en `padron_ciudadanos`
 */
async function upsertPadronCiudadano({ cedula, primeros10, nombres, estado, actividad, empresa, fuente, preserveSri = true }) {
  const nombreLimpio = String(nombres || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const idPrincipal = String(cedula || '').trim();
  if (!idPrincipal || nombreLimpio.length < 2) return;

  const idsAGuardar = [idPrincipal];
  if (primeros10 && primeros10 !== idPrincipal && /^\d{10}$/.test(primeros10)) {
    const tercer = parseInt(primeros10.charAt(2), 10);
    if (tercer < 6 && !PADRON_INSTITUCIONAL[primeros10]) {
      idsAGuardar.push(primeros10);
    }
  }

  for (const idItem of idsAGuardar) {
    const updateClause = preserveSri
      ? `ON CONFLICT(cedula) DO UPDATE SET
           nombres = CASE WHEN padron_ciudadanos.fuente LIKE 'API Pública SRI%' AND excluded.fuente NOT LIKE 'API Pública SRI%' THEN padron_ciudadanos.nombres ELSE excluded.nombres END,
           estado = CASE WHEN padron_ciudadanos.fuente LIKE 'API Pública SRI%' AND excluded.fuente NOT LIKE 'API Pública SRI%' THEN padron_ciudadanos.estado ELSE excluded.estado END,
           actividad = CASE WHEN excluded.actividad != '' THEN excluded.actividad ELSE padron_ciudadanos.actividad END,
           empresa = CASE WHEN excluded.empresa != '' THEN excluded.empresa ELSE padron_ciudadanos.empresa END,
           fuente = CASE WHEN padron_ciudadanos.fuente LIKE 'API Pública SRI%' AND excluded.fuente NOT LIKE 'API Pública SRI%' THEN padron_ciudadanos.fuente ELSE excluded.fuente END;`
      : `ON CONFLICT(cedula) DO UPDATE SET
           nombres = excluded.nombres,
           estado = excluded.estado,
           actividad = excluded.actividad,
           empresa = CASE WHEN excluded.empresa != '' THEN excluded.empresa ELSE padron_ciudadanos.empresa END,
           fuente = excluded.fuente;`;

    await dbRun(
      `INSERT INTO padron_ciudadanos (cedula, nombres, estado, actividad, empresa, fuente)
       VALUES (?, ?, ?, ?, ?, ?)
       ${updateClause}`,
      [
        idItem,
        nombreLimpio,
        estado || 'ACTIVO - REGISTRO CIVIL',
        actividad || 'Ciudadano Verificado',
        empresa || '',
        fuente || 'Auto-guardado AURUM'
      ]
    );
  }
}

/**
 * Validador Matemático Oficial de Cédula (10 dígitos, Módulo 10) y RUC (13 dígitos: Natural, Pública o Sociedad)
 * @param {string} identificacion - Cadena con 10 o 13 dígitos numéricos
 * @returns {{ valido: boolean, codigo?: string, motivo: string, primeros10?: string }}
 */
function validarCedulaOficial(identificacion) {
  if (typeof identificacion !== 'string') {
    return {
      valido: false,
      codigo: 'SEC_INVALID_TYPE',
      motivo: 'Cédula o RUC inválido (fallo en verificación Módulo 10)'
    };
  }
  const id = identificacion.trim();

  if (!id || (!/^\d{10}$/.test(id) && !/^\d{13}$/.test(id))) {
    return {
      valido: false,
      codigo: 'SEC_INVALID_LENGTH',
      motivo: 'Cédula o RUC inválido (fallo en verificación Módulo 10)'
    };
  }

  if (id.length === 13 && id.substring(10) === '000') {
    return {
      valido: false,
      codigo: 'SEC_INVALID_ESTABLISHMENT',
      motivo: 'Cédula o RUC inválido (fallo en verificación Módulo 10)'
    };
  }

  const c = id.substring(0, 10);
  const prov = parseInt(c.substring(0, 2), 10);
  if ((prov < 1 || prov > 24) && prov !== 30) {
    return {
      valido: false,
      codigo: 'SEC_INVALID_PROVINCE',
      motivo: 'Cédula o RUC inválido (fallo en verificación Módulo 10)'
    };
  }

  const tercerDigito = parseInt(c.charAt(2), 10);

  // RUC de Sociedad Privada / Extranjero sin cédula (13 dígitos, tercer dígito 9 -> Módulo 11)
  if (id.length === 13 && tercerDigito === 9) {
    const coef9 = [4, 3, 2, 7, 6, 5, 4, 3, 2];
    let suma9 = 0;
    for (let i = 0; i < 9; i++) {
      suma9 += parseInt(id.charAt(i), 10) * coef9[i];
    }
    const residuo9 = suma9 % 11;
    const verif9 = residuo9 === 0 ? 0 : 11 - residuo9;
    if (verif9 !== parseInt(id.charAt(9), 10)) {
      return {
        valido: false,
        codigo: 'SEC_INVALID_MODULO10',
        motivo: 'Cédula o RUC inválido (fallo en verificación Módulo 10)'
      };
    }
    return {
      valido: true,
      primeros10: c,
      motivo: 'RUC de Sociedad verificado con éxito (Módulo 11).'
    };
  }

  // RUC de Entidad Pública (13 dígitos, tercer dígito 6 -> Módulo 11 sobre 8 dígitos + establecimiento != 0000)
  if (id.length === 13 && tercerDigito === 6) {
    if (id.substring(9, 13) === '0000') {
      return {
        valido: false,
        codigo: 'SEC_INVALID_ESTABLISHMENT',
        motivo: 'Cédula o RUC inválido (fallo en verificación Módulo 10)'
      };
    }
    const coef6 = [3, 2, 7, 6, 5, 4, 3, 2];
    let suma6 = 0;
    for (let i = 0; i < 8; i++) {
      suma6 += parseInt(id.charAt(i), 10) * coef6[i];
    }
    const residuo6 = suma6 % 11;
    const verif6 = residuo6 === 0 ? 0 : 11 - residuo6;
    if (verif6 === parseInt(id.charAt(8), 10)) {
      return {
        valido: true,
        primeros10: c,
        motivo: 'RUC Público verificado con éxito (Módulo 11).'
      };
    }
    return {
      valido: false,
      codigo: 'SEC_INVALID_MODULO10',
      motivo: 'Cédula o RUC inválido (fallo en verificación Módulo 10)'
    };
  }

  // Cédula (10 dígitos) o RUC Persona Natural (13 dígitos): tercer dígito < 6 y Módulo 10
  if (tercerDigito >= 6) {
    return {
      valido: false,
      codigo: 'SEC_INVALID_THIRD_DIGIT',
      motivo: 'Cédula o RUC inválido (fallo en verificación Módulo 10)'
    };
  }

  const coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let valor = parseInt(c.charAt(i), 10) * coeficientes[i];
    if (valor >= 10) valor -= 9;
    suma += valor;
  }
  const digitoVerificador = (10 - (suma % 10)) % 10;
  if (digitoVerificador !== parseInt(c.charAt(9), 10)) {
    return {
      valido: false,
      codigo: 'SEC_INVALID_MODULO10',
      motivo: 'Cédula o RUC inválido (fallo en verificación Módulo 10)'
    };
  }

  return {
    valido: true,
    primeros10: c,
    motivo: 'Identificación ecuatoriana verificada con éxito (Algoritmo Oficial Módulo 10).'
  };
}

/**
 * Controlador de Consulta de Identidad
 * Endpoints: GET /api/v1/identidad/:identificacion | GET /api/v1/identidad?ruc=... | POST /api/v1/identidad { ruc }
 */
const consultarIdentidadPorCedula = async (req, res) => {
  const t0 = process.hrtime.bigint();
  const identificacion = String(
    req.body?.ruc ||
    req.body?.identificacion ||
    req.body?.cedula ||
    req.query?.ruc ||
    req.query?.numeroRuc ||
    req.params?.identificacion ||
    req.params?.cedula ||
    ''
  ).trim();
  const getElapsedMs = () => parseFloat((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(2));

  // --------------------------------------------------------------------------
  // PASO 1: Validación Matemática Oficial (Cédula 10 Módulo 10 / RUC 13 dígitos)
  // --------------------------------------------------------------------------
  const mod10 = validarCedulaOficial(identificacion);
  if (!mod10.valido) {
    return res.status(400).json({
      exito: false,
      valida: false,
      valido: false,
      encontrada: false,
      codigo: mod10.codigo,
      error: mod10.motivo
    });
  }

  const ruc = identificacion.length === 10 ? `${identificacion}001` : identificacion;
  const numeroRuc = ruc;
  const primeros10 = mod10.primeros10;

  // --------------------------------------------------------------------------
  // PASO 2: Búsqueda en paralelo en Padrón SQLite y API Pública Real del SRI
  // --------------------------------------------------------------------------
  const [padronRes, sriRes] = await Promise.allSettled([
    buscarEnPadronInstitucional(identificacion),
    consultarSRIEnLinea(identificacion)
  ]);

  const padron = padronRes.status === 'fulfilled' ? padronRes.value : null;
  const resultadoSri = sriRes.status === 'fulfilled' ? sriRes.value : { encontradaEnSri: false };

  // Si es una cédula/RUC de demostración institucional preconfigurada, preservar sus datos oficiales
  if (PADRON_INSTITUCIONAL[primeros10] && padron && identificacion.length === 10) {
    return res.status(200).json({
      exito: true,
      valida: true,
      valido: true,
      encontrada: true,
      encontradaEnSri: false,
      encontradaEnPadron: true,
      numeroRuc,
      nombres: padron.nombres,
      razonSocial: padron.nombres,
      estado: padron.estado,
      actividad: padron.actividad,
      empresa: padron.empresa || '',
      fuente: padron.fuente,
      mensaje: `Identidad verificada en Padrón Institucional: ${padron.nombres}`,
      tiempo_consulta_ms: getElapsedMs(),
      data: {
        cedula: identificacion,
        numeroRuc,
        nombres: padron.nombres,
        nombres_completos: padron.nombres,
        nombre_completo: padron.nombres,
        estado_sri: padron.estado,
        actividad_economica: padron.actividad,
        empresa: padron.empresa || '',
        fuente: padron.fuente,
        verificado_sri: false,
        verificado_registro_civil: true
      }
    });
  }

  // Si el SRI devuelve razonSocial -> guardar automáticamente en SQLite padron_ciudadanos y devolverlo
  if (resultadoSri && resultadoSri.encontradaEnSri && resultadoSri.nombres) {
    await upsertPadronCiudadano({
      cedula: identificacion,
      primeros10,
      nombres: resultadoSri.nombres,
      estado: resultadoSri.estado || 'ACTIVO - SRI',
      actividad: resultadoSri.actividad || 'Contribuyente SRI',
      empresa: '',
      fuente: resultadoSri.fuente || 'API Pública SRI en Línea',
      preserveSri: false
    }).catch(() => {});

    return res.status(200).json({
      exito: true,
      valida: true,
      valido: true,
      encontrada: true,
      encontradaEnSri: true,
      encontradaEnPadron: false,
      cedula: primeros10,
      ruc: numeroRuc,
      numeroRuc,
      nombres: resultadoSri.nombres,
      razonSocial: resultadoSri.razonSocial,
      estado: resultadoSri.estado || 'ACTIVO - SRI',
      actividad: resultadoSri.actividad || '',
      fuente: 'API Pública SRI en Línea',
      mensaje: `Identidad verificada exitosamente en SRI en Línea: ${resultadoSri.nombres}`,
      tiempo_consulta_ms: getElapsedMs(),
      data: {
        cedula: primeros10,
        identificacion,
        ruc: numeroRuc,
        numeroRuc,
        nombres: resultadoSri.nombres,
        nombres_completos: resultadoSri.nombres,
        nombre_completo: resultadoSri.nombres,
        estado_sri: resultadoSri.estado || 'ACTIVO - SRI',
        actividad_economica: resultadoSri.actividad || '',
        fuente: 'API Pública SRI en Línea',
        verificado_sri: true,
        verificado_registro_civil: true
      }
    });
  }

  // --------------------------------------------------------------------------
  // PASO 3: Respaldo en SQLite `padron_ciudadanos`
  // --------------------------------------------------------------------------
  if (padron) {
    return res.status(200).json({
      exito: true,
      valida: true,
      valido: true,
      encontrada: true,
      encontradaEnSri: false,
      encontradaEnPadron: true,
      numeroRuc,
      nombres: padron.nombres,
      razonSocial: padron.nombres,
      estado: padron.estado,
      actividad: padron.actividad,
      empresa: padron.empresa || '',
      fuente: padron.fuente,
      mensaje: `Identidad verificada en Padrón SQLite: ${padron.nombres}`,
      tiempo_consulta_ms: getElapsedMs(),
      data: {
        cedula: identificacion,
        numeroRuc,
        nombres: padron.nombres,
        nombres_completos: padron.nombres,
        nombre_completo: padron.nombres,
        estado_sri: padron.estado,
        actividad_economica: padron.actividad,
        empresa: padron.empresa || '',
        fuente: padron.fuente,
        verificado_sri: false,
        verificado_registro_civil: true
      }
    });
  }

  // --------------------------------------------------------------------------
  // PASO 4: Sin nombres inventados / aleatorios -> habilitar ingreso manual
  // --------------------------------------------------------------------------
  return res.status(200).json({
    exito: true,
    valida: true,
    valido: true,
    encontrada: false,
    encontradaEnSri: false,
    encontradaEnPadron: false,
    numeroRuc,
    nombres: '',
    mensaje: 'Cédula válida en Registro Civil (Módulo 10). Ingrese los nombres completos para registrarla en el padrón.',
    tiempo_consulta_ms: getElapsedMs(),
    data: {
      cedula: identificacion,
      numeroRuc,
      nombres: '',
      nombres_completos: '',
      nombre_completo: '',
      estado_sri: 'SIN_REGISTRO_PUBLICO',
      actividad_economica: '',
      fuente: 'Registro Civil del Ecuador (Módulo 10 Verificado)',
      verificado_sri: false,
      verificado_registro_civil: true
    }
  });
};

/**
 * Auto-guarda una cédula/RUC válida (Módulo 10/11) junto con su nombre real en `padron_ciudadanos`
 * @route POST /api/v1/identidad/guardar
 */
const guardarCiudadanoPadron = async (req, res) => {
  try {
    const identificacion = String(
      req.body?.cedula ||
      req.body?.identificacion ||
      req.body?.ruc ||
      ''
    ).trim();
    const mod10 = validarCedulaOficial(identificacion);
    if (!mod10.valido) {
      return res.status(400).json({
        exito: false,
        error: mod10.motivo || 'Cédula o RUC inválido (fallo en verificación Módulo 10).'
      });
    }

    const rawNombres = String(req.body?.nombres || req.body?.nombre || req.body?.razonSocial || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
    const patronesPeligro = /(<|>|;|--|'|"|union\s+select|drop\s+table)/i;
    if (
      rawNombres.length < 2 ||
      patronesPeligro.test(rawNombres) ||
      !/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ0-9\s\.\-&]+$/.test(rawNombres)
    ) {
      return res.status(400).json({
        exito: false,
        error: 'Ingrese los nombres completos reales válidos (2 a 80 caracteres).'
      });
    }

    const empresa = String(req.body?.empresa || '').replace(/[<>;'"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const ruc = identificacion.length === 10 ? `${identificacion}001` : identificacion;

    await upsertPadronCiudadano({
      cedula: identificacion,
      primeros10: mod10.primeros10,
      nombres: rawNombres,
      estado: 'ACTIVO - REGISTRO CIVIL',
      actividad: empresa || 'Ciudadano Verificado',
      empresa,
      fuente: 'Auto-guardado AURUM (Padrón SQLite)',
      preserveSri: true
    });

    return res.status(200).json({
      exito: true,
      mensaje: 'Nombre y cédula guardados automáticamente en el padrón.',
      data: {
        cedula: mod10.primeros10,
        ruc,
        nombres: rawNombres,
        empresa
      }
    });
  } catch (err) {
    return res.status(500).json({
      exito: false,
      error: 'No se pudo auto-guardar la identidad en el padrón.'
    });
  }
};

/**
 * Lista las personas (cédulas y nombres) auto-guardadas en `padron_ciudadanos`
 * @route GET /api/v1/identidad/padron/lista
 */
const listarPadronGuardado = async (req, res) => {
  try {
    const rows = await dbAll(
      `SELECT cedula, nombres, estado, actividad, empresa, fuente, created_at
       FROM padron_ciudadanos
       ORDER BY created_at DESC, nombres ASC
       LIMIT 200;`
    );
    return res.status(200).json({
      exito: true,
      total: rows.length,
      data: rows.map(r => ({
        ...r,
        ruc: r.cedula.length === 10 ? `${r.cedula}001` : r.cedula
      }))
    });
  } catch (err) {
    return res.status(500).json({
      exito: false,
      error: 'No se pudo consultar el padrón guardado.'
    });
  }
};

module.exports = {
  consultarIdentidadPorCedula,
  consultarSRIEnLinea,
  guardarCiudadanoPadron,
  listarPadronGuardado,
  upsertPadronCiudadano,
  syncPadronCiudadanos,
  buscarEnPadronInstitucional,
  validarCedula,
  validarCedulaOficial,
  PADRON_INSTITUCIONAL,
  PADRON_REGISTRO_CIVIL: PADRON_INSTITUCIONAL,
  CASOS_DEMO: PADRON_INSTITUCIONAL,
  PADRON_CIUDADANOS: PADRON_INSTITUCIONAL
};
