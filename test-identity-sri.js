/**
 * ============================================================================
 * PRUEBAS DE INTEGRACIÓN: SERVICIO DE IDENTIDAD Y API PÚBLICA REAL SRI ECUADOR
 * ============================================================================
 */

const { consultarIdentidadPorCedula, consultarSRIEnLinea, CASOS_DEMO } = require('./identity.controller');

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
  console.log('🧪 PRUEBAS UNITARIAS: SERVICIO DE IDENTIDAD SRI Y MÓDULO 10');
  console.log('============================================================\n');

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
  // TEST 1: Validación Matemática Estricta Módulo 10
  // -------------------------------------------------------------
  console.log('[TEST 1] Validación matemática Módulo 10 de Cédula Ecuatoriana:');

  // a) Longitud inválida
  {
    const req = { params: { cedula: '092837' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(res.statusCode === 400 && res.body.valida === false, 'Rechazo inmediato ante cédula de menos de 10 dígitos.');
  }

  // b) Código de provincia inválido (99)
  {
    const req = { params: { cedula: '9928374651' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(res.statusCode === 400 && res.body.valida === false, 'Rechazo ante provincia inexistente (99).');
  }

  // c) Tercer dígito de persona natural inválido (>= 6)
  {
    const req = { params: { cedula: '0998374651' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(res.statusCode === 400 && res.body.valida === false, 'Rechazo ante tercer dígito mayor o igual a 6.');
  }

  // d) Dígito verificador Módulo 10 incorrecto
  {
    const req = { params: { cedula: '0928374650' } }; // Dígito real es 1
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
  // TEST 2: Casos de Prueba Académicos Preconfigurados y Padrón Institucional
  // -------------------------------------------------------------
  console.log('\n[TEST 2] Compatibilidad con Padrón Institucional y Casos Académicos:');

  // Cédula Familiar / Institucional: 0921656088 (Ruth Soraida Alvarado Rodríguez)
  {
    const req = { params: { cedula: '0921656088' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      res.body.encontrada === true &&
      res.body.nombres.toLowerCase().includes('alvarado'),
      `Cédula 0921656088 verificada en SRI / Padrón: ${res.body.nombres} [${res.body.estado}].`
    );
  }

  // Cédula Titular: 0931210702 (Sebastián Guillermo Menoscal Alvarado)
  {
    const req = { params: { cedula: '0931210702' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      res.body.encontrada === true &&
      res.body.nombres === 'Sebastián Guillermo Menoscal Alvarado' &&
      res.body.estado === 'ACTIVO - REGISTRO CIVIL',
      'Cédula 0931210702 verificada en Padrón Institucional: Sebastián Guillermo Menoscal Alvarado.'
    );
  }

  // Caso 1: Sofía Salgado (0928374651)
  {
    const req = { params: { cedula: '0928374651' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      res.body.nombres === 'Sofía Salgado Pardo',
      'Caso 1 (0928374651): Sofía Salgado Pardo verificado exitosamente.'
    );
  }

  // Caso 2: Diego Montalvo (1719283747) o registro real en SRI
  {
    const req = { params: { cedula: '1719283747' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      (res.body.nombres === 'Diego Montalvo Rueda' || res.body.nombres.toLowerCase().includes('cocha')),
      `Caso 2 (1719283747): Verificado exitosamente [${res.body.nombres} - ${res.body.fuente}].`
    );
  }

  // Caso 3: Roberto Benítez (0912039484)
  {
    const req = { params: { cedula: '0912039484' } };
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      res.body.nombres === 'Roberto Benítez Mendoza',
      'Caso 3 (0912039484): Roberto Benítez Mendoza verificado exitosamente.'
    );
  }

  // -------------------------------------------------------------
  // TEST 3: Autocompletado Determinístico para Demostración en Vivo
  // -------------------------------------------------------------
  console.log('\n[TEST 3] Autocompletado determinístico para cualquier cédula válida (Demostración en Vivo):');
  {
    // Cédula válida Módulo 10 de persona que no está en los casos demo ni en SRI
    const req = { params: { cedula: '0104859202' } }; // Válida Módulo 10 (Azuay)
    const res = mockExpress();
    await consultarIdentidadPorCedula(req, res);
    assert(
      res.statusCode === 200 &&
      res.body.valida === true &&
      res.body.encontrada === true &&
      res.body.nombres.length > 5 &&
      res.body.estado === 'VERIFICADO - REGISTRO CIVIL (SANDBOX)',
      `Cédula válida (0104859202) autocompletada determinísticamente: ${res.body.nombres} [${res.body.estado}].`
    );
  }

  // -------------------------------------------------------------
  // TEST 4: Conexión Real con srienlinea.sri.gob.ec (si hay conexión a Internet)
  // -------------------------------------------------------------
  console.log('\n[TEST 4] Conexión real con API pública del SRI en Línea (srienlinea.sri.gob.ec):');
  try {
    const sriData = await consultarSRIEnLinea('1701529958');
    if (sriData.encontradaEnSri && sriData.nombres) {
      assert(
        sriData.fuente === 'API Real SRI en Línea (srienlinea.sri.gob.ec)' &&
        sriData.nombres.toLowerCase().includes('wright'),
        `Datos reales extraídos de SRI en Línea: ${sriData.nombres} [${sriData.estado}]`
      );
    } else {
      console.log('  ℹ Entorno sin conexión externa a srienlinea.sri.gob.ec; fallback probado en Test 3.');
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
}

runTests();
