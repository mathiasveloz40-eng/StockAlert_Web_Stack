import { NextFunction, Request, Response } from 'express';
import { NoAutorizadoError } from '../application/errors';
import { ROLES } from '../domain/models';
import { PostgresStockRepository } from '../persistence/PostgresStockRepository';

export function exigirRolAdmin(repository: PostgresStockRepository) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const rol = (req.header('x-user-role') || ROLES.ENCARGADO).toUpperCase();
      if (rol !== ROLES.ADMIN) {
        await repository.registrarAuditoria(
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