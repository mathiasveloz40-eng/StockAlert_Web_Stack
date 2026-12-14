import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/bootstrap/app';

const app = createApp();

describe('StockAlert API & Catálogo de Errores (HTTP)', () => {
  it('GET /api/alertas responde 200 OK', async () => {
    const res = await request(app).get('/api/alertas');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.alertas)).toBe(true);
  });

  it('POST /api/mermas responde 403 Forbidden cuando el rol es ENCARGADO', async () => {
    const res = await request(app)
      .post('/api/mermas')
      .set('x-user-role', 'ENCARGADO')
      .send({ loteId: 1, cantidad: 1, motivo: 'Envase roto' });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN_ROLE');
  });

  it('POST /api/lotes responde 422 Unprocessable Entity ante fecha caducada', async () => {
    const res = await request(app)
      .post('/api/lotes')
      .set('x-user-role', 'ENCARGADO')
      .send({
        productoId: 1,
        codigoLote: 'LOTE-VENCIDO-TEST',
        cantidad: 5,
        fechaVencimiento: '2024-01-01',
      });

    expect(res.status).toBe(422);
    expect(res.body.code).toBe('EXPIRED_OR_INVALID_LOT');
  });

  it('PUT /api/productos/99999/umbral responde 404 Not Found si el producto no existe', async () => {
    const res = await request(app)
      .put('/api/productos/99999/umbral')
      .set('x-user-role', 'ADMIN')
      .send({ stockMinimo: 10, diasPreaviso: 5 });

    expect(res.status).toBe(404);
    expect(res.body.code).toBe('RESOURCE_NOT_FOUND');
  });

  it('POST /api/salidas responde 400 Bad Request si cantidad no es numérica', async () => {
    const res = await request(app)
      .post('/api/salidas')
      .send({ productoId: 1, cantidad: 'abc' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/ruta-inexistente responde 404 estructurado en lugar de HTML o 500', async () => {
    const res = await request(app).get('/api/ruta-inexistente');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('ENDPOINT_NOT_FOUND');
  });
});