import { AlertaEvaluada, LoteActualizado, MovimientoRecord } from '../../../domain/models';

export interface EvaluarAlertasUseCase {
  obtenerAlertas(): Promise<AlertaEvaluada[]>;
  actualizarUmbral(
    productoId: number,
    stockMinimo: number,
    diasPreaviso: number
  ): Promise<{ id: number; nombre: string; stockMinimo: number; diasPreaviso: number }>;
}

export interface RegistrarSalidaUseCase {
  registrarVentaFEFO(
    productoId: number,
    cantidad: number,
    usuarioRol: string
  ): Promise<{ mensaje: string; lote: LoteActualizado }>;
  registrarMerma(
    loteId: number,
    cantidad: number,
    motivo: string,
    usuarioRol: string
  ): Promise<{ mensaje: string; lote: LoteActualizado }>;
}

export interface RegistrarLoteUseCase {
  registrarLote(
    productoId: number,
    codigoLote: string,
    cantidad: number,
    fechaVencimiento: string | null | undefined,
    usuarioRol: string
  ): Promise<{ mensaje: string; lote: LoteActualizado }>;
}

export interface ConsultarHistorialUseCase {
  consultar(filtros: { desde?: string; hasta?: string; tipo?: string }): Promise<MovimientoRecord[]>;
}
