export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, statusCode: number, code: string, details?: unknown) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class ValidacionError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

export class NoAutorizadoError extends AppError {
  constructor(message = 'Acceso denegado: se requiere rol ADMIN para esta operación.') {
    super(message, 403, 'FORBIDDEN_ROLE');
  }
}

export class RecursoNoEncontradoError extends AppError {
  constructor(message: string) {
    super(message, 404, 'RESOURCE_NOT_FOUND');
  }
}

export class StockInsuficienteError extends AppError {
  constructor(message = 'No existe un lote vigente con saldo suficiente para cubrir la operación.') {
    super(message, 409, 'INSUFFICIENT_STOCK');
  }
}

export class ConflictoDuplicadoError extends AppError {
  constructor(message = 'Ya existe un registro con el mismo identificador único.') {
    super(message, 409, 'DUPLICATE_RESOURCE');
  }
}

export class LoteVencidoError extends AppError {
  constructor(message = 'La fecha de vencimiento del lote ya caducó o es inválida.') {
    super(message, 422, 'EXPIRED_OR_INVALID_LOT');
  }
}