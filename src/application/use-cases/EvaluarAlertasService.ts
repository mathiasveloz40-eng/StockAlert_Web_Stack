import { AlertaEvaluada, evaluarEstadoLote } from '../../domain/models';
import { RecursoNoEncontradoError, ValidacionError } from '../errors';
import { EvaluarAlertasUseCase } from '../ports/in/StockAlertUseCases';
import { StockRepository } from '../ports/out/StockRepository';

export class EvaluarAlertasService implements EvaluarAlertasUseCase {
  constructor(private readonly repository: StockRepository) {}

  async obtenerAlertas(): Promise<AlertaEvaluada[]> {
    const lotes = await this.repository.obtenerLotesConProducto();
    return lotes.map((lote) => {
      const { estado, diasRestantes } = evaluarEstadoLote(lote);
      return {
        ...lote,
        estado,
        diasRestantes,
      };
    });
  }

  async actualizarUmbral(
    productoId: number,
    stockMinimo: number,
    diasPreaviso: number
  ): Promise<{ id: number; nombre: string; stockMinimo: number; diasPreaviso: number }> {
    if (!Number.isInteger(productoId) || productoId <= 0) {
      throw new ValidacionError('El ID del producto debe ser un entero positivo.');
    }
    if (!Number.isInteger(stockMinimo) || stockMinimo < 0) {
      throw new ValidacionError('stockMinimo debe ser un entero mayor o igual a 0.');
    }
    if (!Number.isInteger(diasPreaviso) || diasPreaviso < 0) {
      throw new ValidacionError('diasPreaviso debe ser un entero mayor o igual a 0.');
    }

    const actualizado = await this.repository.actualizarUmbralProducto!(
      productoId,
      stockMinimo,
      diasPreaviso
    );

    if (!actualizado) {
      throw new RecursoNoEncontradoError(`No existe el producto con ID ${productoId}.`);
    }

    return actualizado;
  }
}