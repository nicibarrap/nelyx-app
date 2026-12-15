"use client"
import { useState, useTransition, useMemo, useEffect } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { crearProducto, actualizarProducto, crearCategoriaPersonalizada, toggleProducto, ajustarStock, eliminarProducto } from "@/app/actions/acciones"
import { AvisoCambioCostoModal, type AvisoCosto } from "@/components/productos/aviso-cambio-costo-modal"
import { formatCLP } from "@/lib/utils"
import { unidadesParaForma, formatearStock, deInterno, aInterno, labelUnidad, type FormaVenta } from "@/lib/unidades"
import { getColorCategoria } from "@/lib/categorias"
import { getEmojiProducto } from "@/lib/emojis"
import { CampoFecha } from "@/components/shared/campo-fecha"
import { ProductoWizard } from "@/components/productos/producto-wizard"
import { DIRECCION_MOTIVO_AJUSTE, MOTIVOS_PERDIDA_RECONOCIDA, type TipoMovimientoStock } from "@/lib/stock"
import { obtenerHistorialProducto } from "@/app/actions/kardex-acciones"
import { conTimeout, mensajeErrorAccion } from "@/lib/errores-red"
import { LotesProducto } from "@/components/productos/lotes-producto"
import { PanelLateral } from "@/components/shared/panel-lateral"
import dynamic from "next/dynamic"
// Carga perezosa: ver nota en escanear-nuevos-client.tsx.
const EscanerCodigoBarras = dynamic(() => import("@/components/shared/escaner-codigo-barras").then(m => m.EscanerCodigoBarras), { ssr: false })

// Las direcciones válidas para cada motivo (qué tan razonable es +Agregar o
// −Reducir con cada uno) viven en DIRECCION_MOTIVO_AJUSTE (lib/stock.ts) —
// única fuente de verdad, revalidada también en el servidor (ajustarStock)
// por si se llama directo. Acá solo se define el orden y la etiqueta que ve
// el dueño del negocio.
const MOTIVOS_AJUSTE: { value: TipoMovimientoStock; label: string }[] = [
  { value: "reposicion", label: "Compra" },
  { value: "correccion", label: "Corrección de inventario" },
  { value: "producto_danado", label: "Producto dañado" },
  { value: "merma", label: "Merma" },
  { value: "consumo_interno", label: "Consumo interno" },
  { value: "regalo", label: "Regalo" },
  // "Devolución" (genérica) se reemplazó por estas dos — ver el comentario en
  // lib/stock.ts. Cada una queda en una sola dirección, igual que el resto.
  { value: "devolucion_proveedor", label: "Devolución a proveedor" },
  { value: "devolucion_cliente", label: "Devolución de cliente" },
  { value: "otro", label: "Otro" },
]

type Producto = {
  id: string; nombre: string; precio: number | null; costo: number | null
  descripcion: string | null; categoria: string | null; emoji: string | null; sku: string | null
  codigoBarras: string | null
  stock: number | null; stockMinimo: number | null; activo: boolean
  unidadMedida: string; unidadPersonalizada: string | null; formaVenta: string
  controlaInventario: boolean
  unidadVentaCantidad: number | null; unidadVentaTipo: string | null
  ventaMinima: number | null
  createdAt: Date; ventasCount: number; unidadesVendidas: number; ingresosTotal: number; utilidadTotal: number
  proximoVencimiento: { fechaVencimiento: string; diasRestantes: number } | null
}

function getStockStatus(stock: number | null, stockMinimo: number | null) {
  if (stock === null) return null
  if (stock === 0) return "agotado"
  if (stockMinimo && stock <= stockMinimo) return "bajo"
  return "ok"
}

