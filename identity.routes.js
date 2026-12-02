/**
 * ============================================================================
 * SISTEMA DE APROBACIÓN DE CRÉDITOS DE CONSUMO MEDIANTE FLUJOS DINÁMICOS (BPM)
 * Archivo: identity.routes.js
 * Descripción: Rutas de Consulta de Identidad Digital tipo API SRI / Registro Civil
 * ============================================================================
 */

const express = require('express');
const router = express.Router();
const { consultarIdentidadPorCedula } = require('./identity.controller');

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
