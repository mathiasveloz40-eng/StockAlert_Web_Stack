import {
  AuditoriaRepository,
  StockRepository,
} from '../../../application/ports/out/StockRepository';
import {
  LoteActualizado,
  LoteConProducto,
  MovimientoRecord,
  Producto,
  TipoMovimiento,
} from '../../../domain/models';

export class InMemoryStockRepository implements StockRepository, AuditoriaRepository {
  public productos: Producto[] = [];
  public lotes: LoteConProducto[] = [];
  public movimientos: MovimientoRecord[] = [];
  public auditoria: Array<{ usuarioRol: string; endpoint: string; metodo: string; detalle: string }> = [];

  constructor(initialData?: { productos?: Producto[]; lotes?: LoteConProducto[] }) {
    if (initialData?.productos) this.productos = [...initialData.productos];
    if (initialData?.lotes) this.lotes = [...initialData.lotes];
  }

  async existeProducto(productoId: number): Promise<boolean> {
    return this.productos.some((p) => p.id === productoId);
  }

  async existeLote(loteId: number): Promise<boolean> {
    return this.lotes.some((l) => l.id === loteId);
  }

  async obtenerLotesConProducto(): Promise<LoteConProducto[]> {
    return [...this.lotes];
  }

  async obtenerLotesPorProducto(productoId: number): Promise<LoteConProducto[]> {
    return this.lotes.filter((l) => l.productoId === productoId && l.saldo > 0);
  }

  async descontarLoteAtomico(
    loteId: number,
    cantidad: number,
    tipo: Extract<TipoMovimiento, 'VENTA' | 'MERMA'>,
    motivo: string,
    usuarioRol: string
  ): Promise<LoteActualizado | null> {
    const lote = this.lotes.find((l) => l.id === loteId);
    if (!lote || lote.saldo < cantidad) return null;

    lote.saldo -= cantidad;
    this.movimientos.unshift({
      id: this.movimientos.length + 1,
      loteId: lote.id,
      codigoLote: lote.codigoLote,
      productoNombre: lote.productoNombre,
      tipo,
      cantidad,
      motivo,
      usuarioRol,
      fecha: new Date().toISOString(),
    });

    return {
      id: lote.id,
      productoId: lote.productoId,
      codigoLote: lote.codigoLote,
      saldo: lote.saldo,
      fechaVencimiento: lote.fechaVencimiento,
    };
  }

  async crearLoteConIngreso(
    productoId: number,
    codigoLote: string,
    cantidad: number,
    fechaVencimiento: string | null,
    usuarioRol: string
  ): Promise<LoteActualizado> {
    const producto = this.productos.find((p) => p.id === productoId)!;
    const nuevoLote: LoteConProducto = {
      id: this.lotes.length + 1,
      productoId,
      productoNombre: producto.nombre,
      categoria: producto.categoria,
      codigoLote,
      saldo: cantidad,
      fechaVencimiento,
      stockMinimo: producto.stockMinimo,
      diasPreaviso: producto.diasPreaviso,
    };
    this.lotes.push(nuevoLote);
    this.movimientos.unshift({
      id: this.movimientos.length + 1,
      loteId: nuevoLote.id,
      codigoLote,
      productoNombre: producto.nombre,
      tipo: 'INGRESO',
      cantidad,
      motivo: 'Ingreso de mercadería',
      usuarioRol,
      fecha: new Date().toISOString(),
    });

    return {
      id: nuevoLote.id,
      productoId: nuevoLote.productoId,
      codigoLote: nuevoLote.codigoLote,
      saldo: nuevoLote.saldo,
      fechaVencimiento: nuevoLote.fechaVencimiento,
    };
  }

  async actualizarUmbralProducto(productoId: number, stockMinimo: number, diasPreaviso: number) {
    const producto = this.productos.find((p) => p.id === productoId);
    if (!producto) return null;
    producto.stockMinimo = stockMinimo;
    producto.diasPreaviso = diasPreaviso;
    return { id: producto.id, nombre: producto.nombre, stockMinimo, diasPreaviso };
  }

  async consultarMovimientos(filtros: {
    desde?: string;
    hasta?: string;
    tipo?: TipoMovimiento;
  }): Promise<MovimientoRecord[]> {
    return this.movimientos.filter((m) => {
      if (filtros.tipo && m.tipo !== filtros.tipo) return false;
      const fecha = m.fecha.slice(0, 10);
      if (filtros.desde && fecha < filtros.desde) return false;
      if (filtros.hasta && fecha > filtros.hasta) return false;
      return true;
    });
  }

  async registrarAuditoria(
    usuarioRol: string,
    endpoint: string,
    metodo: string,
    detalle: string
  ): Promise<void> {
    this.auditoria.push({ usuarioRol, endpoint, metodo, detalle });
  }
}
