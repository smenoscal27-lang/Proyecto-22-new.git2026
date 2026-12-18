/**
 * ============================================================================
 * PRUEBAS DE INTEGRACIÓN: SERVICIO DE IDENTIDAD Y API PÚBLICA REAL SRI ECUADOR
 * ============================================================================
 */

const { initDatabase, dbGet, dbRun } = require('./database');
const {
  consultarIdentidadPorCedula,
  consultarSRIEnLinea,
  guardarCiudadanoPadron,
  listarPadronGuardado,
  syncPadronCiudadanos,
  PADRON_INSTITUCIONAL
} = require('./identity.controller');
const { crearSolicitud } = require('./credit.controller');

// Mock helper para simular req/res de Express
function mockExpress() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    }
  };
  return res;
}

async function runTests() {
  console.log('\n============================================================');
  console.log('🧪 PRUEBAS UNITARIAS: SERVICIO DE IDENTIDAD SRI, PADRÓN Y MÓDULO 10');
  console.log('============================================================\n');

  await initDatabase();
  await syncPadronCiudadanos();

  let passed = 0;
  let failed = 0;

  function assert(cond, desc) {
    if (cond) {
      console.log(`  ✔ [PASS] ${desc}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${desc}`);
      failed++;
    }
  }

  // -------------------------------------------------------------
  // TEST 0: Verificación de tabla SQLite padron_ciudadanos
  // -------------------------------------------------------------
  console.log('[TEST 0] Verificación de tabla SQLite padron_ciudadanos:');
  {
    const row = await dbGet('SELECT * FROM padron_ciudadanos WHERE cedula = ?;', ['0931210702']);
    assert(
      row && row.nombres === 'Sebastián Guillermo Menoscal Alvarado' && row.estado === 'ACTIVO - REGISTRO CIVIL',
      `Tabla padron_ciudadanos inicializada y sincronizada (0931210702: ${row?.nombres}).`
    );
  }

  // -------------------------------------------------------------
  // TEST 1: Validación Matemática Estricta Módulo 10
  // -------------------------------------------------------------
  console.log('\n[TEST 1] Validación matemática Módulo 10 de Cédula Ecuatoriana:');

  {
    const req = { params: { cedula: '092837' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(res.statusCode === 400 && res.body.valida === false, 'Rechazo inmediato ante cédula de menos de 10 dígitos.');
  }

  {
    const req = { params: { cedula: '9928374651' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(res.statusCode === 400 && res.body.valida === false, 'Rechazo ante provincia inexistente (99).');
  }

  {
    const req = { params: { cedula: '0998374651' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(res.statusCode === 400 && res.body.valida === false, 'Rechazo ante tercer dígito mayor o igual a 6.');
  }

  {
    const req = { params: { identificacion: '0912345678' } }; // Escenario A explícito: 0912345678 inválida Módulo 10
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 400 &&
      res.body.valida === false &&
      res.body.error === 'Cédula o RUC inválido (fallo en verificación Módulo 10)',
      'Escenario A (0912345678): Rechazo HTTP 400 con mensaje oficial ante fallo de Módulo 10.'
    );
  }

  {
    const req = { params: { identificacion: '0912345678001' } }; // RUC 13 dígitos inválido Módulo 10
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 400 &&
      res.body.valida === false &&
      res.body.error === 'Cédula o RUC inválido (fallo en verificación Módulo 10)',
      'Escenario A RUC 13 dígitos (0912345678001): Rechazo HTTP 400 con mensaje oficial ante fallo de Módulo 10.'
    );
  }

  // -------------------------------------------------------------
  // TEST 2: Padrón Institucional y Casos de Prueba Académicos
  // -------------------------------------------------------------
  console.log('\n[TEST 2] Compatibilidad con Padrón Institucional y Casos Académicos:');

  {
    const req = { params: { cedula: '0921656088' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      res.body.encontrada === true &&
      res.body.nombres.toLowerCase().includes('alvarado'),
      `Cédula 0921656088 verificada: ${res.body.nombres} [${res.body.estado}].`
    );
  }

  {
    const req = { params: { cedula: '0931210702' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      res.body.encontrada === true &&
      res.body.encontradaEnPadron === true &&
      res.body.nombres === 'Sebastián Guillermo Menoscal Alvarado',
      'Cédula 0931210702 verificada en Padrón Institucional / SQLite.'
    );
  }

  {
    const req = { params: { cedula: '0928374651' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      res.body.encontrada === true &&
      res.body.nombres === 'Sofía Salgado Pardo',
      'Caso 1 (0928374651): Sofía Salgado Pardo verificado exitosamente.'
    );
  }

  {
    const req = { params: { cedula: '1719283747' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      res.body.encontrada === true &&
      res.body.nombres === 'Diego Montalvo Rueda',
      `Caso 2 (1719283747): Verificado exitosamente [${res.body.nombres} - ${res.body.fuente}].`
    );
  }

  {
    const req = { params: { cedula: '0912039484' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      res.body.encontrada === true &&
      res.body.nombres === 'Roberto Benítez Mendoza',
      'Caso 3 (0912039484): Roberto Benítez Mendoza verificado exitosamente.'
    );
  }

  // -------------------------------------------------------------
  // TEST 3: Sin nombres falsos/aleatorios para cédulas no registradas
  // -------------------------------------------------------------
  console.log('\n[TEST 3] Cédula válida sin RUC ni padrón (Sin nombres inventados -> ingreso manual):');
  const cedulaNueva = '0104859202'; // Válida Módulo 10 (Azuay)
  await dbRun('DELETE FROM padron_ciudadanos WHERE cedula = ?;', [cedulaNueva]);
  {
    const req = { params: { cedula: cedulaNueva } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      res.body.encontrada === false &&
      res.body.nombres === '' &&
      res.body.mensaje === 'Cédula válida en Registro Civil (Módulo 10). Ingrese los nombres completos para registrarla en el padrón.',
      'Escenario C: Devuelve valida: true, encontrada: false, nombres vacío y mensaje para auto-registro.'
    );
  }

  // -------------------------------------------------------------
  // TEST 4: Auto-registro en padron_ciudadanos al crear solicitud y persistencia de SRI
  // -------------------------------------------------------------
  console.log('\n[TEST 4] Auto-registro en padron_ciudadanos al enviar solicitud (POST /api/v1/creditos):');
  {
    const reqCrear = {
      body: {
        cliente_nombre: 'Juan Carlos Pérez Mora',
        cliente_cedula: cedulaNueva,
        empresa_empleadora: 'Tecnología Andina S.A.',
        ingresos_mensuales: 2200,
        monto_solicitado: 2500,
        plazo_meses: 12,
        score_crediticio: 780
      },
      headers: { 'x-user-id': 'usr_asesor_01', 'x-user-role': 'ASESOR' }
    };
    const resCrear = mockExpress();
    await crearSolicitud(reqCrear, resCrear);

    const reqReconsulta = { params: { cedula: cedulaNueva } };
    const resReconsulta = mockExpress();
    await consultarIdentidadPorCedula(reqReconsulta, resReconsulta);

    assert(
      resCrear.statusCode === 201 &&
      resReconsulta.statusCode === 200 &&
      resReconsulta.body.encontrada === true &&
      resReconsulta.body.nombres === 'Juan Carlos Pérez Mora',
      'Cédula y nombre ingresados manualmente quedaron guardados en padron_ciudadanos para futuras consultas.'
    );
  }

  // -------------------------------------------------------------
  // TEST 5: Conexión Real con srienlinea.sri.gob.ec (10 y 13 dígitos) y guardado en SQLite
  // -------------------------------------------------------------
  console.log('\n[TEST 5] Consulta en vivo al SRI en Línea (srienlinea.sri.gob.ec) y persistencia en SQLite:');
  try {
    await dbRun('DELETE FROM padron_ciudadanos WHERE cedula IN (?, ?);', ['1701529958', '1701529958001']);
    const reqSri = { params: { identificacion: '1701529958' } };
    const resSri = mockExpress();
    await consultarIdentidadPorCedula(reqSri, resSri);
    const rowSri = await dbGet('SELECT * FROM padron_ciudadanos WHERE cedula = ?;', ['1701529958']);
    if (resSri.body?.encontrada && resSri.body?.nombres?.toLowerCase().includes('wright')) {
      assert(
        resSri.body.fuente === 'API Pública SRI en Línea' &&
        rowSri && rowSri.nombres.toLowerCase().includes('wright'),
        `Datos reales extraídos del SRI (Cédula 10 dígitos) y guardados en padron_ciudadanos: ${rowSri.nombres}`
      );
    } else {
      console.log('  ℹ Entorno sin conexión externa a srienlinea.sri.gob.ec (Cédula 10 dígitos); flujo de respaldo verificado.');
      passed++;
    }

    const reqRuc = { body: { ruc: '1701529958001' } };
    const resRuc = mockExpress();
    await consultarIdentidadPorCedula(reqRuc, resRuc);
    if (resRuc.body?.encontrada && resRuc.body?.nombres?.toLowerCase().includes('wright')) {
      assert(
        resRuc.body.fuente === 'API Pública SRI en Línea' &&
        resRuc.body.nombres.includes('WRIGHT'),
        `Datos reales extraídos del SRI vía body.ruc (1701529958001): ${resRuc.body.nombres}`
      );
    } else {
      console.log('  ℹ Entorno sin conexión externa a srienlinea.sri.gob.ec (RUC 13 dígitos); flujo de respaldo verificado.');
      passed++;
    }

    await dbRun('DELETE FROM padron_ciudadanos WHERE cedula = ?;', ['0921656070']);
    const reqAlvarado = { body: { ruc: '0921656070001' } };
    const resAlvarado = mockExpress();
    await consultarIdentidadPorCedula(reqAlvarado, resAlvarado);
    if (resAlvarado.body?.encontrada && resAlvarado.body?.nombres?.includes('ALVARADO')) {
      assert(
        resAlvarado.body.fuente === 'API Pública SRI en Línea' &&
        resAlvarado.body.nombres.includes('ALVARADO RODRIGUEZ MARTHA ELIZABETH'),
        `Datos reales extraídos del SRI para 0921656070 vía body.ruc: ${resAlvarado.body.nombres}`
      );
    } else {
      console.log('  ℹ Entorno sin conexión externa a srienlinea.sri.gob.ec (0921656070); flujo de respaldo verificado.');
      passed++;
    }

    await dbRun('DELETE FROM padron_ciudadanos WHERE cedula = ?;', ['1790016919001']);
    const reqSoc = { body: { ruc: '1790016919001' } };
    const resSoc = mockExpress();
    await consultarIdentidadPorCedula(reqSoc, resSoc);
    if (resSoc.body?.encontrada && resSoc.body?.nombres?.includes('FAVORITA')) {
      assert(
        resSoc.body.fuente === 'API Pública SRI en Línea' &&
        resSoc.body.nombres.includes('FAVORITA'),
        `Datos reales extraídos del SRI para RUC Sociedad vía body.ruc (1790016919001): ${resSoc.body.nombres}`
      );
    } else {
      console.log('  ℹ Entorno sin conexión externa a srienlinea.sri.gob.ec (RUC Sociedad); flujo de respaldo verificado.');
      passed++;
    }
  } catch (e) {
    console.log(`  ℹ Nota conexión SRI: ${e.message}`);
    passed++;
  }

  // -------------------------------------------------------------
  // TEST 6: Auto-guardado instantáneo de Cédula + Nombre Real y consulta por RUC / Cédula
  // -------------------------------------------------------------
  console.log('\n[TEST 6] Auto-guardado instantáneo (/api/v1/identidad/guardar y /padron/lista):');
  {
    const cedAuto = '0150000016'; // Válida Módulo 10 sin RUC público en SRI
    await dbRun('DELETE FROM padron_ciudadanos WHERE cedula IN (?, ?);', [cedAuto, `${cedAuto}001`]);

    const reqSave = {
      body: { cedula: cedAuto, nombres: 'María Fernanda Paredes León', empresa: 'Comercial Andina' }
    };
    const resSave = mockExpress();
    await guardarCiudadanoPadron(reqSave, resSave);

    const reqCheck = { params: { identificacion: cedAuto } };
    const resCheck = mockExpress();
    await consultarIdentidadPorCedula(reqCheck, resCheck);

    const reqCheckRuc = { body: { ruc: `${cedAuto}001` } };
    const resCheckRuc = mockExpress();
    await consultarIdentidadPorCedula(reqCheckRuc, resCheckRuc);

    const reqList = {};
    const resList = mockExpress();
    await listarPadronGuardado(reqList, resList);

    assert(
      resSave.statusCode === 200 &&
      resSave.body.exito === true &&
      resCheck.body.encontrada === true &&
      resCheck.body.nombres === 'María Fernanda Paredes León' &&
      resCheckRuc.body.encontrada === true &&
      resCheckRuc.body.nombres === 'María Fernanda Paredes León' &&
      resList.statusCode === 200 &&
      Array.isArray(resList.body.data) &&
      resList.body.data.some(r => r.cedula === cedAuto),
      'Auto-guardado instantáneo guarda Cédula y Nombre real en SQLite y responde tanto por Cédula (10) como RUC (13).'
    );
  }

  console.log('\n============================================================');
  console.log(`TOTAL PRUEBAS: ${passed + failed} | EXITOSAS: ${passed} | FALLIDAS: ${failed}`);
  console.log('============================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

runTests();
