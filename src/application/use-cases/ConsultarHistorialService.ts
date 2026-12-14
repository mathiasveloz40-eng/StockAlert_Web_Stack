import { MovimientoRecord, TipoMovimiento } from '../../domain/models';
import { ValidacionError } from '../errors';
import { ConsultarHistorialUseCase } from '../ports/in/StockAlertUseCases';
import { StockRepository } from '../ports/out/StockRepository';

const FECHA_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIPOS_VALIDOS: TipoMovimiento[] = ['INGRESO', 'VENTA', 'MERMA'];

export class ConsultarHistorialService implements ConsultarHistorialUseCase {
  constructor(private readonly repository: StockRepository) {}

  async consultar(filtros: {
    desde?: string;
    hasta?: string;
    tipo?: string;
  }): Promise<MovimientoRecord[]> {
    const { desde, hasta, tipo } = filtros;

    if (desde && !FECHA_ISO_REGEX.test(desde)) {
      throw new ValidacionError('El parámetro "desde" debe tener formato YYYY-MM-DD.');
    }
    if (hasta && !FECHA_ISO_REGEX.test(hasta)) {
      throw new ValidacionError('El parámetro "hasta" debe tener formato YYYY-MM-DD.');
    }
    if (desde && hasta && desde > hasta) {
      throw new ValidacionError('La fecha "desde" no puede ser posterior a "hasta".');
    }

    let tipoNormalizado: TipoMovimiento | undefined;
    if (tipo) {
      const upper = tipo.toUpperCase() as TipoMovimiento;
      if (!TIPOS_VALIDOS.includes(upper)) {
        throw new ValidacionError('El parámetro "tipo" debe ser INGRESO, VENTA o MERMA.');
      }
      tipoNormalizado = upper;
    }

    return this.repository.consultarMovimientos({
      desde,
      hasta,
      tipo: tipoNormalizado,
    });
  }
}