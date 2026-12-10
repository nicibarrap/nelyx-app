"use client"
import { useState } from "react"
import { EscanearNuevosClient } from "./escanear-nuevos-client"
import { CargaColaborativaClient } from "./carga-colaborativa-client"

interface ProductoExistente { sku: string | null; codigoBarras: string | null }

// Dos modos que conviven sin tocarse entre sí: "individual" es exactamente
// el flujo de siempre (EscanearNuevosClient, sin cambios), "colaborativo"
// es la pantalla nueva donde el dueño y un empleado pueden ir completando
// el mismo lote desde sus propios dispositivos a la vez.
export function EscanearProductosTabs({ productosExistentes }: { productosExistentes: ProductoExistente[] }) {
  const [modo, setModo] = useState<"individual" | "colaborativo">("individual")

  return (
    <div className="space-y-5">
      <div className="flex gap-1 bg-[var(--c-card2)] border border-[var(--c-border)] rounded-xl p-1 max-w-md">
        <button onClick={() => setModo("individual")}
          className={`flex-1 h-9 rounded-lg text-xs font-semibold transition-all ${modo === "individual" ? "bg-sky-500 text-white" : "text-[var(--c-text3)] hover:text-[var(--c-text)]"}`}>
          👤 Modo individual
        </button>
        <button onClick={() => setModo("colaborativo")}
          className={`flex-1 h-9 rounded-lg text-xs font-semibold transition-all ${modo === "colaborativo" ? "bg-sky-500 text-white" : "text-[var(--c-text3)] hover:text-[var(--c-text)]"}`}>
          👥 Modo colaborativo
        </button>
      </div>

      {modo === "individual" ? (
        <EscanearNuevosClient productosExistentes={productosExistentes} />
      ) : (
        <CargaColaborativaClient />
      )}
    </div>
  )
}
