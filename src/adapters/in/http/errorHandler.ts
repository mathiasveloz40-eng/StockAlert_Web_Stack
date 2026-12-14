import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../../application/errors';

interface PgError extends Error {
  code?: string;
  detail?: string;
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: `La ruta ${req.method} ${req.originalUrl} no existe en esta API.`,
    code: 'ENDPOINT_NOT_FOUND',
  });
}

export function globalErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // 1. Errores controlados de la capa de Aplicación
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  // 2. Error de JSON malformado en el cuerpo de la petición (express.json)
  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({
      error: 'El cuerpo JSON de la petición tiene un formato sintáctico inválido.',
      code: 'INVALID_JSON_BODY',
    });
    return;
  }

  // 3. Errores nativos de PostgreSQL
  const pgErr = err as PgError;
  if (pgErr && typeof pgErr.code === 'string') {
    switch (pgErr.code) {
      case '23503': // foreign_key_violation
        res.status(404).json({
          error: 'El recurso referenciado (producto o lote) no existe en la base de datos.',
          code: 'FOREIGN_KEY_NOT_FOUND',
        });
        return;
      case '23505': // unique_violation
        res.status(409).json({
          error: 'Ya existe un registro con ese código único (por ejemplo, código de lote duplicado).',
          code: 'DUPLICATE_RESOURCE',
        });
        return;
      case '23514': // check_violation
        res.status(422).json({
          error: 'Los datos incumplen una restricción de integridad de negocio (saldo o umbral inválido).',
          code: 'CHECK_CONSTRAINT_VIOLATION',
        });
        return;
      case '22P02': // invalid_text_representation
      case '22007': // invalid_datetime_format
      case '22008': // datetime_field_overflow
        res.status(400).json({
          error: 'Uno de los parámetros o fechas enviados tiene un tipo o formato inválido.',
          code: 'INVALID_DATA_FORMAT',
        });
        return;
      case 'ECONNREFUSED':
      case '57P01':
        res.status(503).json({
          error: 'La base de datos no está disponible en este momento.',
          code: 'DATABASE_UNAVAILABLE',
        });
        return;
    }
  }

  // 4. Fallback seguro (no expone stack traces al cliente)
  console.error('[Error no controlado]:', err);
  res.status(500).json({
    error: 'Ocurrió un error inesperado procesando la solicitud.',
    code: 'UNEXPECTED_ERROR',
  });
}