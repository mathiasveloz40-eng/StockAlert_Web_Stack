import { Router } from 'express';
import { AuditoriaRepository } from '../../../application/ports/out/StockRepository';
import { exigirRolAdmin } from './rbacMiddleware';
import { StockAlertController } from './StockAlertController';

export function crearRutasStockAlert(
  controller: StockAlertController,
  auditoriaRepository: AuditoriaRepository
): Router {
  const router = Router();
  const soloAdmin = exigirRolAdmin(auditoriaRepository);

  router.get('/alertas', controller.obtenerAlertas);
  router.post('/salidas', controller.registrarSalida);
  router.post('/mermas', soloAdmin, controller.registrarMerma);
  router.post('/lotes', controller.registrarLote);
  router.put('/productos/:id/umbral', soloAdmin, controller.actualizarUmbral);
  router.get('/movimientos', controller.consultarMovimientos);

  return router;
}