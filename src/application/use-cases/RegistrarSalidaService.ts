import { seleccionarLoteFEFO } from '../../domain/models';
import {
  RecursoNoEncontradoError,
  StockInsuficienteError,
  ValidacionError,
} from '../errors';
import { RegistrarSalidaUseCase } from '../ports/in/StockAlertUseCases';
import { StockRepository } from '../ports/out/StockRepository';

export class RegistrarSalidaService implements RegistrarSalidaUseCase {
  constructor(private readonly repository: StockRepository) {}

  async registrarVentaFEFO(productoId: number, cantidad: number, usuarioRol: string) {
    if (!Number.isInteger(productoId) || productoId <= 0) {
      throw new ValidacionError('productoId debe ser un entero positivo.');
    }
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new ValidacionError('cantidad debe ser un entero mayor a 0.');
    }

    const productoExiste = await this.repository.existeProducto(productoId);
    if (!productoExiste) {
      throw new RecursoNoEncontradoError(`No existe el producto con ID ${productoId}.`);
    }

    const lotes = await this.repository.obtenerLotesPorProducto(productoId);
    const loteElegido = seleccionarLoteFEFO(lotes, cantidad);

    if (!loteElegido) {
      throw new StockInsuficienteError(
        'No existe un lote vigente con saldo suficiente para cubrir la salida.'
      );
    }

    const loteActualizado = await this.repository.descontarLoteAtomico(
      loteElegido.id,
      cantidad,
      'VENTA',
      'Salida por venta FEFO',
      usuarioRol
    );

    if (!loteActualizado) {
      throw new StockInsuficienteError(
        'Conflicto de concurrencia: el saldo del lote ya no es suficiente.'
      );
    }

    return {
      mensaje: 'Salida por venta registrada bajo criterio FEFO',
      lote: loteActualizado,
    };
  }

  async registrarMerma(loteId: number, cantidad: number, motivo: string, usuarioRol: string) {
    if (!Number.isInteger(loteId) || loteId <= 0) {
      throw new ValidacionError('loteId debe ser un entero positivo.');
    }
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new ValidacionError('cantidad debe ser un entero mayor a 0.');
    }
    if (!motivo || motivo.trim().length < 3) {
      throw new ValidacionError('Debe indicar un motivo válido de al menos 3 caracteres para la merma.');
    }

    const loteExiste = await this.repository.existeLote(loteId);
    if (!loteExiste) {
      throw new RecursoNoEncontradoError(`No existe el lote con ID ${loteId}.`);
    }

    const loteActualizado = await this.repository.descontarLoteAtomico(
      loteId,
      cantidad,
      'MERMA',
      motivo.trim(),
      usuarioRol
    );

    if (!loteActualizado) {
      throw new StockInsuficienteError(
        `Saldo insuficiente en el lote ${loteId} para descontar ${cantidad} unidades.`
      );
    }

    return {
      mensaje: 'Baja por merma registrada correctamente',
      lote: loteActualizado,
    };
  }
}