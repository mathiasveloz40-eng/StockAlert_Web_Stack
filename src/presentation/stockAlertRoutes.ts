import { Router } from 'express';
import { PostgresStockRepository } from '../persistence/PostgresStockRepository';
import { exigirRolAdmin } from './rbacMiddleware';
import { StockAlertController } from './StockAlertController';

export function crearRutasStockAlert(
  controller: StockAlertController,
  repository: PostgresStockRepository
): Router {
  const router = Router();
  const soloAdmin = exigirRolAdmin(repository);

  router.get('/alertas', controller.obtenerAlertas);
  router.post('/salidas', controller.registrarSalida);
  router.post('/mermas', soloAdmin, controller.registrarMerma);
  router.post('/lotes', controller.registrarLote);
  router.put('/productos/:id/umbral', soloAdmin, controller.actualizarUmbral);
  router.get('/movimientos', controller.consultarMovimientos);

  return router;
}