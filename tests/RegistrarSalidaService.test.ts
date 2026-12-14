import { describe, expect, it } from 'vitest';
import { InMemoryStockRepository } from '../src/adapters/out/persistence/InMemoryStockRepository';
import { StockInsuficienteError } from '../src/application/errors';
import { RegistrarSalidaService } from '../src/application/use-cases/RegistrarSalidaService';

describe('RegistrarSalidaService (Criterio FEFO con InMemoryStockRepository)', () => {
  it('descuenta primero del lote vigente más próximo a vencer y bloquea stock insuficiente', async () => {
    const repo = new InMemoryStockRepository({
      productos: [{ id: 1, nombre: 'Yogurt', categoria: 'Lacteos', stockMinimo: 3, diasPreaviso: 7 }],
      lotes: [
        {
          id: 10,
          productoId: 1,
          productoNombre: 'Yogurt',
          categoria: 'Lacteos',
          codigoLote: 'LOTE-LEJANO',
          saldo: 8,
          fechaVencimiento: '2027-10-01',
          stockMinimo: 3,
          diasPreaviso: 7,
        },
        {
          id: 11,
          productoId: 1,
          productoNombre: 'Yogurt',
          categoria: 'Lacteos',
          codigoLote: 'LOTE-CERCANO',
          saldo: 5,
          fechaVencimiento: '2027-02-01',
          stockMinimo: 3,
          diasPreaviso: 7,
        },
      ],
    });

    const service = new RegistrarSalidaService(repo);
    const res = await service.registrarVentaFEFO(1, 3, 'ENCARGADO');

    expect(res.lote.codigoLote).toBe('LOTE-CERCANO');
    expect(res.lote.saldo).toBe(2);
    await expect(service.registrarVentaFEFO(1, 20, 'ENCARGADO')).rejects.toThrow(
      StockInsuficienteError
    );
  });
});
