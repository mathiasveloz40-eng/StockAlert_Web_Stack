import { NextFunction, Request, Response } from 'express';
import { NoAutorizadoError } from '../../../application/errors';
import { AuditoriaRepository } from '../../../application/ports/out/StockRepository';
import { ROLES } from '../../../domain/models';

export function exigirRolAdmin(auditoriaRepository: AuditoriaRepository) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const rol = (req.header('x-user-role') || ROLES.ENCARGADO).toUpperCase();
      if (rol !== ROLES.ADMIN) {
        await auditoriaRepository.registrarAuditoria(
          rol,
          req.originalUrl,
          req.method,
          'Acceso denegado: se requiere rol ADMIN (QA-03)'
        );
        throw new NoAutorizadoError();
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}