function StockBadge({ stock, stockMinimo, formaVenta, unidadMedida, unidadPersonalizada }: { stock: number | null; stockMinimo: number | null; formaVenta: string; unidadMedida: string; unidadPersonalizada?: string | null }) {
  const status = getStockStatus(stock, stockMinimo)
  if (stock === null) return <span className="text-xs text-[var(--c-text4)]">—</span>
  const cfg = {
    ok:      { cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", label: "Stock OK" },
    bajo:    { cls: "bg-amber-500/10 text-[var(--c-warning)] border-amber-500/20",       label: "Bajo" },
    agotado: { cls: "bg-red-500/10 text-red-400 border-red-500/20",             label: "Sin stock" },
  }[status!] ?? { cls: "", label: "" }
  return (
    <div className="flex items-center justify-center gap-1.5">
      <span className={`text-xs font-bold text-right inline-block w-16 flex-shrink-0 ${status==="ok"?"text-emerald-400":status==="bajo"?"text-[var(--c-warning)]":"text-red-400"}`}>{formatearStock(stock, formaVenta, unidadMedida, unidadPersonalizada)}</span>
      <span className={`text-[10px] px-1.5 py-0.5 rounded-full border flex-shrink-0 ${cfg.cls}`}>{cfg.label}</span>
    </div>
  )
}

type ProximoVencimiento = { fechaVencimiento: string; diasRestantes: number } | null

function VencimientoBadge({ proximoVencimiento }: { proximoVencimiento: ProximoVencimiento }) {
  if (!proximoVencimiento) return <span className="text-xs text-[var(--c-text4)]">—</span>
  const { diasRestantes, fechaVencimiento } = proximoVencimiento
  const cfg = diasRestantes < 0
    ? { cls: "bg-red-500/10 text-red-400 border-red-500/20", label: "Venció" }
    : diasRestantes <= 3
    ? { cls: "bg-red-500/10 text-red-400 border-red-500/20", label: diasRestantes === 0 ? "Hoy" : `${diasRestantes}d` }
    : diasRestantes <= 7
    ? { cls: "bg-amber-500/10 text-[var(--c-warning)] border-amber-500/20", label: `${diasRestantes}d` }
    : { cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", label: `${diasRestantes}d` }
  return (
    <span title={`Vence ${new Date(fechaVencimiento).toLocaleDateString("es-CL", { day: "2-digit", month: "short", timeZone: "UTC" })}`}
      className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold whitespace-nowrap ${cfg.cls}`}>
      🗓️ {cfg.label}
    </span>
  )
}

function CategoriaBadge({ categoria }: { categoria: string | null }) {
  if (!categoria) return <span className="text-xs text-[var(--c-text4)]">—</span>
  const color = getColorCategoria(categoria)
  return (
    <span className="text-[10px] px-2 py-0.5 rounded-full border font-medium"
      style={{ backgroundColor: `${color}1A`, color, borderColor: `${color}40` }}>
      {categoria}
    </span>
  )
}

import { calcularMargenPorcentual } from "@/lib/financial-engine"

function getMargen(precio: number | null, costo: number | null) {
  if (!precio || !costo || costo === 0) return null
  return calcularMargenPorcentual(precio, costo)
}

/** Estimación en vivo del Gasto que `ajustarStock` va a registrar — misma
 * conversión de unidad que el servidor (ver comentario ahí), solo para
 * mostrarle al dueño el monto ANTES de confirmar. El servidor recalcula todo
 * de nuevo sobre la cantidad realmente aplicada, así que una diferencia acá
 * (ej. redondeo) nunca desincroniza el gasto real. */
function estimarGastoPerdida(cantidadAjusteStr: string, producto: Producto): number {
  const cantidadNum = parseFloat(cantidadAjusteStr) || 0
  if (cantidadNum <= 0 || !producto.costo) return 0
  const cantidadInterna = aInterno(cantidadNum, producto.unidadMedida)
  const cantidadEnUnidadCosto = producto.unidadVentaCantidad
    ? cantidadInterna / producto.unidadVentaCantidad
    : deInterno(cantidadInterna, producto.unidadMedida)
  return Math.round(producto.costo * cantidadEnUnidadCosto)
}

const inp = "w-full bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 h-10 text-sm text-[var(--c-text)] placeholder:text-[var(--c-text4)] outline-none focus:border-sky-500 transition-colors"
const sel = "w-full bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 h-10 text-sm text-[var(--c-text)] outline-none focus:border-sky-500 transition-colors"

interface FormProductoProps {
  inventarioActivo: boolean
  producto?: Producto | null
  onClose: () => void
  onSuccess: () => void
}

function FormProducto({ inventarioActivo, producto, dbCategorias = [], dbUnidades = [], onClose, onSuccess }: FormProductoProps & { dbCategorias?: string[]; dbUnidades?: string[] }) {
  const [isPending, start] = useTransition()
  const [customCatInput, setCustomCatInput] = useState("")
  const [customCats, setCustomCats] = useState<string[]>([])
  // Sin categorías predeterminadas — cada negocio define las suyas (desde
  // acá o desde Configuración → Categorías), nunca un set genérico fijo
  // que no calce con su rubro.
  const allCats = [...dbCategorias, ...customCats]
  const todasCategorias = allCats.filter((c, i) => allCats.findIndex(x => x.toLowerCase() === c.toLowerCase()) === i).sort((a,b) => a.localeCompare(b))
  const [margenPreview, setMargenPreview] = useState({ precio: producto?.precio ?? 0, costo: producto?.costo ?? 0 })
  const margen = getMargen(margenPreview.precio, margenPreview.costo)

  const [formaVenta, setFormaVenta] = useState<FormaVenta>((producto?.formaVenta as FormaVenta) ?? "unidad")
  const [codigoBarras, setCodigoBarras] = useState(producto?.codigoBarras ?? "")
  const [mostrarEscanerEdicion, setMostrarEscanerEdicion] = useState(false)
  const [unidadMedida, setUnidadMedida] = useState(producto?.unidadMedida ?? "unidad")
  const [unidadPersInput, setUnidadPersInput] = useState(producto?.unidadPersonalizada ?? "")
  const opcionesUnidad = unidadesParaForma(formaVenta)

  // Presentación fija (bolsas, botellas...) — solo aplica a productos por
  // peso, igual que en el wizard de creación. Antes esta configuración solo
  // se podía definir una vez al crear el producto; sin esto, un error al
  // tipear el peso de la bolsa o un cambio de formato del proveedor
  // obligaba a borrar el producto y crearlo de nuevo, perdiendo su
  // historial de ventas y movimientos de stock.
  const [usaPresentacion, setUsaPresentacion] = useState(!!producto?.unidadVentaCantidad)
  const [unidadVentaTipoInput, setUnidadVentaTipoInput] = useState(producto?.unidadVentaTipo ?? "bolsa")
  const [pesoPorPresentacion, setPesoPorPresentacion] = useState<number | "">(producto?.unidadVentaCantidad ?? "")
  // Mismo cálculo que el paso 5 del wizard de creación — acá precio/costo
  // ya están "por presentación" (se tipean directo, no se derivan de un
  // costo de compra por Kg), así que la ganancia/margen salen de los
  // mismos valores que ya muestra "Margen estimado" más arriba. Lo que sí
  // es nuevo es la equivalencia y cuántas presentaciones rinde el stock
  // actual — eso cambia con el peso y antes no había forma de verlo sin
  // hacer la cuenta a mano.
  const pesoPresNum = typeof pesoPorPresentacion === "number" ? pesoPorPresentacion : 0
  const unidadesPorKg = pesoPresNum > 0 ? 1000 / pesoPresNum : 0
  const cantidadMaximaPresentaciones = pesoPresNum > 0 ? Math.floor((producto?.stock ?? 0) / pesoPresNum) : 0

  function cambiarFormaVenta(f: FormaVenta) {
    setFormaVenta(f)
    // Al cambiar la forma de venta, seleccionar la primera unidad compatible
    setUnidadMedida(unidadesParaForma(f)[0].value)
  }

  const stockDisplayDefault = producto?.stock != null ? deInterno(producto.stock, producto.unidadMedida) : ""
  const stockMinDisplayDefault = producto?.stockMinimo != null ? deInterno(producto.stockMinimo, producto.unidadMedida) : ""
  const ventaMinimaDisplayDefault = producto?.ventaMinima != null ? deInterno(producto.ventaMinima, producto.unidadMedida) : ""
  const labelActual = labelUnidad(unidadMedida, unidadPersInput)

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (formaVenta === "peso" && usaPresentacion && (pesoPorPresentacion === "" || pesoPorPresentacion <= 0)) {
      toast.error(`Indica cuánto pesa cada ${unidadVentaTipoInput}`)
      return
    }
    const fd = new FormData(e.currentTarget)
    const form = e.currentTarget
    start(async () => {
      try {
        const resultado = producto ? await actualizarProducto(producto.id, fd) : await crearProducto(fd)
        if (!resultado.ok) { toast.error(resultado.error ?? "Error al guardar"); return }
        if (producto) {
          toast.success("Producto actualizado")
        } else {
          toast.success("Producto agregado")
          form.reset()
        }
        onSuccess()
        if (producto) onClose()
      } catch (err: any) { toast.error(err?.message ?? "Error al guardar") }
    })
  }

  return (
    <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-5 animate-fade-up">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-sm font-bold text-[var(--c-text)]">{producto ? "Editar producto" : "Agregar producto"}</h2>
          {inventarioActivo && <p className="text-[11px] text-[var(--c-text3)] mt-0.5">Modo inventario activado — completa costos y stock</p>}
        </div>
        <button onClick={onClose} className="text-[var(--c-text3)] hover:text-[var(--c-text)] w-7 h-7 rounded-lg hover:bg-[var(--c-card2)] flex items-center justify-center text-lg">×</button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Le dice al servidor si la sección de inventario (unidad de
            medida, presentación, stock, SKU, código de barras) viajó en
            este envío — en modo simple esos campos ni siquiera están en
            el formulario, y sin esta bandera el servidor no podía
            distinguir "el usuario los vació" de "nunca estuvieron acá". */}
        <input type="hidden" name="inventarioActivo" value={inventarioActivo ? "1" : "0"} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex gap-2">
            <div className="w-16 flex-shrink-0">
              <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">Emoji</label>
              {/* Cualquier emoji sirve, no solo uno de una lista fija — en el
                  teclado del celular, mantener presionada la tecla del emoji
                  abre el selector completo del sistema. */}
              <input name="emoji" maxLength={8} placeholder="🛒"
                defaultValue={producto?.emoji ?? (producto ? getEmojiProducto(producto.nombre, producto.categoria) : "")}
                className={`${inp} text-center text-lg px-0`} />
            </div>
            <div className="flex-1">
              <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">Nombre *</label>
              <input name="nombre" required placeholder="Ej: Manzana, Coca Cola..." defaultValue={producto?.nombre} className={inp} />
            </div>
          </div>
          <div>
            <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">Categoría</label>
            <select name="categoria" defaultValue={producto?.categoria ?? ""} className={sel}>
              <option value="">Sin categoría</option>
              {todasCategorias.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <div className="flex gap-2 mt-2">
              <input value={customCatInput} onChange={e => setCustomCatInput(e.target.value)}
                placeholder="Nueva categoría..." className={`${inp} h-8 text-xs flex-1`}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); const cat = customCatInput.trim(); if (cat && !todasCategorias.map(c=>c.toLowerCase()).includes(cat.toLowerCase())) { setCustomCats(prev => [...prev, cat]); setCustomCatInput(""); crearCategoriaPersonalizada("PRODUCTO", cat).catch(()=>{}) } } }} />
              <button type="button"
                onClick={() => { const cat = customCatInput.trim(); if (cat && !todasCategorias.map(c=>c.toLowerCase()).includes(cat.toLowerCase())) { setCustomCats(prev => [...prev, cat]); setCustomCatInput(""); crearCategoriaPersonalizada("PRODUCTO", cat).catch(()=>{}) } }}
                className="h-8 px-3 bg-sky-500/10 text-sky-400 text-xs font-semibold rounded-lg border border-sky-500/20 hover:bg-sky-500/20 transition-all whitespace-nowrap">+ Agregar</button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">
              Precio de venta{formaVenta === "peso" && usaPresentacion ? ` (por ${unidadVentaTipoInput})` : ""}
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--c-text3)] text-sm">$</span>
              <input name="precio" type="number" min="0" step="1" placeholder="0" defaultValue={producto?.precio ?? ""}
                onChange={e => setMargenPreview(p => ({ ...p, precio: parseFloat(e.target.value) || 0 }))}
                className={inp + " pl-6"} />
            </div>
          </div>
          {inventarioActivo && (
            <div>
              <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">
                Costo del producto{formaVenta === "peso" && usaPresentacion ? ` (por ${unidadVentaTipoInput})` : ""}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--c-text3)] text-sm">$</span>
                <input name="costo" type="number" min="0" step="1" placeholder="0" defaultValue={producto?.costo ?? ""}
                  onChange={e => setMargenPreview(p => ({ ...p, costo: parseFloat(e.target.value) || 0 }))}
                  className={inp + " pl-6"} />
              </div>
            </div>
          )}
        </div>

        {inventarioActivo && margen !== null && (
          <div className="bg-[var(--c-card2)] border border-[var(--c-border)] rounded-xl px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-[var(--c-text2)]">Margen estimado</span>
            <div className="text-right">
              <span className={`text-sm font-bold ${margen.margen > 0 ? "text-emerald-400" : "text-red-400"}`}>
                {margen.margen.toFixed(1)}%
              </span>
              <span className="text-xs text-[var(--c-text3)] ml-2">({formatCLP(margen.ganancia)} por unidad)</span>
            </div>
          </div>
        )}

        {inventarioActivo && (
          <div className="rounded-xl border border-[var(--c-border)] bg-[var(--c-card2)] p-3.5">
            <p className="text-[11px] font-bold text-[var(--c-text2)] mb-2.5">📏 Unidad de medida</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">Forma de venta</label>
                <select name="formaVenta" value={formaVenta} onChange={e => cambiarFormaVenta(e.target.value as FormaVenta)} className={sel}>
                  <option value="unidad">Se vende por unidad</option>
                  <option value="peso">Se vende por peso</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">Unidad de medida</label>
                <select name="unidadMedida" value={unidadMedida} onChange={e => setUnidadMedida(e.target.value)} className={sel}>
                  {opcionesUnidad.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
                </select>
              </div>
            </div>
            {unidadMedida === "personalizada" && (
              <div className="mt-2.5">
                <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">Nombre de la unidad</label>
                <input name="unidadPersonalizada" value={unidadPersInput} onChange={e => setUnidadPersInput(e.target.value)}
                  placeholder="Ej: saco, pallet, bidón, rollo..." list="unidades-guardadas" className={inp} />
                <datalist id="unidades-guardadas">
                  {dbUnidades.map(u => <option key={u} value={u} />)}
                </datalist>
              </div>
            )}
          </div>
        )}

        {inventarioActivo && formaVenta === "peso" && (
          <div className="rounded-xl border border-[var(--c-border)] bg-[var(--c-card2)] p-3.5">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={usaPresentacion} onChange={e => setUsaPresentacion(e.target.checked)}
                className="w-4 h-4 rounded accent-sky-500" />
              <span className="text-[11px] font-bold text-[var(--c-text2)]">📦 Se vende en presentaciones fijas (bolsas, botellas...)</span>
            </label>
            {usaPresentacion ? (
              <>
                <p className="text-[10px] text-[var(--c-text4)] mt-1.5 mb-2.5">
                  El precio y el costo de arriba pasan a ser "por {unidadVentaTipoInput}", no por kg — revísalos si acabas de activar esto.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">¿En qué vendes las presentaciones?</label>
                    <select name="unidadVentaTipo" value={unidadVentaTipoInput} onChange={e => setUnidadVentaTipoInput(e.target.value)} className={sel}>
                      {["bolsa","paquete","botella","caja","frasco"].map(u => <option key={u} value={u}>En {u}s</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">¿Cuánto pesa cada {unidadVentaTipoInput}?</label>
                    <div className="relative">
                      <input name="unidadVentaCantidad" type="number" min="0" step="any" value={pesoPorPresentacion}
                        onChange={e => setPesoPorPresentacion(e.target.value === "" ? "" : parseFloat(e.target.value))}
                        placeholder="0" className={inp + " pr-8"} />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--c-text3)] text-xs">g</span>
                    </div>
                  </div>
                </div>
                {pesoPresNum > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
                    <div className="bg-[var(--c-card)] rounded-xl p-3 text-center border border-[var(--c-border)]">
                      <p className="text-sm font-black text-[var(--c-text)]">1 Kg = {unidadesPorKg.toFixed(1)}</p>
                      <p className="text-[9px] text-[var(--c-text4)]">{unidadVentaTipoInput}s · equivalencia</p>
                    </div>
                    {margen !== null && (
                      <>
                        <div className="bg-[var(--c-card)] rounded-xl p-3 text-center border border-[var(--c-border)]">
                          <p className="text-sm font-black text-orange-400">{formatCLP(margenPreview.costo)}</p>
                          <p className="text-[9px] text-[var(--c-text4)]">costo por {unidadVentaTipoInput}</p>
                        </div>
                        <div className={`rounded-xl p-3 text-center border ${margen.ganancia >= 0 ? "bg-emerald-500/5 border-emerald-500/20" : "bg-red-500/5 border-red-500/20"}`}>
                          <p className={`text-sm font-black ${margen.ganancia >= 0 ? "text-emerald-400" : "text-red-400"}`}>{formatCLP(margen.ganancia)}</p>
                          <p className="text-[9px] text-[var(--c-text4)]">ganancia</p>
                        </div>
                        <div className={`rounded-xl p-3 text-center border ${margen.margen >= 0 ? "bg-emerald-500/5 border-emerald-500/20" : "bg-red-500/5 border-red-500/20"}`}>
                          <p className={`text-sm font-black ${margen.margen >= 0 ? "text-emerald-400" : "text-red-400"}`}>{margen.margen.toFixed(0)}%</p>
                          <p className="text-[9px] text-[var(--c-text4)]">margen</p>
                        </div>
                      </>
                    )}
                  </div>
                )}
                {inventarioActivo && pesoPresNum > 0 && (
                  <p className="text-[11px] text-[var(--c-text4)] mt-2">
                    📦 Con el stock actual, quedan disponibles: <strong className="text-[var(--c-text2)]">{cantidadMaximaPresentaciones} {unidadVentaTipoInput}s</strong>
                  </p>
                )}
              </>
            ) : producto?.unidadVentaCantidad ? (
              <p className="text-[10px] text-[var(--c-warning)] mt-1.5">⚠️ Al guardar, el precio y el costo de arriba vuelven a ser "por kg" — revísalos.</p>
            ) : null}
          </div>
        )}

        {/* El stock real ya NO se edita acá — este campo escribía directo a
            producto.stock sin pasar por registrarMovimientoStock (lib/stock.ts),
            el único punto que deja rastro en el Kardex. Resultado: un cambio
            acá no aparecía en "Historial del producto" y, si el producto
            tenía lotes con vencimiento, "Lotes con vencimiento" quedaba
            sumando distinto al stock real. Cualquier corrección ahora pasa
            por "Ajustar stock" (botón en la ficha del producto), que sí
            pide un motivo y lo registra. */}
        {inventarioActivo && producto && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--c-border)] bg-[var(--c-card2)] px-3.5 py-2.5">
            <div>
              <p className="text-[11px] text-[var(--c-text2)] font-medium">Stock actual</p>
              <p className="text-[10px] text-[var(--c-text4)] mt-0.5">Para cambiarlo usa "Ajustar stock" en la ficha — queda el motivo registrado.</p>
            </div>
            <span className="text-sm font-bold text-[var(--c-text)] flex-shrink-0">{stockDisplayDefault !== "" ? `${stockDisplayDefault} ${labelActual}` : "—"}</span>
          </div>
        )}

        {inventarioActivo && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">Stock mínimo ({labelActual})</label>
              <input name="stockMinimo" type="number" min="0" step="any" placeholder={`5 ${labelActual}`} defaultValue={stockMinDisplayDefault} className={inp} />
            </div>
            <div>
              <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">SKU / Código</label>
              <input name="sku" placeholder="Opcional" defaultValue={producto?.sku ?? ""} className={inp} />
            </div>
            <div>
              <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">Venta mínima ({labelActual}) — opcional</label>
              <input name="ventaMinima" type="number" min="0" step="any" placeholder="Sin mínimo" defaultValue={ventaMinimaDisplayDefault} className={inp} />
            </div>
          </div>
        )}

        {inventarioActivo && (
          <div>
            <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">Código de barras (opcional)</label>
            <div className="flex gap-2">
              <input name="codigoBarras" value={codigoBarras} onChange={e => setCodigoBarras(e.target.value)} placeholder="Escanea o escribe el código..." className={`${inp} flex-1`} />
              <button type="button" onClick={() => setMostrarEscanerEdicion(true)}
                className="flex-shrink-0 w-11 h-11 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-400 flex items-center justify-center text-lg hover:bg-sky-500/20 transition-all"
                title="Escanear código de barras">
                📷
              </button>
            </div>
          </div>
        )}

        <div>
          <label className="text-[11px] text-[var(--c-text2)] font-medium mb-1 block">Descripción</label>
          <input name="descripcion" placeholder="Descripción opcional..." defaultValue={producto?.descripcion ?? ""} className={inp} />
        </div>

        <div className="flex gap-3 pt-1">
          <button type="submit" disabled={isPending}
            className="flex-1 h-10 bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-all shadow-lg shadow-sky-500/20">
            {isPending ? "Guardando..." : producto ? "Actualizar" : "+ Agregar producto"}
          </button>
          <button type="button" onClick={onClose} className="px-4 h-10 border border-[var(--c-border)] text-[var(--c-text2)] text-sm rounded-xl hover:bg-[var(--c-card2)] transition-all">
            Cancelar
          </button>
        </div>
      </form>

      {mostrarEscanerEdicion && (
        <EscanerCodigoBarras
          titulo="Escanear código de barras"
          onDetectado={codigo => { setCodigoBarras(codigo); setMostrarEscanerEdicion(false); toast.success("Código capturado") }}
          onCerrar={() => setMostrarEscanerEdicion(false)}
        />
      )}
    </div>
  )
}

const TIPO_ICONO: Record<string, string> = {
  venta: "🛒", reposicion: "📦", ajuste_manual: "✏️", correccion: "🔧",
  producto_danado: "💔", merma: "📉", consumo_interno: "🍽️", regalo: "🎁",
  devolucion: "↩️", devolucion_proveedor: "↩️", devolucion_cliente: "↩️",
  inventario_inicial: "🏁", otro: "•",
}

function HistorialStock({ productoId }: { productoId: string }) {
  const [items, setItems] = useState<any[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const [cargadoInicial, setCargadoInicial] = useState(false)

  async function cargar(reset = false) {
    setCargando(true)
    try {
      const res = await obtenerHistorialProducto(productoId, reset ? undefined : cursor ?? undefined)
      setItems(prev => reset ? res.items : [...prev, ...res.items])
      setCursor(res.siguienteCursor)
    } catch {
      toast.error("No se pudo cargar el historial")
    } finally {
      setCargando(false)
      setCargadoInicial(true)
    }
  }

  function toggle() {
    const nuevo = !abierto
    setAbierto(nuevo)
    if (nuevo && !cargadoInicial) cargar(true)
  }

  return (
    <div className="px-5 pb-5 border-t border-[var(--c-border)] pt-4">
      <button onClick={toggle} className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1.5 font-semibold">
        🧾 Historial del producto {abierto ? "▲" : "▼"}
      </button>
      {abierto && (
        <div className="mt-3">
          {cargando && items.length === 0 ? (
            <p className="text-xs text-[var(--c-text4)]">Cargando...</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-[var(--c-text4)]">Sin movimientos de inventario registrados todavía.</p>
          ) : (
            <div className="space-y-0 relative">
              {items.map((m, i) => (
                <div key={m.id} className="flex gap-3 relative pb-4 last:pb-0">
                  {i < items.length - 1 && <div className="absolute left-[15px] top-8 bottom-0 w-px bg-[var(--c-border2)]" />}
                  <div className="w-8 h-8 rounded-full bg-[var(--c-card2)] border border-[var(--c-border)] flex items-center justify-center text-xs flex-shrink-0 z-10">
                    {TIPO_ICONO[m.tipo] ?? "•"}
                  </div>
                  <div className="flex-1 min-w-0 pt-0.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-xs font-semibold text-[var(--c-text)]">
                        <span className={m.cantidad >= 0 ? "text-emerald-400" : "text-red-400"}>{m.cantidad >= 0 ? "+" : ""}{m.cantidad}</span> · {m.tipoLabel}
                      </p>
                      <p className="text-[10px] text-[var(--c-text4)]">{new Date(m.createdAt).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" })}</p>
                    </div>
                    <p className="text-[10px] text-[var(--c-text4)] mt-0.5">
                      Stock: {m.stockAnterior} → {m.stockPosterior}
                      {m.proveedorNombre && ` · ${m.proveedorNombre}`}
                      {m.costoUnitario != null && ` · ${formatCLP(m.costoUnitario)} c/u`}
                      {m.costoTotal != null && ` (${formatCLP(m.costoTotal)} total)`}
                    </p>
                    {m.observacion && <p className="text-[10px] text-[var(--c-text3)] mt-0.5 italic">"{m.observacion}"</p>}
                    {m.fechaVencimiento && m.loteVigente && (m.tipo === "reposicion" || m.tipo === "inventario_inicial") && (
                      <div className="flex items-center gap-2 mt-1.5 bg-amber-500/5 border border-amber-500/15 rounded-lg px-2.5 py-1.5">
                        <span className="text-[10px] text-[var(--c-warning)]">🗓️ Vence {new Date(m.fechaVencimiento).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {cursor && (
            <button onClick={() => cargar(false)} disabled={cargando} className="text-[11px] text-sky-400 hover:text-sky-300 mt-2 disabled:opacity-50">
              {cargando ? "Cargando..." : "Cargar más"}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function ProductoDetalle({ producto, inventarioActivo, onEdit, onClose, onDeleted }: {
  producto: Producto; inventarioActivo: boolean; onEdit: () => void; onClose: () => void; onDeleted: () => void
}) {
  const [ajustando, setAjustando] = useState(false)
  const [cantidadAjuste, setCantidadAjuste] = useState("1")
  const [motivoAjuste, setMotivoAjuste] = useState<TipoMovimientoStock>("reposicion")
  const [observacionAjuste, setObservacionAjuste] = useState("")
  const [costoAjuste, setCostoAjuste] = useState<number | "">("")
  const [fechaVencimientoAjuste, setFechaVencimientoAjuste] = useState("")
  const [avisoCosto, setAvisoCosto] = useState<AvisoCosto | null>(null)
  const [isPending, start] = useTransition()
  const margen = getMargen(producto.precio, producto.costo)

  function handleAjuste(tipo: "agregar" | "reducir") {
    const cantidadNum = parseFloat(cantidadAjuste) || 0
    if (cantidadNum <= 0) { toast.error("Ingresa una cantidad mayor a 0"); return }
    if (motivoAjuste === "otro" && !observacionAjuste.trim()) { toast.error("Describe el motivo en observación"); return }
    const unidadLabel = labelUnidad(producto.unidadMedida, producto.unidadPersonalizada)
    start(async () => {
      try {
        const resultado = await conTimeout(ajustarStock(producto.id, cantidadNum, tipo, motivoAjuste, {
          observacion: observacionAjuste || undefined,
          costoUnitario: typeof costoAjuste === "number" ? costoAjuste : undefined,
          fechaVencimiento: fechaVencimientoAjuste || undefined,
        }))
        if (!resultado.ok) { toast.error(resultado.error ?? "No se pudo ajustar el stock", { duration: 8000 }); return }
        // Un solo toast (no dos seguidos) — disparar dos toasts.* en el mismo
        // tick en que además se desmonta el panel de ajuste (setAjustando
        // abajo) le da al navegador más superficie para una condición de
        // carrera entre el commit de React y la animación de salida de
        // sonner al cerrar un toast anterior.
        const mensajeBase = tipo === "agregar" ? `+${cantidadNum} ${unidadLabel} agregado(s)` : `-${cantidadNum} ${unidadLabel} reducido(s)`
        if (resultado?.gastoRegistrado) {
          toast.success(`${mensajeBase} — Gasto registrado: ${formatCLP(resultado.gastoRegistrado)}`, { duration: 6000 })
        } else {
          toast.success(mensajeBase)
        }
        setAjustando(false)
        setObservacionAjuste("")
        setCostoAjuste("")
        setFechaVencimientoAjuste("")
        setCantidadAjuste("1")
        if (resultado?.avisoCosto) setAvisoCosto(resultado.avisoCosto)
      } catch (err) { toast.error(mensajeErrorAccion(err, "el ajuste de stock se guardó"), { duration: 8000 }) }
    })
  }

  return (
    // Vive dentro de PanelLateral (ver ProductosClient más abajo) — ya no
    // es una tarjeta suelta en el flujo de la página, así que no necesita
    // su propio fondo/borde/sombra; solo el encabezado sticky para que el
    // nombre del producto y el botón de cerrar queden siempre a la vista
    // aunque el resto de la ficha (lotes, historial) sea larga y haga
    // scroll dentro del panel.
    <div>
      <div className="sticky top-0 z-10 bg-[var(--c-card)] flex items-center justify-between px-5 py-4 border-b border-[var(--c-border)]">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-[var(--c-text)] flex items-center gap-1.5">{producto.emoji || getEmojiProducto(producto.nombre, producto.categoria)} {producto.nombre}</h3>
            <CategoriaBadge categoria={producto.categoria} />
            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${producto.activo ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-[var(--c-card2)] text-[var(--c-text3)] border-[var(--c-border)]"}`}>
              {producto.activo ? "Activo" : "Inactivo"}
            </span>
          </div>
          {producto.descripcion && <p className="text-xs text-[var(--c-text3)] mt-0.5">{producto.descripcion}</p>}
          {producto.sku && <p className="text-[10px] text-[var(--c-text4)] mt-0.5">SKU: {producto.sku}</p>}
          {producto.codigoBarras && <p className="text-[10px] text-[var(--c-text4)] mt-0.5">📷 Código: {producto.codigoBarras}</p>}
        </div>
        <button onClick={onClose} className="text-[var(--c-text3)] hover:text-[var(--c-text)] w-7 h-7 rounded-lg hover:bg-[var(--c-card2)] flex items-center justify-center text-lg">×</button>
      </div>

      {/* grid-cols-1 fijo, sin sm:grid-cols-3 — el panel mide 460px fijos
          desde el breakpoint sm en adelante (no el ancho del viewport), así
          que en tablet vertical y en PC 3 columnas quedan apretadas igual
          que en un teléfono angosto; una sola columna es la que ya se ve
          bien en celular, y acá se ve igual de bien a cualquier ancho. */}
      <div className="p-5 grid grid-cols-1 gap-5">
        {/* Info general */}
        <div>
          <h4 className="text-[10px] font-semibold text-[var(--c-text3)] uppercase tracking-wider mb-3">Información</h4>
          <div className="space-y-2.5">
            <div className="flex justify-between">
              <span className="text-xs text-[var(--c-text2)]">Precio venta</span>
              <span className="text-xs font-bold text-[var(--c-text)]">{producto.precio ? formatCLP(producto.precio) : "—"}</span>
            </div>
            {inventarioActivo && (
              <>
                <div className="flex justify-between">
                  <span className="text-xs text-[var(--c-text2)]">Costo</span>
                  <span className="text-xs font-bold text-[var(--c-text)]">{producto.costo ? formatCLP(producto.costo) : "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-[var(--c-text2)]">Margen</span>
                  <span className={`text-xs font-bold ${margen && margen.margen > 0 ? "text-emerald-400" : "text-[var(--c-text3)]"}`}>
                    {margen ? `${margen.margen.toFixed(1)}%` : "—"}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Inventario */}
        {inventarioActivo && (
          <div>
            <h4 className="text-[10px] font-semibold text-[var(--c-text3)] uppercase tracking-wider mb-3">Inventario</h4>
            <div className="space-y-2.5">
              <div className="flex justify-between">
                <span className="text-xs text-[var(--c-text2)]">Unidad de medida</span>
                <span className="text-xs font-bold text-[var(--c-text)]">{labelUnidad(producto.unidadMedida, producto.unidadPersonalizada)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[var(--c-text2)]">Forma de venta</span>
                <span className="text-xs font-bold text-[var(--c-text)] capitalize">{producto.formaVenta === "unidad" ? "Por unidad" : producto.formaVenta === "peso" ? "Por peso" : "Por volumen"}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-[var(--c-text2)]">Stock actual</span>
                <StockBadge stock={producto.stock} stockMinimo={producto.stockMinimo} formaVenta={producto.formaVenta} unidadMedida={producto.unidadMedida} unidadPersonalizada={producto.unidadPersonalizada} />
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[var(--c-text2)]">Stock mínimo</span>
                <span className="text-xs font-bold text-[var(--c-text)]">{producto.stockMinimo !== null ? formatearStock(producto.stockMinimo, producto.formaVenta, producto.unidadMedida, producto.unidadPersonalizada) : "—"}</span>
              </div>
              {producto.stock !== null && (
                <div className="pt-1">
                  <div className="h-1.5 bg-[var(--c-card2)] rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${
                      getStockStatus(producto.stock, producto.stockMinimo) === "ok" ? "bg-emerald-500" :
                      getStockStatus(producto.stock, producto.stockMinimo) === "bajo" ? "bg-amber-500" : "bg-red-500"
                    }`} style={{ width: `${Math.min(100, producto.stockMinimo ? (producto.stock / (producto.stockMinimo * 3)) * 100 : 50)}%` }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Rendimiento */}
        <div>
          <h4 className="text-[10px] font-semibold text-[var(--c-text3)] uppercase tracking-wider mb-3">Rendimiento</h4>
          <div className="space-y-2.5">
            <div className="flex justify-between">
              <span className="text-xs text-[var(--c-text2)]">Vendidos (total)</span>
              <span className="text-xs font-bold text-[var(--c-text)]">{formatearStock(producto.unidadesVendidas, producto.formaVenta, producto.unidadMedida, producto.unidadPersonalizada)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-xs text-[var(--c-text2)]">Ingresos generados</span>
              <span className="text-xs font-bold text-emerald-400">{formatCLP(producto.ingresosTotal)}</span>
            </div>
            {inventarioActivo && (
              <div className="flex justify-between">
                <span className="text-xs text-[var(--c-text2)]">Utilidad generada</span>
                <span className="text-xs font-bold text-sky-400">{formatCLP(producto.utilidadTotal)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Ajuste de stock */}
      {inventarioActivo && producto.stock !== null && (
        <div className="px-5 pb-4">
          {!ajustando ? (
            <button onClick={() => setAjustando(true)} className="text-xs text-sky-400 hover:text-sky-300 border border-sky-500/20 hover:border-sky-500/40 px-3 py-1.5 rounded-lg transition-all">
              Ajustar stock
            </button>
          ) : (
            <div className="bg-[var(--c-card2)] border border-[var(--c-border)] rounded-xl p-3 space-y-2.5">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs text-[var(--c-text2)]">Cantidad ({labelUnidad(producto.unidadMedida, producto.unidadPersonalizada)}):</span>
                <input type="number" min="0" step={producto.formaVenta === "unidad" ? "1" : "any"} value={cantidadAjuste} onChange={e => setCantidadAjuste(e.target.value)}
                  className="w-24 bg-[var(--c-input)] border border-[var(--c-border)] rounded-lg px-2 h-7 text-sm text-[var(--c-text)] outline-none focus:border-sky-500" />
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-[var(--c-text2)]">Motivo:</span>
                <select value={motivoAjuste} onChange={e => setMotivoAjuste(e.target.value as TipoMovimientoStock)}
                  className="bg-[var(--c-input)] border border-[var(--c-border)] rounded-lg px-2 h-7 text-xs text-[var(--c-text)] outline-none focus:border-sky-500">
                  {MOTIVOS_AJUSTE.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              {/* Estos motivos registran un Gasto automático al costo del
                  producto (ver ajustarStock) — se avisa el monto estimado
                  ANTES de confirmar, para que nunca sea una sorpresa. */}
              {MOTIVOS_PERDIDA_RECONOCIDA.includes(motivoAjuste) && (
                producto.costo ? (
                  <p className="text-[11px] text-[var(--c-warning)] bg-amber-500/8 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                    💸 Esto registrará un gasto de ~{formatCLP(estimarGastoPerdida(cantidadAjuste, producto))} (al costo del producto)
                  </p>
                ) : (
                  <p className="text-[11px] text-[var(--c-text4)] italic">Este producto no tiene costo cargado — no se registrará ningún gasto automático.</p>
                )
              )}
              {motivoAjuste === "reposicion" && (
                <div className="flex items-center gap-2 flex-wrap">
                  {producto.unidadVentaCantidad ? (
                    <span className="text-[11px] text-[var(--c-text4)] italic">Se vende por presentación — el costo no se recalcula acá, edítalo desde "Editar"</span>
                  ) : (
                    <>
                      <span className="text-xs text-[var(--c-text2)]">Costo unitario (opcional):</span>
                      <input type="number" min="0" value={costoAjuste} onChange={e => setCostoAjuste(e.target.value === "" ? "" : parseFloat(e.target.value))}
                        className="w-24 bg-[var(--c-input)] border border-[var(--c-border)] rounded-lg px-2 h-7 text-xs text-[var(--c-text)] outline-none focus:border-sky-500" />
                    </>
                  )}
                  <span className="text-xs text-[var(--c-text2)]">🗓️ Vence (opcional):</span>
                  <CampoFecha value={fechaVencimientoAjuste} onChange={e => setFechaVencimientoAjuste(e.target.value)}
                    className="bg-[var(--c-input)] border border-[var(--c-border)] rounded-lg px-2 h-7 text-xs text-[var(--c-text)] outline-none focus:border-sky-500" />
                </div>
              )}
              {motivoAjuste === "otro" && (
                <input value={observacionAjuste} onChange={e => setObservacionAjuste(e.target.value)} placeholder="Describe el motivo..."
                  className="w-full bg-[var(--c-input)] border border-[var(--c-border)] rounded-lg px-2 h-7 text-xs text-[var(--c-text)] outline-none focus:border-sky-500 placeholder:text-[var(--c-text4)]" />
              )}
              <div className="flex items-center gap-2">
                {(DIRECCION_MOTIVO_AJUSTE[motivoAjuste]?.agregar ?? true) && (
                  <button disabled={isPending} onClick={() => handleAjuste("agregar")} className="text-xs px-3 py-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg hover:bg-emerald-500/20 transition-all">+ Agregar</button>
                )}
                {(DIRECCION_MOTIVO_AJUSTE[motivoAjuste]?.reducir ?? true) && (
                  <button disabled={isPending} onClick={() => handleAjuste("reducir")} className="text-xs px-3 py-1.5 bg-red-500/10 text-red-400 border border-red-500/20 rounded-lg hover:bg-red-500/20 transition-all">− Reducir</button>
                )}
                <button onClick={() => setAjustando(false)} className="text-xs text-[var(--c-text3)] hover:text-[var(--c-text)] ml-auto">Cancelar</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Lotes con vencimiento — solo se muestra si el producto tiene alguno */}
      {inventarioActivo && producto.stock !== null && (
        <LotesProducto productoId={producto.id} labelUnidad={labelUnidad(producto.unidadMedida, producto.unidadPersonalizada)} />
      )}

      {/* Historial de movimientos de stock */}
      {inventarioActivo && producto.stock !== null && (
        <HistorialStock productoId={producto.id} />
      )}

      {/* Acciones */}
      <div className="px-5 pb-5 flex gap-2 flex-wrap border-t border-[var(--c-border)] pt-4">
        <button onClick={onEdit} className="text-xs px-3 py-2 bg-[var(--c-card2)] hover:bg-sky-500/10 text-[var(--c-text2)] hover:text-sky-400 border border-[var(--c-border)] hover:border-sky-500/20 rounded-xl transition-all">✏️ Editar</button>
        <ToggleActivoBtn producto={producto} />
        <EliminarProductoBtn producto={producto} onDeleted={onDeleted} />
      </div>

      {avisoCosto && (
        <AvisoCambioCostoModal aviso={avisoCosto} onCerrar={() => setAvisoCosto(null)} />
      )}
    </div>
  )
}

function ToggleActivoBtn({ producto }: { producto: Producto }) {
  const [isPending, start] = useTransition()
  function handle() {
    start(async () => {
      try {
        const resultado = await toggleProducto(producto.id, !producto.activo)
        if (!resultado.ok) { toast.error(resultado.error ?? "Error"); return }
        toast.success(producto.activo ? "Producto desactivado" : "Producto activado")
      } catch (err: any) { toast.error(err?.message ?? "Error") }
    })
  }
  return (
    <button onClick={handle} disabled={isPending}
      className={`text-xs px-3 py-2 border rounded-xl transition-all disabled:opacity-60 ${
        producto.activo ? "bg-red-500/5 hover:bg-red-500/10 text-red-400 border-red-500/20" : "bg-emerald-500/5 hover:bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
      }`}>
      {producto.activo ? "⏸ Desactivar" : "▶ Activar"}
    </button>
  )
}

function EliminarProductoBtn({ producto, onDeleted }: { producto: Producto; onDeleted: () => void }) {
  const [isPending, start] = useTransition()
  const [confirmando, setConfirmando] = useState(false)
  // Portal a document.body: sin esto, position:fixed queda atrapado dentro
  // de cualquier ancestro con transform (como las animaciones de entrada
  // de las tarjetas) en vez de cubrir toda la pantalla — se veía achicado
  // y mal centrado. montado evita el mismatch de SSR (document no existe
  // en el servidor) — mismo patrón ya usado en clientes-client.tsx.
  const [montado, setMontado] = useState(false)
  useEffect(() => { setMontado(true) }, [])

  function handleEliminar() {
    start(async () => {
      try {
        const resultado = await eliminarProducto(producto.id)
        if (!resultado.ok) { toast.error(resultado.error ?? "No se pudo eliminar"); return }
        toast.success("Producto eliminado permanentemente")
        onDeleted()
      } catch (err: any) { toast.error(err?.message ?? "No se pudo eliminar") }
    })
  }

  return (
    <>
      <button onClick={() => setConfirmando(true)}
        className="text-xs px-3 py-2 bg-[var(--c-card2)] hover:bg-red-500/10 text-[var(--c-text3)] hover:text-red-400 border border-[var(--c-border)] hover:border-red-500/20 rounded-xl transition-all">
        🗑️ Eliminar
      </button>

      {confirmando && montado && createPortal(
        <div className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center p-4" onClick={() => !isPending && setConfirmando(false)}>
          <div className="bg-[var(--c-card)] border border-red-500/20 rounded-2xl p-5 max-w-sm w-full" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xl">⚠️</span>
              <p className="text-sm font-bold text-[var(--c-text)]">Eliminar "{producto.nombre}"</p>
            </div>
            <p className="text-xs text-[var(--c-text2)] mb-2">
              Esto elimina el producto de forma <strong className="text-red-400">permanente</strong> — no se puede deshacer. No va a quedar ningún dato guardado de su ficha (nombre, código, stock, historial de inventario).
            </p>
            <p className="text-xs text-[var(--c-text2)] mb-4">
              Las ventas y movimientos que ya registraste con este producto <strong className="text-emerald-400">no se borran</strong> — siguen apareciendo en Movimientos y Reportes, solo que sin el vínculo directo al producto.
            </p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmando(false)} disabled={isPending}
                className="flex-1 h-10 border border-[var(--c-border)] text-[var(--c-text2)] text-sm rounded-xl hover:bg-[var(--c-card2)] transition-all disabled:opacity-50">
                Cancelar
              </button>
              <button onClick={handleEliminar} disabled={isPending}
                className="flex-1 h-10 bg-red-500 hover:bg-red-400 text-white text-sm font-bold rounded-xl transition-all disabled:opacity-50">
                {isPending ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}

export function ProductosClient({ productosData, customCategorias = [], customUnidades = [], lotesCargaAbiertosCount = 0, itemsEnLotesAbiertos = 0 }: { productosData: Producto[]; customCategorias?: string[]; customUnidades?: string[]; lotesCargaAbiertosCount?: number; itemsEnLotesAbiertos?: number }) {
  const router = useRouter()
  const [inventarioActivo, setInventarioActivo] = useState(() => {
    // localStorage puede lanzar (no solo estar ausente) en navegación
    // privada estricta o en un WebView con el almacenamiento bloqueado —
    // sin el try/catch, eso rompía el render completo de Productos.
    try {
      if (typeof window !== "undefined") return localStorage.getItem("nelyx_inventario") === "1"
    } catch {}
    return false
  })
  const [productos, setProductos] = useState(productosData)
  useEffect(() => {
    // useState(productosData) solo toma el valor inicial al montar — sin
    // esto, cuando router.refresh() trae productosData actualizado del
    // servidor (tras crear/editar un producto), el estado local se queda
    // con la lista vieja y el producto nuevo no aparece hasta recargar la
    // página entera.
    setProductos(productosData)
  }, [productosData])
  const [searchQuery, setSearchQuery] = useState("")
  const [filtro, setFiltro] = useState("activos")
  const [categoriaFiltro, setCategoriaFiltro] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingProducto, setEditingProducto] = useState<Producto | null>(null)

  const selectedProducto = useMemo(() => productos.find(p => p.id === selectedId) ?? null, [productos, selectedId])

  function toggleInventario() {
    const nuevo = !inventarioActivo
    setInventarioActivo(nuevo)
    try { if (typeof window !== "undefined") localStorage.setItem("nelyx_inventario", nuevo ? "1" : "0") } catch {}
  }

  const productosFiltrados = useMemo(() => {
    let list = [...productos]
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      list = list.filter(p => p.nombre.toLowerCase().includes(q) || p.categoria?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q))
    }
    if (categoriaFiltro) list = list.filter(p => p.categoria === categoriaFiltro)
    switch (filtro) {
      case "activos":    list = list.filter(p => p.activo); break
      case "inactivos":  list = list.filter(p => !p.activo); break
      case "agotados":   list = list.filter(p => p.stock === 0); break
      case "stock_bajo": list = list.filter(p => p.stock !== null && p.stock > 0 && p.stockMinimo !== null && p.stock <= p.stockMinimo); break
      case "por_vencer": list = list.filter(p => p.proximoVencimiento !== null).sort((a,b) => a.proximoVencimiento!.diasRestantes - b.proximoVencimiento!.diasRestantes); break
      case "mas_vendidos": list = list.filter(p => p.ventasCount > 0).sort((a,b) => b.ventasCount - a.ventasCount); break
    }
    return list
  }, [productos, searchQuery, filtro, categoriaFiltro])

  // Stats
  const stats = useMemo(() => {
    const activos = productos.filter(p => p.activo)
    const conInventario = activos.filter(p => p.stock !== null)
    // Si el producto se vende en presentación fija (bolsas, botellas...), el
    // costo/precio guardado es "por presentación" — hay que dividir el
    // stock (siempre en gramos/ml internos) por el tamaño de esa
    // presentación para saber cuántas hay, en vez de convertir por
    // unidadMedida (la unidad de COMPRA, sin relación con el precio por bolsa).
    const valorInventario = conInventario.reduce((a, p) => {
      const costoOPrecio = p.costo ?? p.precio ?? 0
      const cantidadParaValorizar = p.unidadVentaCantidad ? (p.stock ?? 0) / p.unidadVentaCantidad : deInterno(p.stock ?? 0, p.unidadMedida)
      return a + cantidadParaValorizar * costoOPrecio
    }, 0)
    const stockBajo = conInventario.filter(p => p.stockMinimo && p.stock! <= p.stockMinimo).length
    const agotados = conInventario.filter(p => p.stock === 0).length
    const masVendido = [...productos].filter(p => p.ventasCount > 0).sort((a,b) => b.ventasCount - a.ventasCount)[0] ?? null
    return { total: activos.length, valorInventario, stockBajo, agotados, masVendido }
  }, [productos])

  function handleFormSuccess() {
    // router.refresh() revalida los datos del servidor sin destruir el
    // DOM completo — a diferencia de window.location.reload(), nunca
    // arriesga perder la clase de tema (claro/oscuro) ya aplicada.
    router.refresh()
  }

  const FILTROS = [
    { key: "todos", label: "Todos" },
    { key: "activos", label: "Activos" },
    { key: "inactivos", label: "Inactivos" },
    ...(inventarioActivo ? [
      { key: "agotados", label: "Agotados" },
      { key: "stock_bajo", label: "Stock bajo" },
      { key: "por_vencer", label: "Por vencer" },
    ] : []),
    { key: "mas_vendidos", label: "Más vendidos" },
  ]

  const categorias = useMemo(() => {
    const cats = new Set<string>()
    productos.forEach(p => { if (p.categoria) cats.add(p.categoria) })
    return Array.from(cats).sort()
  }, [productos])

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--c-text)] tracking-tight">Productos</h1>
          <p className="text-sm text-[var(--c-text3)] mt-0.5">Gestiona tu catálogo y controla tu inventario</p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:items-center sm:flex-wrap gap-2">
          <Link href="/dashboard/productos/escanear-nuevos"
            className="flex items-center justify-center gap-1.5 sm:gap-2 h-10 px-2 sm:px-4 border border-[var(--c-border)] text-[var(--c-text2)] hover:bg-[var(--c-card2)] text-xs sm:text-sm font-semibold rounded-xl transition-all whitespace-nowrap overflow-hidden">
            <span>📷</span><span className="truncate">Escanear <span className="hidden sm:inline">productos </span>nuevos</span>
          </Link>
          <Link href="/dashboard/productos/importar"
            className="flex items-center justify-center gap-1.5 sm:gap-2 h-10 px-2 sm:px-4 border border-[var(--c-border)] text-[var(--c-text2)] hover:bg-[var(--c-card2)] text-xs sm:text-sm font-semibold rounded-xl transition-all whitespace-nowrap overflow-hidden">
            <span>📥</span><span className="truncate">Importa<span className="hidden sm:inline">ción masiva</span><span className="sm:hidden">r</span></span>
          </Link>
          <Link href="/dashboard/productos/reponer"
            className="flex items-center justify-center gap-1.5 sm:gap-2 h-10 px-2 sm:px-4 border border-[var(--c-border)] text-[var(--c-text2)] hover:bg-[var(--c-card2)] text-xs sm:text-sm font-semibold rounded-xl transition-all whitespace-nowrap overflow-hidden">
            <span>📦</span><span className="truncate">Actualizar inventario</span>
          </Link>
          <button onClick={() => { setShowForm(true); setEditingProducto(null) }}
            className="flex items-center justify-center gap-2 h-10 px-5 bg-sky-500 hover:bg-sky-400 text-white text-sm font-bold rounded-xl transition-all shadow-lg shadow-sky-500/20 whitespace-nowrap">
            + Agregar producto
          </button>
        </div>
      </div>

      {/* Lo escaneado en un lote de carga colaborativa ya está guardado en
          el servidor desde el primer escaneo (nunca se pierde si se
          bloquea el celular o se cierra la pestaña) — este aviso es solo
          para que no se olvide de volver a entrar y terminarlo. */}
      {lotesCargaAbiertosCount > 0 && (
        <Link href="/dashboard/productos/escanear-nuevos"
          className="flex items-center justify-between gap-3 bg-amber-500/8 border border-amber-500/20 rounded-xl px-4 py-3 hover:bg-amber-500/12 transition-colors">
          <p className="text-xs sm:text-sm text-[var(--c-warning)]">
            📋 Tienes {lotesCargaAbiertosCount === 1 ? "un lote" : `${lotesCargaAbiertosCount} lotes`} de carga colaborativa sin terminar
            {itemsEnLotesAbiertos > 0 && ` (${itemsEnLotesAbiertos} producto${itemsEnLotesAbiertos === 1 ? "" : "s"} pendiente${itemsEnLotesAbiertos === 1 ? "" : "s"})`}
          </p>
          <span className="text-xs sm:text-sm font-semibold text-[var(--c-warning)] whitespace-nowrap">Continuar →</span>
        </Link>
      )}

      {/* Inventario toggle */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1 bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl px-5 py-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span className={`w-2 h-2 rounded-full ${inventarioActivo ? "bg-emerald-400" : "bg-[#2D3F55]"}`} />
              <p className="text-sm font-semibold text-[var(--c-text)]">Control de inventario</p>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium border ${inventarioActivo ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-[var(--c-card2)] text-[var(--c-text3)] border-[var(--c-border)]"}`}>
                {inventarioActivo ? "Activado" : "Desactivado"}
              </span>
            </div>
            <p className="text-xs text-[var(--c-text3)]">
              {inventarioActivo ? "Llevas control de stock, costos y utilidades." : "Modo simple activado — solo nombre, precio y ventas."}
            </p>
          </div>
          <button onClick={toggleInventario}
            className={`relative w-11 h-6 rounded-full transition-colors flex-shrink-0 ${inventarioActivo ? "bg-sky-500" : "bg-[#1E2D45]"}`}>
            {/* "left-5.5" no es una clase real de Tailwind (el espaciado
                no llega a 5.5) — quedaba silenciosamente ignorada, así que
                el círculo casi no se movía al activar. Con translate-x
                fijo desde la misma posición base (left-0.5) el recorrido
                es siempre el mismo y anima suave en cualquier dispositivo. */}
            <div className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${inventarioActivo ? "translate-x-5" : "translate-x-0"}`} />
          </button>
        </div>

        {!inventarioActivo && (
          <div className="sm:w-64 bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl px-5 py-4">
            <p className="text-xs font-semibold text-[var(--c-text)] mb-1">¿No necesitas inventario?</p>
            <p className="text-[11px] text-[var(--c-text3)]">El modo simple registra ventas por producto sin controlar stock ni costos. Ideal para feriantes y ventas rápidas.</p>
          </div>
        )}
      </div>

      {/* Stats cards */}
      <div className={`grid gap-3 ${inventarioActivo ? "grid-cols-2 sm:grid-cols-5" : "grid-cols-2 sm:grid-cols-3"}`}>
        <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-4 card-hover">
          <p className="text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider mb-2">Total productos</p>
          <p className="text-2xl font-bold text-[var(--c-text)]">{stats.total}</p>
          <p className="text-[11px] text-[var(--c-text3)] mt-1">Activos en catálogo</p>
        </div>
        {inventarioActivo && (
          <>
            <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-4 card-hover">
              <p className="text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider mb-2">Valor inventario</p>
              <p className="text-xl font-bold text-emerald-400">{formatCLP(stats.valorInventario)}</p>
              <p className="text-[11px] text-[var(--c-text3)] mt-1">Costo total de stock</p>
            </div>
            <div className="bg-[var(--c-card)] border border-amber-500/15 rounded-2xl p-4 card-hover">
              <p className="text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider mb-2">Bajos en stock</p>
              <p className="text-2xl font-bold text-[var(--c-warning)]">{stats.stockBajo}</p>
              <p className="text-[11px] text-[var(--c-text3)] mt-1">Con stock bajo</p>
            </div>
            <div className="bg-[var(--c-card)] border border-red-500/15 rounded-2xl p-4 card-hover">
              <p className="text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider mb-2">Sin stock</p>
              <p className="text-2xl font-bold text-red-400">{stats.agotados}</p>
              <p className="text-[11px] text-[var(--c-text3)] mt-1">Agotados</p>
            </div>
          </>
        )}
        <div className="bg-[var(--c-card)] border border-violet-500/15 rounded-2xl p-4 card-hover">
          <p className="text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider mb-2">Más vendido</p>
          <p className="text-sm font-bold text-violet-400 truncate">{stats.masVendido?.nombre ?? "—"}</p>
          <p className="text-[11px] text-[var(--c-text3)] mt-1">{stats.masVendido ? `${stats.masVendido.ventasCount} ventas` : "Sin ventas"}</p>
        </div>
      </div>

      {/* Form */}
      {showForm && !editingProducto && (
        <ProductoWizard
          dbCategorias={customCategorias}
          onClose={() => setShowForm(false)}
          onSuccess={handleFormSuccess}
        />
      )}
      {editingProducto && (
        <FormProducto
          // Igual que en ProductoDetalle: se edita según lo que el
          // producto REALMENTE es, no según el interruptor de la página —
          // de lo contrario, con el interruptor apagado (su valor por
          // defecto), este formulario ocultaba los campos de stock,
          // costo, unidad de medida y código de barras, y al guardar los
          // dejaba en null/valores por defecto aunque el producto sí
          // llevara inventario real.
          inventarioActivo={editingProducto.controlaInventario}
          producto={editingProducto}
          dbCategorias={customCategorias}
          dbUnidades={customUnidades}
          onClose={() => { setShowForm(false); setEditingProducto(null) }}
          onSuccess={handleFormSuccess}
        />
      )}

      {/* Search + Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--c-text3)] text-sm">🔍</span>
          <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            placeholder="Buscar producto, categoría, SKU..."
            className="w-full bg-[var(--c-card)] border border-[var(--c-border)] rounded-xl pl-9 pr-4 h-10 text-sm text-[var(--c-text)] placeholder:text-[var(--c-text4)] outline-none focus:border-sky-500 transition-colors" />
        </div>
        {categorias.length > 0 && (
          <select value={categoriaFiltro} onChange={e => setCategoriaFiltro(e.target.value)}
            className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-xl px-3 h-10 text-sm text-[var(--c-text2)] outline-none focus:border-sky-500 transition-colors">
            <option value="">Todas las categorías</option>
            {categorias.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        <div className="flex gap-1.5 flex-wrap">
          {FILTROS.map(f => (
            <button key={f.key} onClick={() => setFiltro(f.key)}
              className={`text-xs px-3 py-2 rounded-xl border font-medium transition-all ${filtro === f.key ? "bg-sky-500/10 text-sky-400 border-sky-500/20" : "bg-[var(--c-card)] text-[var(--c-text2)] border-[var(--c-border)] hover:border-sky-500/20 hover:text-[var(--c-text)]"}`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ficha del producto — panel lateral, no incrustada en el flujo de
          la página (ver nota en PanelLateral: antes quedaba fija arriba
          de la tabla, lejos de donde se hacía click si el producto
          elegido estaba más abajo en la lista). */}
      <PanelLateral abierto={!!selectedProducto && !editingProducto} onClose={() => setSelectedId(null)}>
        {selectedProducto && (
          <ProductoDetalle
            // key remonta la ficha al cambiar de producto — sin esto, el
            // formulario de "Ajustar stock" (cantidad, motivo, costo, etc.)
            // quedaba pegado al producto anterior: tipear una cantidad sin
            // enviar y seleccionar otro producto dejaba ese valor viejo
            // cargado en el ajuste del producto nuevo.
            key={selectedProducto.id}
            producto={selectedProducto}
            // La propia ficha del producto manda, no el interruptor de la
            // página — antes, un producto que SÍ controla inventario perdía
            // su sección de stock/Kardex/lotes en la ficha (y peor, sus
            // campos en el formulario de edición) con solo tener el
            // interruptor "Control de inventario" de la página en apagado
            // (el valor por defecto en cualquier sesión nueva).
            inventarioActivo={selectedProducto.controlaInventario}
            onEdit={() => { setEditingProducto(selectedProducto); setShowForm(false) }}
            onClose={() => setSelectedId(null)}
            onDeleted={() => setSelectedId(null)}
          />
        )}
      </PanelLateral>

      {/* Tabla de productos */}
      <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl overflow-hidden">
        {productosFiltrados.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">📦</p>
            <p className="text-sm text-[var(--c-text3)] font-medium">
              {searchQuery || productos.length > 0 ? "No hay productos con ese filtro" : "Sin productos aún"}
            </p>
            {!searchQuery && productos.length === 0 && (
              <button onClick={() => setShowForm(true)} className="mt-3 text-xs text-sky-400 hover:text-sky-300">
                + Agrega tu primer producto
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--c-border)]">
                  <th className="text-left text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider px-5 py-3">Producto</th>
                  <th className="text-left text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider px-3 py-3 hidden sm:table-cell">Categoría</th>
                  {inventarioActivo && (
                    <th className="text-center text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider px-3 py-3 hidden md:table-cell">Vencimiento</th>
                  )}
                  <th className="text-right text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider px-3 py-3">Precio venta</th>
                  {/* Costo/Stock/Vendidos/Utilidad se esconden mientras hay
                      un producto seleccionado — el panel lateral que se
                      abre a la derecha ya muestra esos mismos datos
                      completos, así que no se pierde nada, solo se le da
                      más aire al panel en vez de competir por ancho con
                      columnas que en ese momento son redundantes.
                      Categoría y Vencimiento NO entran en esta regla: se
                      quedan siempre visibles (a pedido explícito), con su
                      mismo criterio responsive de antes. */}
                  {inventarioActivo && !selectedProducto && <>
                    <th className="text-right text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider px-3 py-3 hidden md:table-cell">Costo</th>
                    <th className="text-center text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider px-3 py-3 hidden lg:table-cell">Stock</th>
                  </>}
                  {!selectedProducto && (
                    <th className="text-right text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider px-3 py-3 hidden sm:table-cell">Vendidos</th>
                  )}
                  {inventarioActivo && !selectedProducto && (
                    <th className="text-right text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider px-3 py-3 hidden lg:table-cell">Utilidad</th>
                  )}
                  <th className="text-center text-[10px] text-[var(--c-text3)] font-semibold uppercase tracking-wider px-3 py-3">Estado</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--c-border2)]">
                {productosFiltrados.map(p => {
                  const margen = getMargen(p.precio, p.costo)
                  const isSelected = selectedId === p.id
                  return (
                    <tr key={p.id}
                      onClick={() => setSelectedId(isSelected ? null : p.id)}
                      className={`cursor-pointer transition-all ${isSelected ? "bg-sky-500/5" : "hover:bg-[var(--c-card2)]"}`}>
                      <td className="px-5 py-3.5">
                        <div>
                          <p className="text-sm font-semibold text-[var(--c-text)] flex items-center gap-1.5">{p.emoji || getEmojiProducto(p.nombre, p.categoria)} {p.nombre}</p>
                          {p.descripcion && <p className="text-[11px] text-[var(--c-text3)] truncate max-w-[160px]">{p.descripcion}</p>}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 hidden sm:table-cell">
                        <CategoriaBadge categoria={p.categoria} />
                      </td>
                      {inventarioActivo && (
                        <td className="px-3 py-3.5 text-center hidden md:table-cell">
                          <VencimientoBadge proximoVencimiento={p.proximoVencimiento} />
                        </td>
                      )}
                      <td className="px-3 py-3.5 text-right">
                        <span className="text-sm font-semibold text-[var(--c-text)]">{p.precio ? formatCLP(p.precio) : "—"}</span>
                      </td>
                      {inventarioActivo && !selectedProducto && <>
                        <td className="px-3 py-3.5 text-right hidden md:table-cell">
                          <span className="text-sm text-[var(--c-text2)]">{p.costo ? formatCLP(p.costo) : "—"}</span>
                        </td>
                        <td className="px-3 py-3.5 text-center hidden lg:table-cell">
                          <StockBadge stock={p.stock} stockMinimo={p.stockMinimo} formaVenta={p.formaVenta} unidadMedida={p.unidadMedida} unidadPersonalizada={p.unidadPersonalizada} />
                        </td>
                      </>}
                      {!selectedProducto && (
                        <td className="px-3 py-3.5 text-right hidden sm:table-cell">
                          <span className="text-sm text-[var(--c-text2)]">{formatearStock(p.unidadesVendidas, p.formaVenta, p.unidadMedida, p.unidadPersonalizada)}</span>
                        </td>
                      )}
                      {inventarioActivo && !selectedProducto && (
                        <td className="px-3 py-3.5 text-right hidden lg:table-cell">
                          {margen ? (
                            <div>
                              <p className="text-sm font-semibold text-emerald-400">{formatCLP(margen.ganancia)}</p>
                              <p className="text-[10px] text-[var(--c-text3)]">{margen.margen.toFixed(1)}%</p>
                            </div>
                          ) : <span className="text-[var(--c-text4)]">—</span>}
                        </td>
                      )}
                      <td className="px-3 py-3.5 text-center">
                        <span className={`text-[10px] px-2 py-1 rounded-full border font-medium ${p.activo ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-[var(--c-card2)] text-[var(--c-text3)] border-[var(--c-border)]"}`}>
                          {p.activo ? "Activo" : "Inactivo"}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        {/* "›" (ver ficha) / "✕" (cerrarla) — ya no "▲"/"▼":
                            esos implicaban que el detalle se expandía
                            debajo de esta fila, que dejó de ser cierto
                            ahora que vive en el panel lateral. */}
                        <button onClick={e => { e.stopPropagation(); setSelectedId(isSelected ? null : p.id) }}
                          title={isSelected ? "Cerrar ficha" : "Ver ficha"}
                          className={`transition-colors text-sm ${isSelected ? "text-sky-400" : "text-[var(--c-text3)] hover:text-sky-400"}`}>
                          {isSelected ? "✕" : "›"}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Info modo inventario */}
      {inventarioActivo && (
        <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-[var(--c-text)] mb-4">Funcionalidades del modo inventario</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { icon: "📦", titulo: "Control de stock", desc: "Monitorea tu inventario en tiempo real" },
              { icon: "💰", titulo: "Costos y utilidad", desc: "Calcula ganancias automáticamente" },
              { icon: "🔔", titulo: "Alertas inteligentes", desc: "Recibe alertas de stock bajo o agotado" },
              { icon: "📊", titulo: "Historial detallado", desc: "Revisa el rendimiento de cada producto" },
            ].map(f => (
              <div key={f.titulo} className="text-center p-3 bg-[var(--c-card2)] rounded-xl border border-[var(--c-border)]">
                <span className="text-2xl block mb-2">{f.icon}</span>
                <p className="text-xs font-semibold text-[var(--c-text)] mb-1">{f.titulo}</p>
                <p className="text-[10px] text-[var(--c-text3)]">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
