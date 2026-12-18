/**
 * ============================================================================
 * SISTEMA DE APROBACIÓN DE CRÉDITOS DE CONSUMO MEDIANTE FLUJOS DINÁMICOS (BPM)
 * Archivo: identity.routes.js
 * Descripción: Rutas de Consulta de Identidad Digital tipo API SRI / Registro Civil
 * ============================================================================
 */

const express = require('express');
const router = express.Router();
const {
  consultarIdentidadPorCedula,
  guardarCiudadanoPadron,
  listarPadronGuardado
} = require('./identity.controller');

/**
 * @route   GET /api/v1/identidad/padron/lista
 * @desc    Lista las personas (cédulas y nombres) guardadas automáticamente en el padrón SQLite
 */
router.get('/padron/lista', listarPadronGuardado);

/**
 * @route   POST /api/v1/identidad/guardar
 * @desc    Auto-guarda una cédula/RUC válida (Módulo 10) junto con el nombre real del titular en SQLite
 */
router.post('/guardar', guardarCiudadanoPadron);

/**
 * @route   POST /api/v1/identidad
 * @desc    Consulta y valida identidad ecuatoriana enviando { ruc } en el body (soporta Cédula 10 o RUC 13 dígitos)
 * @access  Público / Autenticado para pre-llenado de formularios de originación
 */
router.post('/', consultarIdentidadPorCedula);

/**
 * @route   GET /api/v1/identidad
 * @desc    Consulta y valida identidad ecuatoriana por query (?ruc= o ?numeroRuc=)
 * @access  Público / Autenticado para pre-llenado de formularios de originación
 */
router.get('/', consultarIdentidadPorCedula);

/**
 * @route   GET /api/v1/identidad/:identificacion
 * @desc    Consulta y valida identidad ecuatoriana (Cédula 10 o RUC 13 dígitos) vía API SRI / Padrón
 * @access  Público / Autenticado para pre-llenado de formularios de originación
 */
router.get('/:identificacion', consultarIdentidadPorCedula);

module.exports = router;
