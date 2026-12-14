import { describe, expect, it } from 'vitest';
import { EvaluarAlertasService } from '../src/application/EvaluarAlertasService';
import { ESTADOS_ALERTA, LoteConProducto } from '../src/domain/models';

describe('EvaluarAlertasService (Dominio + Aplicación TS)', () => {
  it('clasifica como INDETERMINADO un lote sin fecha ni umbral y como POR_VENCER uno próximo', async () => {
    const hoy = new Date();
    const enDosDias = new Date(hoy.getTime() + 2 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const lotesSimulados: LoteConProducto[] = [
      {
        id: 1,
        productoId: 1,
        productoNombre: 'Leche Entera',
        categoria: 'Lacteos',
        codigoLote: 'LOTE-PROXIMO',
        saldo: 10,
        fechaVencimiento: enDosDias,
        stockMinimo: 5,
        diasPreaviso: 7,
      },
      {
        id: 2,
        productoId: 3,
        productoNombre: 'Sal Refinada',
        categoria: 'Abarrotes',
        codigoLote: 'LOTE-SIN-FECHA',
        saldo: 30,
        fechaVencimiento: null,
        stockMinimo: null,
        diasPreaviso: null,
      },
    ];

    const service = new EvaluarAlertasService({
      obtenerLotesConProducto: async () => lotesSimulados,
    });

    const alertas = await service.obtenerAlertas();

    expect(alertas[0].estado).toBe(ESTADOS_ALERTA.POR_VENCER);
    expect(alertas[1].estado).toBe(ESTADOS_ALERTA.INDETERMINADO);
  });
});