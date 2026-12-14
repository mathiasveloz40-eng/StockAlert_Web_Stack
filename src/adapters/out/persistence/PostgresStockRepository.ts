import { Pool } from "pg";
import {
  AuditoriaRepository,
  StockRepository,
} from "../../../application/ports/out/StockRepository";
import {
  LoteConProducto,
  MovimientoRecord,
  TipoMovimiento,
} from "../../../domain/models";

export class PostgresStockRepository implements StockRepository, AuditoriaRepository {
  constructor(private readonly pool: Pool) {}

  async existeProducto(productoId: number): Promise<boolean> {
    const res = await this.pool.query("SELECT 1 FROM productos WHERE id = $1", [
      productoId,
    ]);
    return (res.rowCount ?? 0) > 0;
  }

  async existeLote(loteId: number): Promise<boolean> {
    const res = await this.pool.query("SELECT 1 FROM lotes WHERE id = $1", [
      loteId,
    ]);
    return (res.rowCount ?? 0) > 0;
  }

  async obtenerLotesConProducto(): Promise<LoteConProducto[]> {
    const res = await this.pool.query(
      `SELECT l.id,
              l.producto_id AS "productoId",
              p.nombre AS "productoNombre",
              p.categoria,
              l.codigo_lote AS "codigoLote",
              l.saldo,
              TO_CHAR(l.fecha_vencimiento, 'YYYY-MM-DD') AS "fechaVencimiento",
              p.stock_minimo AS "stockMinimo",
              p.dias_preaviso AS "diasPreaviso"
       FROM lotes l
       INNER JOIN productos p ON p.id = l.producto_id
       ORDER BY l.id ASC`,
    );
    return res.rows;
  }

  async obtenerLotesPorProducto(
    productoId: number,
  ): Promise<LoteConProducto[]> {
    const res = await this.pool.query(
      `SELECT l.id,
              l.producto_id AS "productoId",
              p.nombre AS "productoNombre",
              p.categoria,
              l.codigo_lote AS "codigoLote",
              l.saldo,
              TO_CHAR(l.fecha_vencimiento, 'YYYY-MM-DD') AS "fechaVencimiento",
              p.stock_minimo AS "stockMinimo",
              p.dias_preaviso AS "diasPreaviso"
       FROM lotes l
       INNER JOIN productos p ON p.id = l.producto_id
       WHERE l.producto_id = $1 AND l.saldo > 0
       ORDER BY l.fecha_vencimiento ASC NULLS LAST, l.id ASC`,
      [productoId],
    );
    return res.rows;
  }

  async descontarLoteAtomico(
    loteId: number,
    cantidad: number,
    tipo: Extract<TipoMovimiento, "VENTA" | "MERMA">,
    motivo: string,
    usuarioRol: string,
  ) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const updateRes = await client.query(
        `UPDATE lotes
         SET saldo = saldo - $1
         WHERE id = $2 AND saldo >= $1
         RETURNING id,
                   producto_id AS "productoId",
                   codigo_lote AS "codigoLote",
                   saldo,
                   TO_CHAR(fecha_vencimiento, 'YYYY-MM-DD') AS "fechaVencimiento"`,
        [cantidad, loteId],
      );

      if ((updateRes.rowCount ?? 0) === 0) {
        await client.query("ROLLBACK");
        return null;
      }

      await client.query(
        `INSERT INTO movimientos (lote_id, tipo, cantidad, motivo, usuario_rol)
         VALUES ($1, $2, $3, $4, $5)`,
        [loteId, tipo, cantidad, motivo, usuarioRol],
      );

      await client.query("COMMIT");
      return updateRes.rows[0];
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async crearLoteConIngreso(
    productoId: number,
    codigoLote: string,
    cantidad: number,
    fechaVencimiento: string | null,
    usuarioRol: string,
  ) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const insertRes = await client.query(
        `INSERT INTO lotes (producto_id, codigo_lote, saldo, fecha_vencimiento)
         VALUES ($1, $2, $3, $4)
         RETURNING id,
                   producto_id AS "productoId",
                   codigo_lote AS "codigoLote",
                   saldo,
                   TO_CHAR(fecha_vencimiento, 'YYYY-MM-DD') AS "fechaVencimiento"`,
        [productoId, codigoLote, cantidad, fechaVencimiento],
      );

      const loteCreado = insertRes.rows[0];

      await client.query(
        `INSERT INTO movimientos (lote_id, tipo, cantidad, motivo, usuario_rol)
         VALUES ($1, 'INGRESO', $2, 'Ingreso de mercadería', $3)`,
        [loteCreado.id, cantidad, usuarioRol],
      );

      await client.query("COMMIT");
      return loteCreado;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async actualizarUmbralProducto(
    productoId: number,
    stockMinimo: number,
    diasPreaviso: number,
  ) {
    const res = await this.pool.query(
      `UPDATE productos
       SET stock_minimo = $1, dias_preaviso = $2
       WHERE id = $3
       RETURNING id, nombre, stock_minimo AS "stockMinimo", dias_preaviso AS "diasPreaviso"`,
      [stockMinimo, diasPreaviso, productoId],
    );
    return res.rows[0] ?? null;
  }

  async consultarMovimientos(filtros: {
    desde?: string;
    hasta?: string;
    tipo?: TipoMovimiento;
  }): Promise<MovimientoRecord[]> {
    const condiciones: string[] = [];
    const valores: unknown[] = [];

    if (filtros.desde) {
      valores.push(filtros.desde);
      condiciones.push(`m.fecha::date >= $${valores.length}::date`);
    }
    if (filtros.hasta) {
      valores.push(filtros.hasta);
      condiciones.push(`m.fecha::date <= $${valores.length}::date`);
    }
    if (filtros.tipo) {
      valores.push(filtros.tipo);
      condiciones.push(`m.tipo = $${valores.length}`);
    }

    const whereClause =
      condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";

    const res = await this.pool.query(
      `SELECT m.id,
              m.lote_id AS "loteId",
              l.codigo_lote AS "codigoLote",
              p.nombre AS "productoNombre",
              m.tipo,
              m.cantidad,
              m.motivo,
              m.usuario_rol AS "usuarioRol",
              m.fecha
       FROM movimientos m
       INNER JOIN lotes l ON l.id = m.lote_id
       INNER JOIN productos p ON p.id = l.producto_id
       ${whereClause}
       ORDER BY m.id DESC`,
      valores,
    );

    return res.rows;
  }

  async registrarAuditoria(
    usuarioRol: string,
    endpoint: string,
    metodo: string,
    detalle: string,
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO auditoria (usuario_rol, endpoint, metodo, detalle)
       VALUES ($1, $2, $3, $4)`,
      [usuarioRol, endpoint, metodo, detalle],
    );
  }
}
