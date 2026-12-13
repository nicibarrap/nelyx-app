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

export function VentaDemoClient() {
  const [carrito, setCarrito] = useState<ItemCarrito[]>([])
  const [metodo, setMetodo] = useState("efectivo")
  const [clienteId, setClienteId] = useState<string | null>(null)
  const [busquedaCliente, setBusquedaCliente] = useState("")
  const [mostrarDropdownCliente, setMostrarDropdownCliente] = useState(false)
  const mostrarAviso = useAvisoDemo()

  const total = useMemo(() => carrito.reduce((s, i) => s + i.producto.precio * i.cantidad, 0), [carrito])
  const cantidadItems = useMemo(() => carrito.reduce((s, i) => s + i.cantidad, 0), [carrito])
  const clienteSeleccionado = CLIENTES_DEMO.find((c) => c.id === clienteId) ?? null
  const clientesFiltrados = CLIENTES_DEMO.filter((c) => c.nombre.toLowerCase().includes(busquedaCliente.toLowerCase()))
  const cantidadEnCarrito = (productoId: string) => carrito.find((i) => i.producto.id === productoId)?.cantidad ?? 0

  function agregar(producto: ProductoDemo) {
    setCarrito((prev) => {
      const existe = prev.find((i) => i.producto.id === producto.id)
      if (existe) return prev.map((i) => (i.producto.id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i))
      return [...prev, { producto, cantidad: 1 }]
    })
  }

  function quitar(productoId: string) {
    setCarrito((prev) => prev.filter((i) => i.producto.id !== productoId))
  }

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Productos */}
      <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3 content-start">
        {PRODUCTOS_DEMO.map((p) => {
          const enCarrito = cantidadEnCarrito(p.id)
          return (
            <button
              key={p.id}
              onClick={() => agregar(p)}
              className={`relative rounded-2xl border-2 p-3 text-left transition-colors hover:bg-[var(--c-hover)] active:scale-[0.98] card-hover ${enCarrito > 0 ? "border-sky-500" : ""}`}
              style={{ background: "var(--c-card)", borderColor: enCarrito > 0 ? undefined : "var(--c-border)" }}
            >
              {enCarrito > 0 && (
                <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-sky-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {enCarrito}
                </span>
              )}
              <p className="text-2xl mb-1">{p.emoji}</p>
              <p className="text-sm font-medium truncate" style={{ color: "var(--c-text)" }}>{p.nombre}</p>
              <p className="text-sm font-semibold mt-1" style={{ color: "var(--c-primary)" }}>{formatCLP(p.precio)}</p>
            </button>
          )
        })}
      </div>

      {/* Resumen de la venta — cliente, carrito, método de pago */}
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

        {/* Carrito */}
        <div className="rounded-2xl border p-4 flex flex-col" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
          <p className="text-sm font-semibold mb-3" style={{ color: "var(--c-text)" }}>Carrito</p>
          {carrito.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--c-text4)" }}>Toca un producto para agregarlo. Probalo, es tu negocio de ejemplo.</p>
          ) : (
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {carrito.map((i) => (
                <div key={i.producto.id} className="flex items-center justify-between text-sm">
                  <p className="truncate" style={{ color: "var(--c-text)" }}>{i.cantidad}× {i.producto.nombre}</p>
                  <div className="flex items-center gap-2 shrink-0">
                    <span style={{ color: "var(--c-text)" }}>{formatCLP(i.producto.precio * i.cantidad)}</span>
                    <button onClick={() => quitar(i.producto.id)} className="text-xs" style={{ color: "var(--c-destructive)" }}>✕</button>
                  </div>
                </div>
              ))}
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

        {/* Total + cobrar */}
        <div className="rounded-2xl border p-4" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm" style={{ color: "var(--c-text3)" }}>Total {cantidadItems > 0 && `(${cantidadItems} ${cantidadItems === 1 ? "producto" : "productos"})`}</span>
            <span className="text-lg font-bold" style={{ color: "var(--c-text)" }}>{formatCLP(total)}</span>
          </div>
          <button
            onClick={() => mostrarAviso("Esto es una demo: no se guardan ventas de verdad. Escríbenos para empezar a vender con tu cuenta.")}
            disabled={carrito.length === 0}
            className="w-full py-3 rounded-xl font-semibold text-white disabled:opacity-40"
            style={{ background: "var(--c-primary)" }}
          >
            Cobrar
          </button>
        </div>
      </div>
    </div>
  )
}
