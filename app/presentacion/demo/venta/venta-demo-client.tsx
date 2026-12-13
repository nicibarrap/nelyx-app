"use client"
import { useState, useMemo } from "react"
import { formatCLP } from "@/lib/utils"
import { PRODUCTOS_DEMO, type ProductoDemo } from "../datos-demo"
import { useAvisoDemo } from "../aviso-demo"

type ItemCarrito = { producto: ProductoDemo; cantidad: number }

export function VentaDemoClient() {
  const [carrito, setCarrito] = useState<ItemCarrito[]>([])
  const mostrarAviso = useAvisoDemo()

  const total = useMemo(() => carrito.reduce((s, i) => s + i.producto.precio * i.cantidad, 0), [carrito])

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
      <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3 content-start">
        {PRODUCTOS_DEMO.map((p) => (
          <button
            key={p.id}
            onClick={() => agregar(p)}
            className="rounded-2xl border p-3 text-left transition-colors hover:bg-[var(--c-hover)] active:scale-[0.98] card-hover"
            style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}
          >
            <p className="text-2xl mb-1">{p.emoji}</p>
            <p className="text-sm font-medium truncate" style={{ color: "var(--c-text)" }}>{p.nombre}</p>
            <p className="text-sm font-semibold mt-1" style={{ color: "var(--c-primary)" }}>{formatCLP(p.precio)}</p>
          </button>
        ))}
      </div>

      <div className="rounded-2xl border p-4 flex flex-col" style={{ background: "var(--c-card)", borderColor: "var(--c-border)" }}>
        <p className="text-sm font-semibold mb-3" style={{ color: "var(--c-text)" }}>Carrito</p>
        {carrito.length === 0 ? (
          <p className="text-sm flex-1" style={{ color: "var(--c-text4)" }}>Toca un producto para agregarlo. Probalo, es tu negocio de ejemplo.</p>
        ) : (
          <div className="flex-1 space-y-2 overflow-y-auto">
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
        <div className="pt-3 mt-3 border-t" style={{ borderColor: "var(--c-border2)" }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm" style={{ color: "var(--c-text3)" }}>Total</span>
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
