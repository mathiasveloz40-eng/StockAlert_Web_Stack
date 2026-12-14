import {
  LoteActualizado,
  LoteConProducto,
  MovimientoRecord,
  TipoMovimiento,
} from '../../../domain/models';

export interface StockRepository {
  existeProducto(productoId: number): Promise<boolean>;
  existeLote(loteId: number): Promise<boolean>;
  obtenerLotesConProducto(): Promise<LoteConProducto[]>;
  obtenerLotesPorProducto(productoId: number): Promise<LoteConProducto[]>;
  descontarLoteAtomico(
    loteId: number,
    cantidad: number,
    tipo: Extract<TipoMovimiento, 'VENTA' | 'MERMA'>,
    motivo: string,
    usuarioRol: string
  ): Promise<LoteActualizado | null>;
  crearLoteConIngreso(
    productoId: number,
    codigoLote: string,
    cantidad: number,
    fechaVencimiento: string | null,
    usuarioRol: string
  ): Promise<LoteActualizado>;
  actualizarUmbralProducto(
    productoId: number,
    stockMinimo: number,
    diasPreaviso: number
  ): Promise<{ id: number; nombre: string; stockMinimo: number; diasPreaviso: number } | null>;
  consultarMovimientos(filtros: {
    desde?: string;
    hasta?: string;
    tipo?: TipoMovimiento;
  }): Promise<MovimientoRecord[]>;
}

export interface AuditoriaRepository {
  registrarAuditoria(
    usuarioRol: string,
    endpoint: string,
    metodo: string,
    detalle: string
  ): Promise<void>;
}
