import express, { Express } from 'express';
import { ConsultarHistorialService } from './application/ConsultarHistorialService';
import { EvaluarAlertasService } from './application/EvaluarAlertasService';
import { RegistrarLoteService } from './application/RegistrarLoteService';
import { RegistrarSalidaService } from './application/RegistrarSalidaService';
import { pool } from './persistence/db';
import { PostgresStockRepository } from './persistence/PostgresStockRepository';
import { globalErrorHandler, notFoundHandler } from './presentation/errorHandler';
import { StockAlertController } from './presentation/StockAlertController';
import { crearRutasStockAlert } from './presentation/stockAlertRoutes';

export function createApp(): Express {
  const app = express();
  app.use(express.json());

  const repository = new PostgresStockRepository(pool);
  const alertasService = new EvaluarAlertasService(repository);
  const salidaService = new RegistrarSalidaService(repository);
  const loteService = new RegistrarLoteService(repository);
  const historialService = new ConsultarHistorialService(repository);

  const controller = new StockAlertController(
    alertasService,
    salidaService,
    loteService,
    historialService
  );

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', stack: 'TypeScript + Express + PostgreSQL' });
  });

  app.use('/api', crearRutasStockAlert(controller, repository));

  // Manejo centralizado de rutas inexistentes (404) y catálogo de errores
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}