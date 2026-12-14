import { afterAll, describe, expect, it } from 'vitest';
import { pool } from '../src/adapters/out/persistence/db';
import { PostgresStockRepository } from '../src/adapters/out/persistence/PostgresStockRepository';

const repository = new PostgresStockRepository(pool);

describe('PostgresStockRepository (Integración y Concurrencia QA-01)', () => {
  let lotePruebaId: number | null = null;

  afterAll(async () => {
    if (lotePruebaId) {
      await pool.query('DELETE FROM movimientos WHERE lote_id = $1', [lotePruebaId]);
      await pool.query('DELETE FROM lotes WHERE id = $1', [lotePruebaId]);
    }
    await pool.end();
  });

  it('bloquea descuentos concurrentes que excedan el saldo evitando valores negativos (R-01)', async () => {
    const prodRes = await pool.query('SELECT id FROM productos LIMIT 1');
    const productoId: number = prodRes.rows[0].id;

    const loteCreado = await repository.crearLoteConIngreso(
      productoId,
      `TEST-CONC-${Date.now()}`,
      6,
      '2027-12-31',
      'ADMIN'
    );
    lotePruebaId = loteCreado.id;

   const idLote: number = loteCreado.id;
    lotePruebaId = idLote;

    const [res1, res2] = await Promise.all([
      repository.descontarLoteAtomico(idLote, 5, 'VENTA', 'Prueba 1', 'ENCARGADO'),
      repository.descontarLoteAtomico(idLote, 5, 'VENTA', 'Prueba 2', 'ENCARGADO'),
    ]);
    
    const exitosos = [res1, res2].filter((r) => r !== null);
    const rechazados = [res1, res2].filter((r) => r === null);

    expect(exitosos).toHaveLength(1);
    expect(rechazados).toHaveLength(1);

    const checkRes = await pool.query('SELECT saldo FROM lotes WHERE id = $1', [lotePruebaId]);
    expect(checkRes.rows[0].saldo).toBe(1);
  });
});