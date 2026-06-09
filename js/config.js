'use strict';

/* ========================================================================
   config.js — Global configuration, indicators, categories, shared state
   DN Z45 Operatividad Dashboard
   ======================================================================== */

window.DN = window.DN || {};

/* ----- INDICATORS (17 priority incidence indicators) ----- */
DN.INDICATORS = [
  // OPERACIONES (8 indicators)
  { key: 'ORDENES_EJECUTADAS',        name: 'Órdenes Ejecutadas',                category: 'OPERACIONES',     icon: 'fa-gavel',                color: '#118dff' },
  { key: 'PROFUGOS_APRESADOS',        name: 'Prófugos Apresados / Depuración',   category: 'OPERACIONES',     icon: 'fa-person-running',       color: '#00b7c3' },
  { key: 'ENVIADOS_FISCALIA',         name: 'Enviados a Fiscalía',               category: 'OPERACIONES',     icon: 'fa-scale-balanced',       color: '#61d800' },
  { key: 'ALLANAMIENTOS_REALIZADOS',  name: 'Allanamientos Realizados',          category: 'OPERACIONES',     icon: 'fa-house-crack',          color: '#fd625e' },
  { key: 'PUNTOS_INTERVENIDOS',       name: 'Puntos Intervenidos / Desmantelados', category: 'OPERACIONES',   icon: 'fa-location-dot',         color: '#00b7c3' },
  { key: 'DETENIDOS_OPERATIVOS',      name: 'Detenidos por Operativos',          category: 'OPERACIONES',     icon: 'fa-handcuffs',            color: '#fd625e' },
  { key: 'MOTORES_RECUPERADOS',       name: 'Motores Recuperados',               category: 'OPERACIONES',     icon: 'fa-motorcycle',           color: '#d4a017' },
  { key: 'VEHICULOS_RECUPERADOS',     name: 'Vehículos Recuperados',             category: 'OPERACIONES',     icon: 'fa-car',                  color: '#00b7c3' },
  // INVESTIGACIONES (1 indicator)
  { key: 'CASOS_RESUELTOS',           name: 'Casos Resueltos (DICRIM)',          category: 'INVESTIGACIONES', icon: 'fa-folder-open',          color: '#a669c2' },
  // SEGURIDAD (6 indicators)
  { key: 'ARMAS_FUEGO_OCUPADAS',      name: 'Armas de Fuego Ocupadas',           category: 'SEGURIDAD',       icon: 'fa-gun',                  color: '#ff8c42' },
  { key: 'ARMAS_BLANCA_OCUPADAS',     name: 'Armas Blanca Ocupadas',             category: 'SEGURIDAD',       icon: 'fa-knife',                color: '#d4a017' },
  { key: 'DROGA_OCUPADA',             name: 'Droga Ocupada Mediante Operativo',  category: 'SEGURIDAD',       icon: 'fa-cannabis',             color: '#61d800' },
  { key: 'BOCINAS_OCUPADAS',          name: 'Bocinas Ocupadas',                  category: 'SEGURIDAD',       icon: 'fa-volume-high',          color: '#a669c2' },
  { key: 'CENTROS_BEBIDAS',           name: 'Centros de Bebidas Clausurados',    category: 'SEGURIDAD',       icon: 'fa-wine-bottle',          color: '#fd625e' },
  { key: 'PROTESTAS_SOCIALES',        name: 'Protestas / Reclamos Sociales',     category: 'SEGURIDAD',       icon: 'fa-bullhorn',             color: '#ff8c42' },
  // ADMINISTRATIVO (2 indicators)
  { key: 'NH_MIGRACION',              name: 'NH Enviados a Migración',           category: 'ADMINISTRATIVO',  icon: 'fa-passport',             color: '#118dff' },
  { key: 'MAQUINAS_TRAGAMONEDAS',     name: 'Máquinas Tragamonedas',             category: 'ADMINISTRATIVO',  icon: 'fa-coins',                color: '#d4a017' }
];

/* ----- DEPARTMENTS (9 commissions) ----- */
DN.DEPARTMENTS = [
  { key: 'C-1', name: 'C-1', short: 'C-1' },
  { key: 'C-2', name: 'C-2', short: 'C-2' },
  { key: 'C-3', name: 'C-3', short: 'C-3' },
  { key: 'C-4', name: 'C-4', short: 'C-4' },
  { key: 'C-5', name: 'C-5', short: 'C-5' },
  { key: 'C-6', name: 'C-6', short: 'C-6' },
  { key: 'C-7', name: 'C-7', short: 'C-7' },
  { key: 'C-8', name: 'C-8', short: 'C-8' },
  { key: 'C-9', name: 'C-9', short: 'C-9' }
];

/* ----- CATEGORIES (with colors) ----- */
DN.CATEGORIES = {
  OPERACIONES:     '#118dff',
  INVESTIGACIONES: '#a669c2',
  SEGURIDAD:       '#00b7c3',
  ADMINISTRATIVO:  '#d4a017'
};

/* ----- CATEGORY_ICONS ----- */
DN.CATEGORY_ICONS = {
  OPERACIONES:     'fa-shield-halved',
  INVESTIGACIONES: 'fa-magnifying-glass',
  SEGURIDAD:       'fa-eye',
  ADMINISTRATIVO:  'fa-clipboard-list'
};

/* ----- CHART_COLORS ----- */
DN.CHART_COLORS = {
  blue:    '#118dff',
  teal:    '#00b7c3',
  red:     '#fd625e',
  green:   '#61d800',
  gold:    '#d4a017',
  purple:  '#a669c2',
  orange:  '#ff8c42',
  pink:    '#ff6b9d',
  cyan:    '#22d3ee'
};

/* ----- STATE (global mutable state) ----- */
DN.STATE = {
  currentDept:           'ALL',
  currentChart:          'comparison',
  data:                  null,
  charts:                {},
  theme:                 'dark',
  autoRefreshInterval:   7200000,    // 2 hours in ms
  countdownSeconds:      7200,       // 2 hours in seconds
  lastUpdated:           null,
  sheetsConnected:       false,
  sheetsUrl:             'https://docs.google.com/spreadsheets/d/1eahVeKqBCgpmXTQF3z9ES5I4E8kPK4YBHVJdgqldnFc/edit',
  autoConnect:           true,
  dataSource:            'local',
  notifications:         [],
  notifUnread:           0,
  loadingProgress:       0,
  reportFormat:          'excel',
  reportDept:            'ALL',
  categoryFilter:        'ALL'
};

/* ----- WEEK_CONFIG (calendar week calculation) ----- */
DN.WEEK_CONFIG = {
  weekStartDay:         1,     // Monday
  startOffset:         -14,    // 2 weeks ago for S1 start
  endOffset:            -7,    // 1 week ago for S1 end
  currentStartOffset:   -7,    // 1 week ago for S2 start
  currentEndOffset:      0     // Today for S2 end
};
