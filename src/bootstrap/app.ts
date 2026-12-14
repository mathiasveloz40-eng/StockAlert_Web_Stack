import express, { Express } from 'express';
import { globalErrorHandler, notFoundHandler } from '../adapters/in/http/errorHandler';
import { StockAlertController } from '../adapters/in/http/StockAlertController';
import { crearRutasStockAlert } from '../adapters/in/http/stockAlertRoutes';
import { pool } from '../adapters/out/persistence/db';
import { PostgresStockRepository } from '../adapters/out/persistence/PostgresStockRepository';
import { ConsultarHistorialService } from '../application/use-cases/ConsultarHistorialService';
import { EvaluarAlertasService } from '../application/use-cases/EvaluarAlertasService';
import { RegistrarLoteService } from '../application/use-cases/RegistrarLoteService';
import { RegistrarSalidaService } from '../application/use-cases/RegistrarSalidaService';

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
    res.status(200).json({ status: 'ok', architecture: 'Hexagonal (Ports & Adapters)' });
  });

  app.use('/api', crearRutasStockAlert(controller, repository));

  // Manejo centralizado de rutas inexistentes (404) y catálogo de errores
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}