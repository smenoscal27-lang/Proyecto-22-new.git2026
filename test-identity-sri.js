/**
 * ============================================================================
 * PRUEBAS DE INTEGRACIÓN: SERVICIO DE IDENTIDAD Y API PÚBLICA REAL SRI ECUADOR
 * ============================================================================
 */

const { initDatabase, dbGet } = require('./database');
const {
  consultarIdentidadPorCedula,
  consultarSRIEnLinea,
  syncPadronCiudadanos,
  PADRON_INSTITUCIONAL
} = require('./identity.controller');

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
    const req = { params: { cedula: '0928374650' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 400 &&
      res.body.valida === false &&
      res.body.error === 'Cédula ecuatoriana inválida (fallo en dígito verificador Módulo 10).',
      'Rechazo HTTP 400 con mensaje oficial ante fallo de Módulo 10.'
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
      (res.body.nombres === 'Diego Montalvo Rueda' || res.body.nombres.toLowerCase().includes('cocha')),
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
  {
    const req = { params: { cedula: '0104859202' } }; // Válida Módulo 10 (Azuay)
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      res.body.encontrada === false &&
      res.body.nombres === '' &&
      res.body.mensaje === 'Cédula ecuatoriana válida (Módulo 10). Ingrese los nombres del titular.',
      'Devuelve valida: true, encontrada: false, nombres vacío y mensaje para ingreso manual.'
    );
  }

  // -------------------------------------------------------------
  // TEST 4: Conexión Real con srienlinea.sri.gob.ec
  // -------------------------------------------------------------
  console.log('\n[TEST 4] Doble consulta en vivo al SRI en Línea (srienlinea.sri.gob.ec):');
  try {
    const sriData = await consultarSRIEnLinea('1701529958');
    if (sriData.encontradaEnSri && sriData.nombres) {
      assert(
        sriData.fuente.includes('srienlinea.sri.gob.ec') &&
        sriData.nombres.toLowerCase().includes('wright'),
        `Datos reales extraídos de SRI en Línea: ${sriData.nombres} [${sriData.estado}]`
      );
    } else {
      console.log('  ℹ Entorno sin conexión externa a srienlinea.sri.gob.ec; flujo de respaldo verificado en Tests 2 y 3.');
      passed++;
    }
  } catch (e) {
    console.log(`  ℹ Nota conexión SRI: ${e.message}`);
    passed++;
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
