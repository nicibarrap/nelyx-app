"use client"
import { useState, useMemo } from "react"
import { formatCLP } from "@/lib/utils"
import { PRODUCTOS_DEMO, CLIENTES_DEMO, type ProductoDemo, type ClienteDemo } from "../datos-demo"
import { useAvisoDemo } from "../aviso-demo"
import { getAvatarColor, getIniciales } from "../avatar-cliente"

type ItemCarrito = { producto: ProductoDemo; cantidad: number }

const METODOS_PAGO = [
  { value: "efectivo", label: "Efectivo", icon: "💵" },
  { value: "tarjeta", label: "Tarjeta", icon: "💳" },
  { value: "transferencia", label: "Transferencia", icon: "🏛️" },
]

const TECLAS = ["7", "8", "9", "4", "5", "6", "1", "2", "3"]

export function VentaDemoClient() {
  const [carrito, setCarrito] = useState<ItemCarrito[]>([])
  const [montoLibre, setMontoLibre] = useState("")
  const [metodo, setMetodo] = useState("efectivo")
  const [clienteId, setClienteId] = useState<string | null>(null)
  const [busquedaCliente, setBusquedaCliente] = useState("")
  const [mostrarDropdownCliente, setMostrarDropdownCliente] = useState(false)
  const [busquedaProducto, setBusquedaProducto] = useState("")
  const [mostrarDropdownProducto, setMostrarDropdownProducto] = useState(false)
  const mostrarAviso = useAvisoDemo()

  const totalCarrito = useMemo(() => carrito.reduce((s, i) => s + i.producto.precio * i.cantidad, 0), [carrito])
  const total = carrito.length > 0 ? totalCarrito : Number(montoLibre || 0)
  const clienteSeleccionado = CLIENTES_DEMO.find((c) => c.id === clienteId) ?? null
  const clientesFiltrados = CLIENTES_DEMO.filter((c) => c.nombre.toLowerCase().includes(busquedaCliente.toLowerCase()))
  const productosFiltrados = PRODUCTOS_DEMO.filter((p) => p.nombre.toLowerCase().includes(busquedaProducto.toLowerCase()))

  function agregarProducto(producto: ProductoDemo) {
    setCarrito((prev) => {
      const existe = prev.find((i) => i.producto.id === producto.id)
      if (existe) return prev.map((i) => (i.producto.id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i))
      return [...prev, { producto, cantidad: 1 }]
    })
    setMostrarDropdownProducto(false)
    setBusquedaProducto("")
  }

  function ajustarCantidad(productoId: string, delta: number) {
    setCarrito((prev) =>
      prev
        .map((i) => (i.producto.id === productoId ? { ...i, cantidad: i.cantidad + delta } : i))
        .filter((i) => i.cantidad > 0)
    )
  }

  function quitar(productoId: string) {
    setCarrito((prev) => prev.filter((i) => i.producto.id !== productoId))
  }

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Productos — buscador + (calculadora si el carrito está vacío, o la lista si no) + total */}
      <div className="lg:col-span-2 rounded-2xl border p-4" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
        <p className="text-sm font-semibold mb-2.5 flex items-center gap-1.5" style={{ color: "var(--c-text)" }}>🛍️ Productos</p>

        <div className="relative mb-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--c-text4)" }}>🔍</span>
              <input
                value={busquedaProducto}
                onChange={(e) => { setBusquedaProducto(e.target.value); setMostrarDropdownProducto(true) }}
                onFocus={() => setMostrarDropdownProducto(true)}
                placeholder="Buscar producto por nombre, SKU o código..."
                className="w-full h-11 pl-9 pr-3 rounded-xl border text-sm outline-none focus:border-sky-500"
                style={{ background: "var(--c-input)", borderColor: "var(--c-border)", color: "var(--c-text)" }}
              />
            </div>
            <button
              type="button"
              onClick={() => mostrarAviso("La cámara no está disponible en la demo — en tu cuenta real puedes escanear el código de barras.")}
              className="shrink-0 w-11 h-11 rounded-xl flex items-center justify-center text-lg"
              style={{ background: "var(--c-primary-muted)", border: "1px solid var(--c-border)", color: "var(--c-primary)" }}
              title="Escanear código de barras"
            >
              📷
            </button>
          </div>
          {mostrarDropdownProducto && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMostrarDropdownProducto(false)} />
              <div className="absolute z-20 mt-1.5 w-full rounded-xl border shadow-2xl max-h-64 overflow-y-auto" style={{ background: "var(--c-card2)", borderColor: "var(--c-border)" }}>
                {productosFiltrados.length === 0 ? (
                  <p className="px-4 py-3 text-xs" style={{ color: "var(--c-text4)" }}>Sin resultados</p>
                ) : productosFiltrados.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => agregarProducto(p)}
                    className="w-full text-left px-4 py-2.5 hover:bg-[var(--c-hover)] transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span>{p.emoji}</span>
                      <div className="min-w-0">
                        <p className="text-xs truncate" style={{ color: "var(--c-text)" }}>{p.nombre}</p>
                        <p className="text-[10px] truncate" style={{ color: "var(--c-text4)" }}>{p.categoria} · Stock: {p.stock}</p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold shrink-0" style={{ color: "var(--c-text)" }}>{formatCLP(p.precio)}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {carrito.length === 0 ? (
          <div>
            <label className="text-[11px] mb-1 block" style={{ color: "var(--c-text3)" }}>Monto de la venta (sin productos asociados)</label>
            <div className="relative mb-3">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold" style={{ color: "var(--c-text3)" }}>$</span>
              <input
                readOnly
                value={montoLibre ? Number(montoLibre).toLocaleString("es-CL") : ""}
                placeholder="0"
                className="w-full h-16 pl-8 pr-4 rounded-xl border text-3xl font-bold text-right outline-none"
                style={{ background: "var(--c-input)", borderColor: "var(--c-border)", color: "var(--c-text)" }}
              />
            </div>
            {/* Calculadora — igual que la real: pensada para ingresar un monto
                a puro toque, sin producto asociado (ej. un gasto de bolsillo
                o una venta que no está en el catálogo). */}
            <div className="grid grid-cols-3 gap-2">
              {TECLAS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setMontoLibre((prev) => (prev === "0" ? "" : prev) + d)}
                  className="h-14 rounded-xl border text-xl font-bold active:scale-95 transition-all"
                  style={{ background: "var(--c-card2)", borderColor: "var(--c-border)", color: "var(--c-text)" }}
                >
                  {d}
                </button>
              ))}
              <button type="button" onClick={() => setMontoLibre("")} className="h-14 rounded-xl border text-sm font-bold text-red-400 active:scale-95 transition-all" style={{ background: "rgba(248,113,113,0.1)", borderColor: "rgba(248,113,113,0.2)" }}>
                C
              </button>
              <button
                type="button"
                onClick={() => setMontoLibre((prev) => (prev === "0" ? "" : prev) + "0")}
                className="h-14 rounded-xl border text-xl font-bold active:scale-95 transition-all"
                style={{ background: "var(--c-card2)", borderColor: "var(--c-border)", color: "var(--c-text)" }}
              >
                0
              </button>
              <button type="button" onClick={() => setMontoLibre((prev) => prev.slice(0, -1))} className="h-14 rounded-xl border text-lg font-bold active:scale-95 transition-all" style={{ background: "var(--c-card2)", borderColor: "var(--c-border)", color: "var(--c-text)" }}>
                ⌫
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {carrito.map((i) => (
              <div key={i.producto.id} className="rounded-xl border p-3" style={{ background: "var(--c-card2)", borderColor: "var(--c-border)" }}>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-sm font-medium truncate flex items-center gap-1.5" style={{ color: "var(--c-text)" }}>{i.producto.emoji} {i.producto.nombre}</p>
                  <button onClick={() => quitar(i.producto.id)} className="shrink-0 text-sm" style={{ color: "var(--c-destructive)" }}>🗑</button>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => ajustarCantidad(i.producto.id, -1)} className="w-8 h-8 rounded-lg border flex items-center justify-center" style={{ background: "var(--c-card)", borderColor: "var(--c-border)", color: "var(--c-text)" }}>−</button>
                    <span className="min-w-[1.75rem] text-center text-sm font-bold" style={{ color: "var(--c-text)" }}>{i.cantidad}</span>
                    <button onClick={() => ajustarCantidad(i.producto.id, 1)} className="w-8 h-8 rounded-lg border flex items-center justify-center" style={{ background: "var(--c-card)", borderColor: "var(--c-border)", color: "var(--c-text)" }}>+</button>
                  </div>
                  <span className="text-sm font-bold text-sky-400">{formatCLP(i.producto.precio * i.cantidad)}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between mt-3 pt-3 border-t" style={{ borderColor: "var(--c-border2)" }}>
          <p className="text-xs" style={{ color: "var(--c-text3)" }}>Total{carrito.length > 0 ? ` de productos (${carrito.length})` : ""}</p>
          <span className="text-2xl font-black text-sky-400">{formatCLP(total)}</span>
        </div>
      </div>

      {/* Resumen de la venta — cliente y método de pago */}
      <div className="space-y-4">
        {/* Cliente */}
        <div className="rounded-2xl border p-4" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
          <p className="text-sm font-semibold mb-2.5 flex items-center gap-1.5" style={{ color: "var(--c-text)" }}>
            👤 Cliente <span className="font-normal text-xs" style={{ color: "var(--c-text4)" }}>(opcional)</span>
          </p>
          {clienteSeleccionado ? (
            <div className="flex items-center justify-between rounded-xl px-3 py-2" style={{ background: "var(--c-card2)", border: "1px solid var(--c-border)" }}>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-full ${getAvatarColor(clienteSeleccionado.nombre)} flex items-center justify-center text-[11px] font-bold text-white shrink-0`}>
                  {getIniciales(clienteSeleccionado.nombre)}
                </div>
                <p className="text-sm truncate" style={{ color: "var(--c-text)" }}>{clienteSeleccionado.nombre}</p>
              </div>
              <button onClick={() => setClienteId(null)} className="text-xs shrink-0 px-2" style={{ color: "var(--c-text4)" }}>✕</button>
            </div>
          ) : (
            <div className="relative">
              <input
                value={busquedaCliente}
                onChange={(e) => { setBusquedaCliente(e.target.value); setMostrarDropdownCliente(true) }}
                onFocus={() => setMostrarDropdownCliente(true)}
                placeholder="Buscar cliente por nombre..."
                className="w-full h-10 px-3 rounded-xl border text-sm outline-none focus:border-sky-500"
                style={{ background: "var(--c-input)", borderColor: "var(--c-border)", color: "var(--c-text)" }}
              />
              {mostrarDropdownCliente && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMostrarDropdownCliente(false)} />
                  <div className="absolute z-20 mt-1.5 w-full rounded-xl border shadow-2xl max-h-48 overflow-y-auto" style={{ background: "var(--c-card2)", borderColor: "var(--c-border)" }}>
                    {clientesFiltrados.length === 0 ? (
                      <p className="px-4 py-3 text-xs" style={{ color: "var(--c-text4)" }}>Sin resultados</p>
                    ) : clientesFiltrados.map((c: ClienteDemo) => (
                      <button
                        key={c.id}
                        onClick={() => { setClienteId(c.id); setMostrarDropdownCliente(false); setBusquedaCliente("") }}
                        className="w-full text-left px-3 py-2 hover:bg-[var(--c-hover)] transition-colors flex items-center gap-2"
                      >
                        <div className={`w-6 h-6 rounded-full ${getAvatarColor(c.nombre)} flex items-center justify-center text-[9px] font-bold text-white shrink-0`}>
                          {getIniciales(c.nombre)}
                        </div>
                        <p className="text-xs truncate" style={{ color: "var(--c-text)" }}>{c.nombre}</p>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Método de pago */}
        <div className="rounded-2xl border p-4" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
          <p className="text-sm font-semibold mb-3 flex items-center gap-1.5" style={{ color: "var(--c-text)" }}>💳 Método de pago</p>
          <div className="flex flex-wrap gap-2">
            {METODOS_PAGO.map((m) => (
              <button
                key={m.value}
                onClick={() => setMetodo(m.value)}
                className="relative flex-1 min-w-[80px] flex flex-col items-center gap-1 py-2.5 rounded-xl border-2 transition-all"
                style={{
                  borderColor: metodo === m.value ? "var(--c-primary)" : "var(--c-border)",
                  background: metodo === m.value ? "var(--c-primary-muted)" : "transparent",
                  color: metodo === m.value ? "var(--c-primary)" : "var(--c-text3)",
                }}
              >
                <span className="text-base">{m.icon}</span>
                <span className="text-[11px] font-semibold whitespace-nowrap">{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Cobrar */}
        <button
          onClick={() => mostrarAviso("Esto es una demo: no se guardan ventas de verdad. Escríbenos para empezar a vender con tu cuenta.")}
          disabled={total === 0}
          className="w-full py-3.5 rounded-xl font-bold text-white disabled:opacity-40"
          style={{ background: "var(--c-primary)" }}
        >
          Registrar venta
        </button>
      </div>
    </div>
  )
}
