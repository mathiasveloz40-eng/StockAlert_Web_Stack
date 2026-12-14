import { esFechaVencida } from '../../domain/models';
import { LoteVencidoError, RecursoNoEncontradoError, ValidacionError } from '../errors';
import { RegistrarLoteUseCase } from '../ports/in/StockAlertUseCases';
import { StockRepository } from '../ports/out/StockRepository';

const FECHA_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class RegistrarLoteService implements RegistrarLoteUseCase {
  constructor(private readonly repository: StockRepository) {}

  async registrarLote(
    productoId: number,
    codigoLote: string,
    cantidad: number,
    fechaVencimiento: string | null | undefined,
    usuarioRol: string
  ) {
    if (!Number.isInteger(productoId) || productoId <= 0) {
      throw new ValidacionError('productoId debe ser un entero positivo.');
    }
    if (!codigoLote || codigoLote.trim().length === 0) {
      throw new ValidacionError('codigoLote es obligatorio.');
    }
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new ValidacionError('cantidad debe ser un entero mayor a 0.');
    }

    let fechaNormalizada: string | null = null;
    if (fechaVencimiento !== undefined && fechaVencimiento !== null && fechaVencimiento !== '') {
      if (typeof fechaVencimiento !== 'string' || !FECHA_ISO_REGEX.test(fechaVencimiento)) {
        throw new ValidacionError('fechaVencimiento debe tener formato YYYY-MM-DD.');
      }
      const fechaPrueba = new Date(`${fechaVencimiento}T00:00:00Z`);
      if (Number.isNaN(fechaPrueba.getTime())) {
        throw new ValidacionError('fechaVencimiento no es una fecha calendario válida.');
      }
      if (esFechaVencida(fechaVencimiento)) {
        throw new LoteVencidoError('No se puede ingresar un lote con fecha de vencimiento caducada.');
      }
      fechaNormalizada = fechaVencimiento;
    }

    const productoExiste = await this.repository.existeProducto(productoId);
    if (!productoExiste) {
      throw new RecursoNoEncontradoError(`No existe el producto con ID ${productoId}.`);
    }

    const nuevoLote = await this.repository.crearLoteConIngreso(
      productoId,
      codigoLote.trim(),
      cantidad,
      fechaNormalizada,
      usuarioRol
    );

    return {
      mensaje: 'Lote ingresado correctamente',
      lote: nuevoLote,
    };
  }
}