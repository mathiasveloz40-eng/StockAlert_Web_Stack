import { NextFunction, Request, Response } from 'express';
import { ConsultarHistorialService } from '../application/ConsultarHistorialService';
import { ValidacionError } from '../application/errors';
import { EvaluarAlertasService } from '../application/EvaluarAlertasService';
import { RegistrarLoteService } from '../application/RegistrarLoteService';
import { RegistrarSalidaService } from '../application/RegistrarSalidaService';
import { ROLES } from '../domain/models';

export class StockAlertController {
  constructor(
    private readonly alertasService: EvaluarAlertasService,
    private readonly salidaService: RegistrarSalidaService,
    private readonly loteService: RegistrarLoteService,
    private readonly historialService: ConsultarHistorialService
  ) {}

  private obtenerRol(req: Request): string {
    return (req.header('x-user-role') || ROLES.ENCARGADO).toUpperCase();
  }

  private parsearEntero(valor: unknown, nombreCampo: string): number {
    const num = Number(valor);
    if (valor === undefined || valor === null || valor === '' || Number.isNaN(num)) {
      throw new ValidacionError(`El campo "${nombreCampo}" debe ser un número válido.`);
    }
    return num;
  }

  obtenerAlertas = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const alertas = await this.alertasService.obtenerAlertas();
      res.status(200).json({ total: alertas.length, alertas });
    } catch (error) {
      next(error);
    }
  };

  registrarSalida = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const productoId = this.parsearEntero(req.body?.productoId, 'productoId');
      const cantidad = this.parsearEntero(req.body?.cantidad, 'cantidad');
      const resultado = await this.salidaService.registrarVentaFEFO(
        productoId,
        cantidad,
        this.obtenerRol(req)
      );
      res.status(201).json(resultado);
    } catch (error) {
      next(error);
    }
  };

  registrarMerma = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const loteId = this.parsearEntero(req.body?.loteId, 'loteId');
      const cantidad = this.parsearEntero(req.body?.cantidad, 'cantidad');
      const motivo = typeof req.body?.motivo === 'string' ? req.body.motivo : '';
      const resultado = await this.salidaService.registrarMerma(
        loteId,
        cantidad,
        motivo,
        this.obtenerRol(req)
      );
      res.status(201).json(resultado);
    } catch (error) {
      next(error);
    }
  };

  registrarLote = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const productoId = this.parsearEntero(req.body?.productoId, 'productoId');
      const cantidad = this.parsearEntero(req.body?.cantidad, 'cantidad');
      const codigoLote = typeof req.body?.codigoLote === 'string' ? req.body.codigoLote : '';
      const fechaVencimiento = req.body?.fechaVencimiento;

      const resultado = await this.loteService.registrarLote(
        productoId,
        codigoLote,
        cantidad,
        fechaVencimiento,
        this.obtenerRol(req)
      );
      res.status(201).json(resultado);
    } catch (error) {
      next(error);
    }
  };

  actualizarUmbral = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const productoId = this.parsearEntero(req.params.id, 'id');
      const stockMinimo = this.parsearEntero(req.body?.stockMinimo, 'stockMinimo');
      const diasPreaviso = this.parsearEntero(req.body?.diasPreaviso, 'diasPreaviso');

      const producto = await this.alertasService.actualizarUmbral(
        productoId,
        stockMinimo,
        diasPreaviso
      );
      res.status(200).json({ mensaje: 'Umbrales actualizados correctamente', producto });
    } catch (error) {
      next(error);
    }
  };

  consultarMovimientos = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const movimientos = await this.historialService.consultar({
        desde: typeof req.query.desde === 'string' ? req.query.desde : undefined,
        hasta: typeof req.query.hasta === 'string' ? req.query.hasta : undefined,
        tipo: typeof req.query.tipo === 'string' ? req.query.tipo : undefined,
      });
      res.status(200).json({ total: movimientos.length, movimientos });
    } catch (error) {
      next(error);
    }
  };
}