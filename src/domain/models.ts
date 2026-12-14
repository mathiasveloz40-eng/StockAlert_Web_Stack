export const ROLES = {
  ADMIN: 'ADMIN',
  ENCARGADO: 'ENCARGADO',
} as const;

export type RolUsuario = (typeof ROLES)[keyof typeof ROLES];

export const ESTADOS_ALERTA = {
  VENCIDO: 'VENCIDO',
  POR_VENCER: 'POR_VENCER',
  STOCK_CRITICO: 'STOCK_CRITICO',
  NORMAL: 'NORMAL',
  INDETERMINADO: 'INDETERMINADO',
} as const;

export type EstadoAlerta = (typeof ESTADOS_ALERTA)[keyof typeof ESTADOS_ALERTA];

export type TipoMovimiento = 'INGRESO' | 'VENTA' | 'MERMA';

export interface Producto {
  id: number;
  nombre: string;
  categoria: string;
  stockMinimo: number | null;
  diasPreaviso: number | null;
}

export interface LoteConProducto {
  id: number;
  productoId: number;
  productoNombre: string;
  categoria: string;
  codigoLote: string;
  saldo: number;
  fechaVencimiento: string | null; // YYYY-MM-DD
  stockMinimo: number | null;
  diasPreaviso: number | null;
}

export interface LoteActualizado {
  id: number;
  productoId: number;
  codigoLote: string;
  saldo: number;
  fechaVencimiento: string | null;
}

export interface AlertaEvaluada extends LoteConProducto {
  estado: EstadoAlerta;
  diasRestantes: number | null;
}

export interface MovimientoRecord {
  id: number;
  loteId: number;
  codigoLote: string;
  productoNombre: string;
  tipo: TipoMovimiento;
  cantidad: number;
  motivo: string | null;
  usuarioRol: string;
  fecha: string;
}

/**
 * Regla pura de negocio: verifica si una fecha YYYY-MM-DD ya caducó respecto a hoy (UTC)
 */
export function esFechaVencida(fechaVencimiento: string, hoy: Date = new Date()): boolean {
  const vencimiento = new Date(`${fechaVencimiento}T00:00:00Z`);
  const inicioHoy = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate()));
  return vencimiento < inicioHoy;
}

/**
 * Regla pura de negocio (R-02 / QA-06): clasifica el estado de alerta de un lote
 */
export function evaluarEstadoLote(
  lote: LoteConProducto,
  hoy: Date = new Date()
): { estado: EstadoAlerta; diasRestantes: number | null } {
  if (!lote.fechaVencimiento || lote.stockMinimo === null || lote.diasPreaviso === null) {
    return { estado: ESTADOS_ALERTA.INDETERMINADO, diasRestantes: null };
  }

  const vencimiento = new Date(`${lote.fechaVencimiento}T00:00:00Z`);
  const inicioHoy = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate()));
  const diffMs = vencimiento.getTime() - inicioHoy.getTime();
  const diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diasRestantes < 0) {
    return { estado: ESTADOS_ALERTA.VENCIDO, diasRestantes };
  }
  if (diasRestantes <= lote.diasPreaviso) {
    return { estado: ESTADOS_ALERTA.POR_VENCER, diasRestantes };
  }
  if (lote.saldo <= lote.stockMinimo) {
    return { estado: ESTADOS_ALERTA.STOCK_CRITICO, diasRestantes };
  }

  return { estado: ESTADOS_ALERTA.NORMAL, diasRestantes };
}

/**
 * Regla pura de negocio (CU-02 / R-01): selecciona el primer lote vigente con saldo suficiente (FEFO)
 */
export function seleccionarLoteFEFO(
  lotes: LoteConProducto[],
  cantidad: number,
  hoy: Date = new Date()
): LoteConProducto | null {
  const candidatos = lotes
    .filter((l) => {
      if (l.saldo < cantidad) return false;
      if (!l.fechaVencimiento) return true;
      return !esFechaVencida(l.fechaVencimiento, hoy);
    })
    .sort((a, b) => {
      if (!a.fechaVencimiento && !b.fechaVencimiento) return a.id - b.id;
      if (!a.fechaVencimiento) return 1; // NULLS LAST
      if (!b.fechaVencimiento) return -1;
      return a.fechaVencimiento.localeCompare(b.fechaVencimiento) || a.id - b.id;
    });

  return candidatos[0] ?? null;
}