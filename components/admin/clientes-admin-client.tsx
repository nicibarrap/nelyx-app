"use client"
import { useState, useTransition, useMemo, useRef, useEffect } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { formatCLP } from "@/lib/utils"
import { SincronizarPendiente } from "@/components/dashboard/navegacion-provider"
import {
  registrarPagoCobro, actualizarNotaCliente, crearSuscripcionParaUsuario, crearClienteNelyx,
  actualizarSuscripcion, cambiarEstadoCliente, actualizarDatosCliente, cambiarEsPruebaCliente,
  confirmarPagoCliente, rechazarPagoCliente,
} from "@/app/actions/admin-acciones"
import { enviarInvitacionCliente } from "@/app/actions/password-reset-acciones"
import { CampoFecha } from "@/components/shared/campo-fecha"
import { crearPlan, actualizarPlan, cambiarActivoPlan, type PlanDTO } from "@/app/actions/planes-acciones"
import { actualizarDatosBancarios, type DatosBancariosDTO } from "@/app/actions/datos-bancarios-acciones"
import { generarLinkWhatsapp, generarLinkGmail } from "@/lib/cobranza"
import { PanelLateral } from "@/components/shared/panel-lateral"
import { calcularAntiguedadVencidos, type BucketAntiguedad } from "@/lib/metricas-clientes"

type Pago = { id: string; fecha: string; monto: number; metodoPago: string; observacion: string | null; estado: string; comprobanteUrl?: string | null; motivoRechazo?: string | null }
type Cobro = {
  id: string; plan: string; monto: number; fechaEmision: string; fechaVencimiento: string; estado: string
  referencia?: string
  pagoPendienteRevision?: { id: string; comprobanteUrl: string | null; fecha: string; montoDetectadoIA: number | null } | null
}
type Evento = { id: string; tipo: string; detalle: string | null; adminNombre: string | null; createdAt: string }
type Cliente = {
  id: string; nombre: string; email: string; negocio: string | null; telefono: string | null; activo: boolean
  createdAt: string; estado: string; suscripcionId: string | null; plan: string; planMeses: number; planLabel: string
  fechaInicio: string; fechaFinPrueba: string | null; fechaProximoCobro: string | null
  precioPlan: number; renovacionAutomatica: boolean; esPrueba: boolean
  ultimoAcceso: string | null; diasSinAcceso: number | null; notas: string | null
  salud: number; movimientos: number; productos: number; clientesCount: number; ventas: number; equipo: number
  cuentaAcceso: "activa" | "pendiente" | "sin_invitar"
  cobroPendiente: Cobro | null; historialCobros: Cobro[]; pagos: Pago[]; eventos: Evento[]
}

// Etiqueta + ícono de cada tipo de evento de auditoría — ver
// SuscripcionNelyxEvento en schema.prisma para la lista completa de tipos
// que de verdad se generan.
const EVENTO_CFG: Record<string, { label: string; icon: string }> = {
  creada:            { label: "Cliente/suscripción creada", icon: "✨" },
  suspendida:        { label: "Cuenta suspendida",          icon: "🚫" },
  reactivada:        { label: "Cuenta reactivada",          icon: "✅" },
  cancelada:         { label: "Suscripción cancelada",      icon: "✕" },
  cambio_plan:       { label: "Cambio de plan",             icon: "🔄" },
  pago_registrado:   { label: "Pago registrado",            icon: "💵" },
  cobro_generado:    { label: "Cobro generado",             icon: "🧾" },
  vencido:           { label: "Pasó a vencido",              icon: "⚠️" },
  marcada_prueba:    { label: "Marcada como cuenta de prueba", icon: "🧪" },
  desmarcada_prueba: { label: "Desmarcada como cuenta de prueba", icon: "🧪" },
  comprobante_subido: { label: "Cliente subió un comprobante", icon: "📎" },
  pago_confirmado:    { label: "Pago confirmado",              icon: "✅" },
  pago_rechazado:     { label: "Comprobante rechazado",        icon: "❌" },
  prueba_sin_cobro:   { label: "Terminó la prueba — sin cobro (cuenta de prueba)", icon: "🎁" },
  ajuste_manual:      { label: "Ajuste manual de la suscripción",     icon: "✎" },
  cobro_condonado_prueba: { label: "Cobro pendiente condonado (cuenta de prueba)", icon: "🎁" },
}
type Metricas = {
  activos: number; enPrueba: number; proximosVencer: number; pendientes: number; vencidos: number
  suspendidos: number; cancelados: number; mrr: number; pagosPendientes: number; montoPendiente: number
  tasaRenovacion: number; total: number
}
type Alerta = { tipo: string; mensaje: string; clienteId: string; color: string }

type Filtro = "todos" | "con_comprobante" | "prueba_gratuita" | "al_dia" | "pendiente" | "proximo_vencer" | "vencido" | "suspendido" | "cancelado"

const ESTADO_CFG: Record<string, { label: string; cls: string; dot: string }> = {
  prueba_gratuita: { label: "Prueba gratuita",  cls: "bg-blue-500/10 text-blue-400 border-blue-500/20",       dot: "bg-blue-400" },
  al_dia:          { label: "Al día",           cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", dot: "bg-emerald-400" },
  pendiente:       { label: "Pendiente",        cls: "bg-amber-500/10 text-[var(--c-warning)] border-amber-500/20",    dot: "bg-amber-400" },
  proximo_vencer:  { label: "Próximo a vencer", cls: "bg-orange-500/10 text-orange-400 border-orange-500/20", dot: "bg-orange-400" },
  vencido:         { label: "Vencido",          cls: "bg-red-500/10 text-red-400 border-red-500/20",          dot: "bg-red-400" },
  suspendido:      { label: "Suspendido",       cls: "bg-slate-500/10 text-slate-400 border-slate-500/20",    dot: "bg-slate-400" },
  cancelado:       { label: "Cancelado",        cls: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20",       dot: "bg-zinc-400" },
}

const ACCESO_CFG: Record<Cliente["cuentaAcceso"], { label: string; cls: string }> = {
  activa:       { label: "Activa",                cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  pendiente:    { label: "Invitación pendiente",  cls: "bg-amber-500/10 text-[var(--c-warning)] border-amber-500/20" },
  sin_invitar:  { label: "Sin invitar",           cls: "bg-slate-500/10 text-slate-400 border-slate-500/20" },
}

function initials(name: string) { return name.split(" ").map(w => w[0]).join("").slice(0,2).toUpperCase() }
function fmtDate(iso: string | null) { if (!iso) return "—"; return new Date(iso).toLocaleDateString("es-CL", { day:"2-digit", month:"short", year:"numeric" }) }
function diasHasta(iso: string | null) { if (!iso) return null; return Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000) }
function saludLabel(s: number) { return s >= 80 ? "Excelente" : s >= 60 ? "Buena" : s >= 40 ? "Riesgo" : "Crítico" }
function saludColor(s: number) { return s >= 80 ? "text-emerald-400" : s >= 60 ? "text-[var(--c-warning)]" : "text-red-400" }
function saludBar(s: number) { return s >= 80 ? "#4ade80" : s >= 60 ? "#facc15" : "#f87171" }

// Días de atraso: a partir del vencimiento del cobro vencido en sí
// (c.fechaProximoCobro no se toca al pasar a "vencido" — ver
// aplicarTransicion en lib/suscripciones.ts), mismo concepto que
// "diasAtraso" en Cuentas por cobrar. null = no aplica (no está vencido).
// Una cuenta de prueba (esPrueba) nunca debe nada de verdad — el motor de
// cobros (lib/suscripciones.ts) ya no le genera cobros, pero esto además
// cubre cuentas marcadas "prueba" a mano que puedan quedar con un cobro
// viejo sin resolver: acá nunca se muestra como deuda real.
function diasAtrasoDe(c: Cliente): number | null {
  return !c.esPrueba && c.estado === "vencido" && c.cobroPendiente
    ? Math.max(0, -(diasHasta(c.cobroPendiente.fechaVencimiento) ?? 0))
    : null
}
// Lo que el cliente debe hoy (el cobro pendiente o vencido actual) — 0 si
// está al día o es una cuenta de prueba. Usado para ordenar "mayor deuda
// primero", el CSV y la columna Monto.
function saldoPendienteDe(c: Cliente): number { return c.esPrueba ? 0 : (c.cobroPendiente?.monto ?? 0) }

// "Gratis" siempre que sea una cuenta de prueba, sin importar qué haya
// quedado guardado en precioPlan (un dato viejo de antes de marcarla
// prueba, o de un cobro ya generado) — esPrueba manda sobre el número.
function precioMostrado(c: Cliente): string { return c.esPrueba || c.precioPlan <= 0 ? "Gratis" : formatCLP(c.precioPlan) }

// La gran mayoría de los comprobantes son foto/captura de pantalla de la
// transferencia (TIPOS_PERMITIDOS en subir-comprobante/route.ts incluye PDF
// también, pero es la minoría) — se puede mostrar como miniatura. Si no es
// imagen (o la URL no tiene extensión reconocible), se cae al link de
// siempre. Compartido entre el formulario de revisión y la vista previa de
// la fila.
function esImagenUrl(url: string | null | undefined): boolean {
  return !!url && /\.(png|jpe?g|webp)(\?.*)?$/i.test(url)
}

// Mismos helpers que ya usa Cuentas por cobrar (lib/cobranza.ts) para
// contactar directo por WhatsApp/Gmail — acá sin plantilla ni registro de
// contacto (eso es específico de cobranza a los clientes DE CADA NEGOCIO),
// solo el atajo para que Nelyx hable con sus propios clientes. Compartido
// entre la fila de la tabla y el panel de detalle.
function abrirWhatsapp(c: Cliente) {
  if (!c.telefono) { toast.error("Este cliente no tiene teléfono registrado"); return }
  window.open(generarLinkWhatsapp(c.telefono, `Hola ${c.nombre}, te escribo de Nelyx.`), "_blank")
}
function abrirEmail(c: Cliente) {
  window.open(generarLinkGmail(c.email, "Nelyx", `Hola ${c.nombre},\n\n`), "_blank")
}

function MetricCard({ icon, label, value, sub, subColor }: { icon: string; label: string; value: string; sub?: string; subColor?: string }) {
  return (
    <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-4 min-w-0">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-lg">{icon}</span>
        <span className="text-xs text-[var(--c-text3)] font-medium">{label}</span>
      </div>
      <p className="text-2xl font-black text-[var(--c-text)] leading-none mb-1">{value}</p>
      {sub && <p className={`text-[11px] font-semibold ${subColor ?? "text-[var(--c-text4)]"}`}>{sub}</p>}
    </div>
  )
}

function SaludBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-20 h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${value}%`, background: saludBar(value) }} />
      </div>
      <span className="text-xs font-semibold" style={{ color: saludBar(value) }}>{value}%</span>
    </div>
  )
}

// ── Banner de alertas ─────────────────────────────────────────────────
function AlertasBanner({ alertas, onSelect }: { alertas: Alerta[]; onSelect: (id: string) => void }) {
  const [open, setOpen] = useState(true)
  if (alertas.length === 0) return null
  const colorCls: Record<string, string> = {
    violet: "border-violet-500/20 bg-violet-500/5 text-violet-300",
    blue: "border-blue-500/20 bg-blue-500/5 text-blue-300",
    amber: "border-amber-500/20 bg-amber-500/5 text-[var(--c-warning)]",
    red: "border-red-500/20 bg-red-500/5 text-red-300",
    slate: "border-slate-500/20 bg-slate-500/5 text-slate-300",
  }
  return (
    <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-3">
        <span className="text-xs font-bold text-[var(--c-text)] flex items-center gap-2">🔔 Alertas <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/10">{alertas.length}</span></span>
        <span className="text-[var(--c-text4)] text-xs">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="px-4 pb-3 flex flex-wrap gap-2">
          {alertas.map((a, i) => (
            <button key={i} onClick={() => onSelect(a.clienteId)}
              className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium ${colorCls[a.color] ?? colorCls.slate}`}>
              {a.mensaje}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Antigüedad de la mora (Fase 3) ────────────────────────────────────
// Con pocos clientes casi siempre va a caer todo en "1-30 días" — y está
// bien así, es justamente la señal de que todavía no hay mora de verdad
// acumulada. Por eso no se muestra nada si no hay ningún vencido: no tiene
// sentido un desglose de tres ceros.
const BUCKET_CFG: { key: BucketAntiguedad; label: string; color: string }[] = [
  { key: "1-30", label: "1-30 días", color: "text-[var(--c-warning)]" },
  { key: "31-60", label: "31-60 días", color: "text-orange-400" },
  { key: "61+", label: "61+ días", color: "text-red-400" },
]

function AntiguedadMora({ clientes }: { clientes: Cliente[] }) {
  const vencidos = clientes
    .filter(c => !c.esPrueba && c.estado === "vencido" && c.cobroPendiente)
    .map(c => ({ diasAtraso: diasAtrasoDe(c) ?? 0, monto: saldoPendienteDe(c) }))
  if (vencidos.length === 0) return null
  const buckets = calcularAntiguedadVencidos(vencidos)
  return (
    <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-4">
      <p className="text-xs font-bold text-[var(--c-text)] mb-3">📊 Antigüedad de la mora</p>
      <div className="grid grid-cols-3 gap-3">
        {BUCKET_CFG.map(b => (
          <div key={b.key} className="text-center">
            <p className={`text-lg font-black ${buckets[b.key].cantidad === 0 ? "text-[var(--c-text4)]" : b.color}`}>{buckets[b.key].cantidad}</p>
            <p className="text-[10px] text-[var(--c-text4)]">{b.label}</p>
            <p className="text-[11px] font-semibold text-[var(--c-text2)] mt-0.5">{formatCLP(buckets[b.key].monto)}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function FormPago({ cobro, onClose }: { cobro: Cobro; onClose: () => void }) {
  const [pending, start] = useTransition()
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    fd.set("cobroId", cobro.id)
    start(async () => { await registrarPagoCobro(fd); toast.success("✅ Pago registrado"); onClose() })
  }
  const inp = "w-full h-9 bg-[var(--c-input)] border border-[var(--c-border)] rounded-lg px-3 text-sm text-[var(--c-text)] outline-none focus:border-sky-500"
  return (
    <form onSubmit={submit} className="space-y-3 p-3 bg-[var(--c-card2)] rounded-xl border border-[var(--c-border)]">
      <p className="text-xs font-bold text-[var(--c-text)]">Registrar pago — {formatCLP(cobro.monto)}</p>
      <select name="metodoPago" className={inp}><option value="transferencia">Transferencia</option><option value="efectivo">Efectivo</option><option value="otro">Otro</option></select>
      <input name="observacion" placeholder="Observación (opcional)" className={inp} />
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 h-8 text-xs border border-[var(--c-border)] rounded-lg text-[var(--c-text3)] hover:bg-[var(--c-hover)]">Cancelar</button>
        <button type="submit" disabled={pending} className="flex-1 h-8 text-xs bg-emerald-500 hover:bg-emerald-400 text-white font-bold rounded-lg disabled:opacity-50">{pending ? "..." : "Confirmar pago"}</button>
      </div>
    </form>
  )
}

// Comprobante que el cliente ya subió desde "Mi suscripción" — acá el
// admin solo confirma o rechaza, nunca "registra" un monto a mano (ese es
// FormPago, para cuando no hay comprobante de por medio, ej. efectivo).
function FormRevisarComprobante({ pagoId, comprobanteUrl, monto, montoDetectadoIA, onClose }: { pagoId: string; comprobanteUrl: string | null; monto: number; montoDetectadoIA: number | null; onClose: () => void }) {
  const [pending, start] = useTransition()
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState("")
  const ref = useRef<HTMLDivElement>(null)

  // El botón que abre este formulario vive en la tarjeta "Atención ahora",
  // más arriba — al insertarse el formulario abajo de ese botón, el
  // scroll-anchoring del navegador mantiene la vista donde estaba, así que
  // en celular podía quedar fuera de pantalla y parecer que no pasó nada.
  useEffect(() => { ref.current?.scrollIntoView({ block: "nearest" }) }, [])

  function confirmar() {
    start(async () => { await confirmarPagoCliente(pagoId); toast.success("✅ Pago confirmado"); onClose() })
  }
  function rechazar() {
    start(async () => { await rechazarPagoCliente(pagoId, motivo); toast.success("Comprobante rechazado"); onClose() })
  }

  // Mostrar la imagen acá mismo evita tener que abrir una pestaña nueva
  // solo para chequear si el monto calza.
  const esImagen = esImagenUrl(comprobanteUrl)

  return (
    <div ref={ref} className="space-y-3 p-3 bg-[var(--c-card2)] rounded-xl border border-[var(--c-border)]">
      <p className="text-xs font-bold text-[var(--c-text)]">📎 Comprobante recibido — {formatCLP(monto)}</p>
      {comprobanteUrl && (
        esImagen ? (
          <a href={comprobanteUrl} target="_blank" rel="noopener noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element -- comprobante subido por el cliente, no una imagen propia del sitio */}
            <img src={comprobanteUrl} alt="Comprobante de pago" className="w-full max-h-48 object-contain rounded-lg border border-[var(--c-border)] bg-[var(--c-card)]" />
            <p className="text-[10px] text-sky-400 hover:text-sky-300 mt-1">Ver en tamaño completo ↗</p>
          </a>
        ) : (
          <a href={comprobanteUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-400 hover:text-sky-300 inline-block">Ver comprobante (PDF)</a>
        )
      )}
      {montoDetectadoIA != null && (
        montoDetectadoIA === monto
          ? <p className="text-[11px] text-emerald-400 font-semibold">✅ La IA leyó el comprobante — el monto coincide</p>
          : <p className="text-[11px] text-amber-400 font-semibold">⚠️ La IA detectó {formatCLP(montoDetectadoIA)} en el comprobante — no coincide, revisa antes de confirmar</p>
      )}
      {rechazando ? (
        <>
          <textarea value={motivo} onChange={e => setMotivo(e.target.value)} rows={2} placeholder="Motivo del rechazo (se le muestra al cliente)"
            className="w-full bg-[var(--c-input)] border border-[var(--c-border)] rounded-lg px-3 py-2 text-xs text-[var(--c-text)] outline-none focus:border-sky-500 resize-none" />
          <div className="flex gap-2">
            <button type="button" onClick={() => setRechazando(false)} className="flex-1 h-8 text-xs border border-[var(--c-border)] rounded-lg text-[var(--c-text3)] hover:bg-[var(--c-hover)]">Volver</button>
            <button type="button" onClick={rechazar} disabled={pending} className="flex-1 h-8 text-xs bg-red-500 hover:bg-red-400 text-white font-bold rounded-lg disabled:opacity-50">{pending ? "..." : "Rechazar"}</button>
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={() => setRechazando(true)} disabled={pending} className="flex-1 h-8 text-xs border border-red-500/30 text-red-400 rounded-lg hover:bg-red-500/10 disabled:opacity-50">Rechazar</button>
          <button type="button" onClick={confirmar} disabled={pending} className="flex-1 h-8 text-xs bg-emerald-500 hover:bg-emerald-400 text-white font-bold rounded-lg disabled:opacity-50">{pending ? "..." : "Confirmar pago"}</button>
        </div>
      )}
    </div>
  )
}

function FormEditarSuscripcion({ c, planes, onClose }: { c: Cliente; planes: PlanDTO[]; onClose: () => void }) {
  const [pending, start] = useTransition()
  const [plan, setPlan] = useState(planes.some(p => p.id === c.plan) ? c.plan : (planes[0]?.id ?? ""))
  // El plan actual de este cliente puede estar desactivado (ya no se ofrece
  // a clientes nuevos) — igual tiene que aparecer en la lista para no
  // perderlo de la selección al abrir el formulario.
  const opciones = planes.some(p => p.id === c.plan) || !c.plan
    ? planes
    : [...planes, { id: c.plan, nombre: c.planLabel, precio: c.precioPlan, meses: c.planMeses, descripcion: null, activo: false }]
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!c.suscripcionId) return
    const fd = new FormData(e.currentTarget)
    fd.set("suscripcionId", c.suscripcionId)
    start(async () => { await actualizarSuscripcion(fd); toast.success("✅ Suscripción actualizada"); onClose() })
  }
  const inp = "w-full h-9 bg-[var(--c-input)] border border-[var(--c-border)] rounded-lg px-3 text-sm text-[var(--c-text)] outline-none focus:border-sky-500"
  const proximoCobroDefault = c.fechaProximoCobro ? c.fechaProximoCobro.slice(0, 10) : ""
  const finPruebaDefault = c.fechaFinPrueba ? c.fechaFinPrueba.slice(0, 10) : ""
  const precioPlanElegido = opciones.find(p => p.id === plan)?.precio ?? 0
  // Mientras sigue en prueba gratuita, "fechaProximoCobro" todavía ni
  // existe de verdad (se fija recién cuando se registra el primer pago,
  // ver registrarPagoCobro) — lo que de verdad define cuándo se la cobra
  // es fechaFinPrueba (ver aplicarTransicion en lib/suscripciones.ts).
  const enPrueba = c.estado === "prueba_gratuita"
  return (
    <form onSubmit={submit} className="space-y-3 p-3 bg-[var(--c-card2)] rounded-xl border border-[var(--c-border)]">
      <p className="text-xs font-bold text-[var(--c-text)]">Editar suscripción</p>
      <div>
        <label className="text-[10px] text-[var(--c-text4)]">Plan</label>
        <select name="plan" value={plan} onChange={e => setPlan(e.target.value)} className={inp}>
          {opciones.map(p => (
            <option key={p.id} value={p.id}>{p.nombre} — {formatCLP(p.precio)}{!p.activo ? " (desactivado)" : ""}</option>
          ))}
        </select>
      </div>
      {enPrueba ? (
        <div>
          <label className="text-[10px] text-[var(--c-text4)]">Fecha de emisión (fin de la prueba gratis)</label>
          <CampoFecha name="fechaFinPrueba" defaultValue={finPruebaDefault} className={inp} />
          <p className="text-[10px] text-[var(--c-text4)] mt-1">Hasta esa fecha no se le cobra nada — ese día se emite la primera factura, con 1 mes de plazo para pagarla. Subila para darle más tiempo gratis.</p>
        </div>
      ) : (
        <div>
          <label className="text-[10px] text-[var(--c-text4)]">Fecha próximo cobro</label>
          <CampoFecha name="fechaProximoCobro" defaultValue={proximoCobroDefault} className={inp} />
        </div>
      )}
      <div>
        <label className="text-[10px] text-[var(--c-text4)]">Motivo del cambio (opcional, queda en el historial)</label>
        <input name="motivo" placeholder="Ej. Le ofrecí 2 meses gratis por tal motivo" className={inp} />
      </div>
      <label className="flex items-center gap-2 text-xs text-[var(--c-text2)]">
        <input name="renovacionAutomatica" type="checkbox" defaultChecked={c.renovacionAutomatica} className="accent-sky-500" />
        Renovación automática
      </label>
      {!enPrueba && (
        <label className="flex items-center gap-2 text-xs text-[var(--c-text2)]">
          <input name="generarCobroAhora" type="checkbox" className="accent-sky-500" />
          Generar cobro por el nuevo plan ahora ({formatCLP(precioPlanElegido)})
        </label>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 h-8 text-xs border border-[var(--c-border)] rounded-lg text-[var(--c-text3)] hover:bg-[var(--c-hover)]">Cancelar</button>
        <button type="submit" disabled={pending} className="flex-1 h-8 text-xs bg-sky-500 hover:bg-sky-400 text-white font-bold rounded-lg disabled:opacity-50">{pending ? "..." : "Guardar"}</button>
      </div>
    </form>
  )
}

function hoyISO() { return new Date().toISOString().slice(0, 10) }
// Mismo valor que DIAS_PRUEBA_GRATUITA en lib/suscripciones.ts — hardcodeado
// acá (en vez de importado) porque ese archivo toca la base de datos y no
// es seguro importarlo desde un componente "use client". Solo se usa como
// valor por defecto del campo de fecha; el admin lo puede cambiar siempre.
function finPruebaPorDefecto(): string {
  const d = new Date()
  d.setDate(d.getDate() + 30)
  return d.toISOString().slice(0, 10)
}

function FormNuevoCliente({ planes, onClose }: { planes: PlanDTO[]; onClose: () => void }) {
  const [pending, start] = useTransition()
  const planesActivos = planes.filter(p => p.activo)
  const [plan, setPlan] = useState(planesActivos[0]?.id ?? "")
  const planElegido = planesActivos.find(p => p.id === plan)
  const [creado, setCreado] = useState<{ id: string } | null>(null)
  const [invitando, setInvitando] = useState(false)
  const [invitada, setInvitada] = useState(false)

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    start(async () => {
      try {
        const resultado = await crearClienteNelyx(fd)
        toast.success("✅ Cliente creado")
        setCreado(resultado)
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "No se pudo crear el cliente")
      }
    })
  }

  function invitar() {
    if (!creado) return
    setInvitando(true)
    start(async () => {
      try {
        const { ok } = await enviarInvitacionCliente(creado.id)
        if (ok) {
          setInvitada(true)
          toast.success("Invitación enviada")
        } else {
          toast.error("El correo de invitación no se pudo enviar — intenta de nuevo o reenvíala más tarde")
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "No se pudo enviar la invitación")
      } finally {
        setInvitando(false)
      }
    })
  }

  const inp = "w-full h-9 bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 text-sm text-[var(--c-text)] outline-none focus:border-sky-500"
  const sel = "w-full h-9 bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 text-sm text-[var(--c-text)] outline-none focus:border-sky-500"

  if (creado) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{background:"rgba(0,0,0,0.7)"}}>
        <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-6 w-full max-w-md space-y-3">
          <p className="text-sm font-bold text-[var(--c-text)]">✅ Cliente creado</p>
          {invitada ? (
            <p className="text-xs text-emerald-400">Le mandamos un correo con un link para que cree su propia contraseña.</p>
          ) : (
            <p className="text-xs text-[var(--c-text3)]">Todavía no tiene contraseña — mándale una invitación por correo para que cree la suya, o hazlo más tarde desde su ficha.</p>
          )}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="flex-1 h-10 text-sm border border-[var(--c-border)] rounded-xl text-[var(--c-text3)] hover:bg-[var(--c-hover)]">
              {invitada ? "Listo" : "Más tarde"}
            </button>
            {!invitada && (
              <button type="button" onClick={invitar} disabled={invitando}
                className="flex-1 h-10 text-sm bg-sky-500 hover:bg-sky-400 text-white font-bold rounded-xl disabled:opacity-50">
                {invitando ? "Enviando..." : "✉️ Enviar invitación"}
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{background:"rgba(0,0,0,0.7)"}}>
      <form onSubmit={submit} className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-6 w-full max-w-md space-y-3 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-1">
          <p className="text-sm font-bold text-[var(--c-text)]">Nuevo cliente</p>
          <button type="button" onClick={onClose} className="text-[var(--c-text4)] hover:text-[var(--c-text)] text-lg">✕</button>
        </div>
        <input name="nombre" required placeholder="Nombre completo *" className={inp} />
        <input name="email" type="email" required placeholder="Email *" className={inp} />
        <input name="negocio" placeholder="Nombre del negocio" className={inp} />
        <input name="telefono" type="tel" placeholder="Teléfono (opcional, para WhatsApp)" className={inp} />
        <div>
          <label className="text-[10px] text-[var(--c-text4)]">Fecha de inicio</label>
          <CampoFecha name="fechaInicio" defaultValue={hoyISO()} className={inp} />
        </div>
        <div>
          <label className="text-[10px] text-[var(--c-text4)]">Plan</label>
          {planesActivos.length === 0 ? (
            <p className="text-[10px] text-red-400">No hay ningún plan activo todavía — crea uno primero con "Gestionar planes".</p>
          ) : (
            <select name="plan" value={plan} onChange={e => setPlan(e.target.value)} className={sel}>
              {planesActivos.map(p => (
                <option key={p.id} value={p.id}>{p.nombre} — {formatCLP(p.precio)}</option>
              ))}
            </select>
          )}
        </div>
        <div>
          <label className="text-[10px] text-[var(--c-text4)]">Fecha de emisión (fin de la prueba gratis)</label>
          <CampoFecha name="fechaFinPrueba" defaultValue={finPruebaPorDefecto()} className={inp} />
          {planElegido && (
            <p className="text-[10px] text-blue-400 mt-1">
              Hasta esa fecha no se le cobra nada. Ese día se emite la primera factura por {formatCLP(planElegido.precio)} (y luego cada {planElegido.meses === 1 ? "mes" : `${planElegido.meses} meses`}), con 1 mes de plazo para pagarla antes de quedar vencida. Cambiá la fecha si le ofreciste más (o menos) tiempo gratis.
            </p>
          )}
        </div>
        <div>
          <label className="text-[10px] text-[var(--c-text4)]">Comentario (opcional, queda en el historial de la cuenta)</label>
          <textarea name="comentario" rows={2} placeholder="Ej. Le ofrecí 2 meses gratis porque..."
            className="w-full bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 py-2 text-sm text-[var(--c-text)] outline-none focus:border-sky-500 resize-none" />
        </div>
        <label className="flex items-center gap-2 text-xs text-[var(--c-text2)]">
          <input name="esPrueba" type="checkbox" className="accent-sky-500" />
          🧪 Cuenta de prueba (nunca se le genera un cobro real)
        </label>
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onClose} className="flex-1 h-10 text-sm border border-[var(--c-border)] rounded-xl text-[var(--c-text3)] hover:bg-[var(--c-hover)]">Cancelar</button>
          <button type="submit" disabled={pending || planesActivos.length === 0} className="flex-1 h-10 text-sm bg-sky-500 hover:bg-sky-400 text-white font-bold rounded-xl disabled:opacity-50">{pending ? "Creando..." : "Crear cliente"}</button>
        </div>
      </form>
    </div>
  )
}

// Fila de un plan existente — se edita in-line (sin modal aparte) para no
// apilar diálogos; "Guardar" solo aparece si de verdad cambiaste algo.
function FilaPlan({ p }: { p: PlanDTO }) {
  const [pending, start] = useTransition()
  const [editando, setEditando] = useState(false)
  const inp = "w-full h-8 bg-[var(--c-input)] border border-[var(--c-border)] rounded-lg px-2 text-xs text-[var(--c-text)] outline-none focus:border-sky-500"

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    fd.set("planId", p.id)
    start(async () => {
      const resultado = await actualizarPlan(fd)
      if (resultado?.error) { toast.error(resultado.error); return }
      toast.success("✅ Plan actualizado")
      setEditando(false)
    })
  }

  function toggleActivo() {
    start(async () => {
      const resultado = await cambiarActivoPlan(p.id, !p.activo)
      if (resultado?.error) toast.error(resultado.error)
    })
  }

  if (editando) {
    return (
      <form onSubmit={submit} className="space-y-2 p-3 bg-[var(--c-card2)] rounded-xl border border-[var(--c-border)]">
        <input name="nombre" required defaultValue={p.nombre} placeholder="Nombre del plan" className={inp} />
        <div className="grid grid-cols-2 gap-2">
          <input name="precio" type="number" min="0" step="1" required defaultValue={p.precio} placeholder="Precio ($)" className={inp} />
          <input name="meses" type="number" min="1" step="1" required defaultValue={p.meses} placeholder="Cada cuántos meses" className={inp} />
        </div>
        <input name="descripcion" defaultValue={p.descripcion ?? ""} placeholder="Descripción (opcional)" className={inp} />
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={() => setEditando(false)} className="flex-1 h-7 text-[11px] border border-[var(--c-border)] rounded-lg text-[var(--c-text3)] hover:bg-[var(--c-hover)]">Cancelar</button>
          <button type="submit" disabled={pending} className="flex-1 h-7 text-[11px] bg-sky-500 hover:bg-sky-400 text-white font-bold rounded-lg disabled:opacity-50">{pending ? "..." : "Guardar"}</button>
        </div>
      </form>
    )
  }

  return (
    <div className={`flex items-center justify-between gap-2 p-3 rounded-xl border ${p.activo ? "bg-[var(--c-card2)] border-[var(--c-border)]" : "bg-[var(--c-card2)]/40 border-[var(--c-border)] opacity-60"}`}>
      <div className="min-w-0">
        <p className="text-xs font-bold text-[var(--c-text)] truncate">{p.nombre} {!p.activo && <span className="text-[10px] font-normal text-[var(--c-text4)]">(desactivado)</span>}</p>
        <p className="text-[11px] text-[var(--c-text3)]">{formatCLP(p.precio)} cada {p.meses === 1 ? "mes" : `${p.meses} meses`}</p>
        {p.descripcion && <p className="text-[10px] text-[var(--c-text4)] mt-0.5 truncate">{p.descripcion}</p>}
      </div>
      <div className="flex gap-1.5 flex-shrink-0">
        <button onClick={() => setEditando(true)} className="h-7 px-2.5 text-[11px] border border-[var(--c-border)] rounded-lg text-[var(--c-text3)] hover:bg-[var(--c-hover)]">Editar</button>
        <button onClick={toggleActivo} disabled={pending} className="h-7 px-2.5 text-[11px] border border-[var(--c-border)] rounded-lg text-[var(--c-text3)] hover:bg-[var(--c-hover)] disabled:opacity-50">
          {p.activo ? "Desactivar" : "Activar"}
        </button>
      </div>
    </div>
  )
}

function ModalGestionarPlanes({ planes, onClose }: { planes: PlanDTO[]; onClose: () => void }) {
  const [pending, start] = useTransition()
  const [showNuevo, setShowNuevo] = useState(false)
  const inp = "w-full h-9 bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 text-sm text-[var(--c-text)] outline-none focus:border-sky-500"

  function submitNuevo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    start(async () => {
      const resultado = await crearPlan(fd)
      if (resultado?.error) { toast.error(resultado.error); return }
      toast.success("✅ Plan creado")
      setShowNuevo(false)
      ;(e.target as HTMLFormElement).reset()
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{background:"rgba(0,0,0,0.7)"}}>
      <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-6 w-full max-w-md space-y-3 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-1">
          <div>
            <p className="text-sm font-bold text-[var(--c-text)]">Planes de suscripción</p>
            <p className="text-[11px] text-[var(--c-text3)] mt-0.5">Cambiar el precio no afecta cobros ya generados — aplica desde el próximo ciclo de cada cliente.</p>
          </div>
          <button type="button" onClick={onClose} className="text-[var(--c-text4)] hover:text-[var(--c-text)] text-lg flex-shrink-0">✕</button>
        </div>

        <div className="space-y-2">
          {planes.length === 0 ? (
            <p className="text-xs text-[var(--c-text4)] text-center py-4">Todavía no tienes ningún plan creado.</p>
          ) : (
            planes.map(p => <FilaPlan key={p.id} p={p} />)
          )}
        </div>

        {showNuevo ? (
          <form onSubmit={submitNuevo} className="space-y-2 p-3 bg-[var(--c-card2)] rounded-xl border border-[var(--c-border)]">
            <p className="text-xs font-bold text-[var(--c-text)]">Nuevo plan</p>
            <input name="nombre" required placeholder="Nombre (ej: Feria, Almacén)" className={inp} />
            <div className="grid grid-cols-2 gap-2">
              <input name="precio" type="number" min="0" step="1" required placeholder="Precio ($)" className={inp} />
              <input name="meses" type="number" min="1" step="1" required defaultValue={1} placeholder="Cada cuántos meses" className={inp} />
            </div>
            <input name="descripcion" placeholder="Descripción (opcional)" className={inp} />
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setShowNuevo(false)} className="flex-1 h-9 text-xs border border-[var(--c-border)] rounded-xl text-[var(--c-text3)] hover:bg-[var(--c-hover)]">Cancelar</button>
              <button type="submit" disabled={pending} className="flex-1 h-9 text-xs bg-sky-500 hover:bg-sky-400 text-white font-bold rounded-xl disabled:opacity-50">{pending ? "Creando..." : "Crear plan"}</button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setShowNuevo(true)}
            className="w-full h-9 border border-dashed border-[var(--c-border)] text-[var(--c-text3)] hover:bg-[var(--c-hover)] text-xs font-semibold rounded-xl transition-all">
            + Crear nuevo plan
          </button>
        )}
      </div>
    </div>
  )
}

function ModalDatosBancarios({ datos, onClose }: { datos: DatosBancariosDTO; onClose: () => void }) {
  const [pending, start] = useTransition()
  const inp = "w-full h-9 bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 text-sm text-[var(--c-text)] outline-none focus:border-sky-500"

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    start(async () => {
      const resultado = await actualizarDatosBancarios(fd)
      if (resultado?.error) { toast.error(resultado.error); return }
      toast.success("✅ Datos bancarios guardados")
      onClose()
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{background:"rgba(0,0,0,0.7)"}}>
      <form onSubmit={submit} className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl p-6 w-full max-w-md space-y-3 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-1">
          <div>
            <p className="text-sm font-bold text-[var(--c-text)]">🏦 Datos bancarios</p>
            <p className="text-[11px] text-[var(--c-text3)] mt-0.5">Esto es lo que ven todos tus clientes en "Mi suscripción" para transferirte el pago.</p>
          </div>
          <button type="button" onClick={onClose} className="text-[var(--c-text4)] hover:text-[var(--c-text)] text-lg flex-shrink-0">✕</button>
        </div>
        <input name="banco" defaultValue={datos.banco} placeholder="Banco" className={inp} />
        <input name="tipoCuenta" defaultValue={datos.tipoCuenta} placeholder="Tipo de cuenta (ej: Cuenta Vista)" className={inp} />
        <input name="numeroCuenta" defaultValue={datos.numeroCuenta} placeholder="Número de cuenta" className={inp} />
        <input name="rutTitular" defaultValue={datos.rutTitular} placeholder="RUT del titular" className={inp} />
        <input name="nombreTitular" defaultValue={datos.nombreTitular} placeholder="Nombre del titular" className={inp} />
        <input name="email" type="email" defaultValue={datos.email} placeholder="Email de contacto" className={inp} />
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onClose} className="flex-1 h-10 text-sm border border-[var(--c-border)] rounded-xl text-[var(--c-text3)] hover:bg-[var(--c-hover)]">Cancelar</button>
          <button type="submit" disabled={pending} className="flex-1 h-10 text-sm bg-sky-500 hover:bg-sky-400 text-white font-bold rounded-xl disabled:opacity-50">{pending ? "Guardando..." : "Guardar"}</button>
        </div>
      </form>
    </div>
  )
}

function FormEditarDatosCliente({ c, onClose }: { c: Cliente; onClose: () => void }) {
  const [pending, start] = useTransition()
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const datos = {
      nombre: fd.get("nombre") as string, negocio: fd.get("negocio") as string,
      email: fd.get("email") as string, telefono: fd.get("telefono") as string,
    }
    start(async () => {
      try { await actualizarDatosCliente(c.id, datos); toast.success("✅ Datos actualizados"); onClose() }
      catch (err) { toast.error(err instanceof Error ? err.message : "No se pudo guardar") }
    })
  }
  const inp = "w-full h-9 bg-[var(--c-input)] border border-[var(--c-border)] rounded-lg px-3 text-sm text-[var(--c-text)] outline-none focus:border-sky-500"
  return (
    <form onSubmit={submit} className="space-y-2.5 p-3 bg-[var(--c-card2)] rounded-xl border border-[var(--c-border)]">
      <p className="text-xs font-bold text-[var(--c-text)]">Editar datos del cliente</p>
      <input name="nombre" required defaultValue={c.nombre} placeholder="Nombre completo" className={inp} />
      <input name="negocio" defaultValue={c.negocio ?? ""} placeholder="Nombre del negocio" className={inp} />
      <input name="email" type="email" required defaultValue={c.email} placeholder="Email" className={inp} />
      <input name="telefono" type="tel" defaultValue={c.telefono ?? ""} placeholder="Teléfono (para WhatsApp)" className={inp} />
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 h-8 text-xs border border-[var(--c-border)] rounded-lg text-[var(--c-text3)] hover:bg-[var(--c-hover)]">Cancelar</button>
        <button type="submit" disabled={pending} className="flex-1 h-8 text-xs bg-sky-500 hover:bg-sky-400 text-white font-bold rounded-lg disabled:opacity-50">{pending ? "..." : "Guardar"}</button>
      </div>
    </form>
  )
}

function DetailPanel({ c, planes, onClose, abrirRevisarAlMontar }: { c: Cliente; planes: PlanDTO[]; onClose: () => void; abrirRevisarAlMontar?: boolean }) {
  const [showPago, setShowPago] = useState(false)
  // Al entrar acá desde el ícono de vista previa del comprobante en la
  // fila (ver ClientesAdminClient), el formulario de revisión arranca ya
  // abierto — si no, habría que hacer un click extra para lo mismo que la
  // vista previa ya estaba mostrando.
  const [showRevisar, setShowRevisar] = useState(() => !!abrirRevisarAlMontar && !!c.cobroPendiente?.pagoPendienteRevision)
  const [showEditar, setShowEditar] = useState(false)
  const [showEditarDatos, setShowEditarDatos] = useState(false)
  // Pagos/cobros y actividad de auditoría ya no comparten una sola lista
  // (ver historialPagos/historialActividad más abajo) — cada una se
  // despliega por separado, así "qué pagó" no se pierde entre "se
  // suspendió la cuenta", "cambió de plan", etc.
  const [showHistorialPagos, setShowHistorialPagos] = useState(false)
  const [showActividad, setShowActividad] = useState(false)
  // Colapsada por default: es contexto ("¿usa la plataforma?"), no lo que
  // dispara una acción hoy — lo que sí la dispara vive en "Atención ahora".
  const [showSalud, setShowSalud] = useState(false)
  const [nota, setNota] = useState(c.notas ?? "")
  const [pending, start] = useTransition()
  const cfg = ESTADO_CFG[c.estado] ?? ESTADO_CFG.al_dia

  function guardarNota() {
    if (!c.suscripcionId) return
    start(async () => { await actualizarNotaCliente(c.suscripcionId!, nota); toast.success("Nota guardada") })
  }
  function crearSuscripcion() {
    start(async () => { await crearSuscripcionParaUsuario(c.id); toast.success("Suscripción creada") })
  }
  const estaInactivo = c.estado === "suspendido" || c.estado === "cancelado"
  function toggleSuspender() {
    if (!c.suscripcionId) return
    const nuevoEstado = estaInactivo ? "al_dia" : "suspendido"
    if (!confirm(nuevoEstado === "suspendido" ? "¿Suspender esta cuenta?" : "¿Reactivar esta cuenta?")) return
    start(async () => { await cambiarEstadoCliente(c.suscripcionId!, nuevoEstado); toast.success("Estado actualizado") })
  }
  function cancelar() {
    if (!c.suscripcionId) return
    if (!confirm("¿Cancelar definitivamente esta suscripción?")) return
    start(async () => { await cambiarEstadoCliente(c.suscripcionId!, "cancelado"); toast.success("Suscripción cancelada") })
  }
  function invitar() {
    start(async () => {
      try {
        const { ok } = await enviarInvitacionCliente(c.id)
        if (ok) {
          toast.success("Invitación enviada por correo")
        } else {
          toast.error("El correo de invitación no se pudo enviar — intenta de nuevo o reenvíala más tarde")
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "No se pudo enviar la invitación")
      }
    })
  }
  function toggleEsPrueba() {
    if (!c.suscripcionId) return
    start(async () => { await cambiarEsPruebaCliente(c.suscripcionId!, !c.esPrueba); toast.success(c.esPrueba ? "Ya no es cuenta de prueba" : "Marcada como cuenta de prueba") })
  }
  function contactarWhatsapp() { abrirWhatsapp(c) }
  function contactarEmail() { abrirEmail(c) }

  const diasRestantesPrueba = c.estado === "prueba_gratuita" ? diasHasta(c.fechaFinPrueba) : null
  const diasParaRenovar = (c.estado === "al_dia" || c.estado === "proximo_vencer") ? diasHasta(c.fechaProximoCobro) : null
  const diasAtraso = diasAtrasoDe(c)

  type ItemHistorial = { fecha: string; label: string; monto: number | null; badge: string; badgeColor: string; href?: string | null }

  // Pagos y cobros — "qué pasó con la plata". Separado de la actividad de
  // auditoría de abajo para que uno no se pierda entre el otro.
  const historialPagos = useMemo(() => {
    const items: ItemHistorial[] = []
    for (const p of c.pagos) {
      const badge = p.estado === "pendiente_confirmacion" ? "En revisión" : p.estado === "rechazado" ? "Rechazado" : "Pagado"
      const badgeColor = p.estado === "pendiente_confirmacion" ? "text-blue-400" : p.estado === "rechazado" ? "text-red-400" : "text-emerald-400"
      items.push({ fecha: p.fecha, label: `Pago (${p.metodoPago})${p.motivoRechazo ? ` — ${p.motivoRechazo}` : ""}`, monto: p.monto, badge, badgeColor, href: p.comprobanteUrl })
    }
    for (const cobro of c.historialCobros) {
      if (cobro.estado !== "pagado") {
        items.push({ fecha: cobro.fechaEmision, label: `Cobro ${cobro.plan}`, monto: cobro.monto, badge: cobro.estado === "vencido" ? "Vencido" : "Pendiente", badgeColor: cobro.estado === "vencido" ? "text-red-400" : "text-[var(--c-warning)]" })
      }
    }
    return items.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
  }, [c.pagos, c.historialCobros])

  // Actividad de auditoría (suspensiones, cambios de plan, transiciones
  // automáticas, etc.) — el "qué pasó y cuándo" de la cuenta en sí, sin
  // mezclarse con el dinero.
  const historialActividad = useMemo(() => {
    const items: ItemHistorial[] = []
    for (const ev of c.eventos) {
      const evCfg = EVENTO_CFG[ev.tipo] ?? { label: ev.tipo, icon: "•" }
      const quien = ev.adminNombre ? ev.adminNombre : "Automático"
      items.push({
        fecha: ev.createdAt, label: `${evCfg.icon} ${evCfg.label}${ev.detalle ? ` — ${ev.detalle}` : ""}`,
        monto: null, badge: quien, badgeColor: ev.adminNombre ? "text-sky-400" : "text-[var(--c-text4)]",
      })
    }
    return items.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
  }, [c.eventos])

  return (
    <div>
      {/* Header — sticky: el panel entero scrollea (PanelLateral ya trae su
          propio overflow-y-auto), mismo patrón que la ficha de Cuentas por
          cobrar y Deudas. */}
      <div className="sticky top-0 z-10 bg-[var(--c-card)]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--c-border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-black text-[var(--c-text)] flex-shrink-0"
              style={{background:"linear-gradient(135deg,#3b82f6,#8b5cf6)"}}>
              {initials(c.nombre)}
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--c-text)]">{c.negocio ?? c.nombre}</p>
              <p className="text-[11px] text-[var(--c-text4)]">{c.email}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-[var(--c-card2)] text-[var(--c-text4)] text-sm flex items-center justify-center hover:bg-[var(--c-hover)]">✕</button>
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-3 border-b border-[var(--c-border)] flex-wrap">
          <div className="flex gap-2 flex-wrap">
            <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${cfg.cls}`}>{cfg.label}</span>
            <span className="text-xs px-2.5 py-1 rounded-full border border-[var(--c-border)] text-[var(--c-text3)]">{c.planLabel}</span>
            <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${ACCESO_CFG[c.cuentaAcceso].cls}`}>{ACCESO_CFG[c.cuentaAcceso].label}</span>
            {c.esPrueba && <span className="text-xs px-2.5 py-1 rounded-full border font-semibold bg-purple-500/10 text-purple-400 border-purple-500/20">🧪 Prueba</span>}
          </div>
          <button onClick={() => setShowEditarDatos(!showEditarDatos)} className="text-xs text-sky-400 hover:text-sky-300 whitespace-nowrap">✎ Editar datos</button>
        </div>
      </div>

      {showEditarDatos && <div className="px-5 pt-3"><FormEditarDatosCliente c={c} onClose={() => setShowEditarDatos(false)} /></div>}

      <div className="px-5 py-4 space-y-5">

        {/* Atención ahora — lo único realmente accionable HOY sube acá
            arriba de todo, en vez de quedar como una cajita chica a mitad
            de la sección Suscripción (como estaba antes): un comprobante
            esperando revisión, o un cobro pendiente/vencido sin resolver.
            Sin esto no hay nada que requiera una decisión del admin ahora
            mismo, así que la tarjeta directamente no se muestra. Nunca se
            muestra en una cuenta de prueba (esPrueba) — si tiene un
            cobroPendiente igual es porque es un dato viejo de antes de
            marcarla prueba, no algo real que cobrarle hoy. */}
        {!c.esPrueba && c.cobroPendiente && (
          <div className={`rounded-xl border p-4 ${c.cobroPendiente.pagoPendienteRevision ? "border-violet-500/25 bg-violet-500/5" : c.estado === "vencido" ? "border-red-500/25 bg-red-500/5" : "border-amber-500/25 bg-amber-500/5"}`}>
            {c.cobroPendiente.pagoPendienteRevision ? (
              <>
                <p className="text-sm font-bold text-violet-300 flex items-center gap-1.5">📎 Comprobante nuevo — pendiente de revisar</p>
                <p className="text-xs text-[var(--c-text2)] mt-1">{formatCLP(c.cobroPendiente.monto)}{c.cobroPendiente.referencia ? ` · Ref. ${c.cobroPendiente.referencia}` : ""}</p>
              </>
            ) : (
              <>
                <p className={`text-sm font-bold flex items-center gap-1.5 ${c.estado === "vencido" ? "text-red-400" : "text-[var(--c-warning)]"}`}>
                  {c.estado === "vencido" ? "⚠️ Cobro vencido" : "💰 Cobro pendiente"} — {formatCLP(c.cobroPendiente.monto)}
                </p>
                <p className="text-xs text-[var(--c-text2)] mt-1">
                  {c.estado === "vencido" ? `Venció ${fmtDate(c.cobroPendiente.fechaVencimiento)}${diasAtraso ? ` · ${diasAtraso}d de atraso` : ""}` : `Vence ${fmtDate(c.cobroPendiente.fechaVencimiento)}`}
                  {c.cobroPendiente.referencia ? ` · Ref. ${c.cobroPendiente.referencia}` : ""}
                </p>
              </>
            )}

            {showRevisar && c.cobroPendiente.pagoPendienteRevision ? (
              <div className="mt-3">
                <FormRevisarComprobante
                  pagoId={c.cobroPendiente.pagoPendienteRevision.id}
                  comprobanteUrl={c.cobroPendiente.pagoPendienteRevision.comprobanteUrl}
                  monto={c.cobroPendiente.monto}
                  montoDetectadoIA={c.cobroPendiente.pagoPendienteRevision.montoDetectadoIA}
                  onClose={() => setShowRevisar(false)}
                />
              </div>
            ) : showPago && !c.cobroPendiente.pagoPendienteRevision ? (
              <div className="mt-3">
                <FormPago cobro={c.cobroPendiente} onClose={() => setShowPago(false)} />
              </div>
            ) : (
              <button
                onClick={() => c.cobroPendiente!.pagoPendienteRevision ? setShowRevisar(true) : setShowPago(true)}
                disabled={pending}
                className={`mt-3 w-full h-10 text-sm font-bold rounded-xl transition-all disabled:opacity-50 ${c.cobroPendiente.pagoPendienteRevision ? "bg-violet-500 hover:bg-violet-400 text-white" : "bg-emerald-500 hover:bg-emerald-400 text-white"}`}>
                {c.cobroPendiente.pagoPendienteRevision ? "Revisar comprobante" : "Registrar pago"}
              </button>
            )}
          </div>
        )}

        {/* Resumen de cuenta — todos los datos de la suscripción en una
            sola tarjeta (antes era un grid suelto + una caja ámbar aparte
            para el cobro próximo), mismo patrón que la ficha de Cuentas
            por cobrar. */}
        {c.suscripcionId ? (
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-[var(--c-text)]">Resumen de cuenta</p>
              <button onClick={() => setShowEditar(!showEditar)} className="text-xs text-sky-400 hover:text-sky-300">✎ Editar suscripción</button>
            </div>

            {showEditar && <div className="mb-3"><FormEditarSuscripcion c={c} planes={planes} onClose={() => setShowEditar(false)} /></div>}

            <div className="bg-[var(--c-card2)] border border-[var(--c-border)] rounded-xl p-4 space-y-2">
              {[
                { label: "Plan actual", val: c.planLabel },
                { label: "Precio", val: precioMostrado(c) },
                { label: "Estado", val: cfg.label },
                { label: "Renovación automática", val: c.renovacionAutomatica ? "Activada" : "Desactivada" },
                c.estado === "prueba_gratuita"
                  ? { label: "Tiempo restante de prueba", val: diasRestantesPrueba !== null ? `${diasRestantesPrueba}d` : "—" }
                  : c.estado === "vencido"
                  ? { label: "Días de atraso", val: diasAtraso !== null ? `${diasAtraso}d` : "—", color: "text-red-400" }
                  : { label: "Días para renovar", val: diasParaRenovar !== null ? `${diasParaRenovar}d` : "—" },
                { label: c.estado === "prueba_gratuita" ? "Fecha de emisión" : "Próximo cobro", val: fmtDate(c.estado === "prueba_gratuita" ? c.fechaFinPrueba : c.fechaProximoCobro) },
              ].map(r => (
                <div key={r.label} className="flex items-center justify-between py-1 border-b border-[var(--c-border)] last:border-0 text-xs">
                  <span className="text-[var(--c-text4)]">{r.label}</span>
                  <span className={`font-semibold ${r.color ?? "text-[var(--c-text)]"}`}>{r.val}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <p className="text-xs text-[var(--c-text4)] mb-2">Sin suscripción configurada.</p>
            <button onClick={crearSuscripcion} disabled={pending}
              className="text-xs text-sky-400 hover:text-sky-300">+ Crear suscripción</button>
          </div>
        )}

        {/* Historial de pagos y cobros — separado de la actividad de
            auditoría de abajo, para no tener que buscar "qué pagó" entre
            suspensiones y cambios de plan. */}
        <div>
          <button onClick={() => setShowHistorialPagos(!showHistorialPagos)}
            className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1">
            🧾 Historial de pagos y cobros {showHistorialPagos ? "▲" : "▼"}
          </button>
          {showHistorialPagos && (
            <div className="mt-2 space-y-1.5">
              {historialPagos.length === 0 ? <p className="text-xs text-[var(--c-text4)]">Sin movimientos registrados.</p> : (
                historialPagos.map((h, i) => (
                  <div key={i} className="flex items-center justify-between bg-[var(--c-card2)] rounded-lg px-3 py-1.5 text-xs gap-2">
                    <div className="min-w-0">
                      <p className="text-[var(--c-text)] font-semibold truncate">{h.monto !== null ? `${formatCLP(h.monto)} · ` : ""}{h.label}</p>
                      <p className="text-[var(--c-text4)]">
                        {fmtDate(h.fecha)}
                        {h.href && <a href={h.href} target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:text-sky-300 ml-1.5">Ver comprobante</a>}
                      </p>
                    </div>
                    <span className={`font-semibold whitespace-nowrap flex-shrink-0 ${h.badgeColor}`}>{h.badge}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Actividad de la cuenta — eventos de auditoría (suspensiones,
            cambios de plan, transiciones automáticas). */}
        <div>
          <button onClick={() => setShowActividad(!showActividad)}
            className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1">
            📋 Actividad de la cuenta {showActividad ? "▲" : "▼"}
          </button>
          {showActividad && (
            <div className="mt-2 space-y-1.5">
              {historialActividad.length === 0 ? <p className="text-xs text-[var(--c-text4)]">Sin eventos registrados.</p> : (
                historialActividad.map((h, i) => (
                  <div key={i} className="flex items-center justify-between bg-[var(--c-card2)] rounded-lg px-3 py-1.5 text-xs gap-2">
                    <div className="min-w-0">
                      <p className="text-[var(--c-text)] font-semibold truncate">{h.label}</p>
                      <p className="text-[var(--c-text4)]">{fmtDate(h.fecha)}</p>
                    </div>
                    <span className={`font-semibold whitespace-nowrap flex-shrink-0 ${h.badgeColor}`}>{h.badge}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Salud y uso — colapsada por default: es contexto de si usa la
            plataforma, no algo que exija una decisión ahora mismo. */}
        <div>
          <button onClick={() => setShowSalud(!showSalud)}
            className="text-xs font-bold text-[var(--c-text)] flex items-center gap-1">
            📊 Salud y uso {showSalud ? "▲" : "▼"}
          </button>
          {showSalud && (
            <div className="mt-3">
              <div className="mb-3">
                <p className="text-[11px] text-[var(--c-text4)] mb-1">Salud del cliente</p>
                <p className={`text-2xl font-black ${saludColor(c.salud)}`}>{c.salud}%</p>
                <p className={`text-xs font-semibold ${saludColor(c.salud)}`}>{saludLabel(c.salud)}</p>
                <div className="mt-1.5 h-1.5 rounded-full bg-white/8 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${c.salud}%`, background: saludBar(c.salud) }} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  ["Último acceso", c.ultimoAcceso ? `Hace ${c.diasSinAcceso}d` : "Nunca"],
                  ["Movimientos", c.movimientos],
                  ["Productos", c.productos],
                  ["Clientes", c.clientesCount],
                  ["Ventas registradas", c.ventas],
                  ["Equipo (usuarios)", c.equipo],
                ].map(([k, v]) => (
                  <div key={k as string} className="bg-[var(--c-card2)] rounded-lg p-2">
                    <p className="text-[var(--c-text4)]">{k}</p>
                    <p className="text-[var(--c-text)] font-bold mt-0.5">{v}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Acciones — separadas en "Contactar" (rutinarias, bajo riesgo) y
            "Gestión de cuenta" (menos frecuentes, cambian el estado de la
            suscripción) para que Suspender/Cancelar no quede con el mismo
            peso visual que WhatsApp/Email. La acción principal (Revisar
            comprobante / Registrar pago) ya vive arriba en "Atención
            ahora" — no se repite acá. */}
        <div>
          <p className="text-xs font-bold text-[var(--c-text)] mb-2">Contactar</p>
          <div className="grid grid-cols-3 gap-2">
            <button onClick={invitar} disabled={pending}
              className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-[var(--c-card2)] border border-[var(--c-border)] hover:bg-[var(--c-hover)] transition-all disabled:opacity-50">
              <span className="text-lg">✉️</span>
              <span className="text-[9px] font-semibold text-center text-sky-400">{c.cuentaAcceso === "sin_invitar" ? "Enviar invitación" : "Reenviar invitación"}</span>
            </button>
            <button onClick={contactarWhatsapp}
              className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-[var(--c-card2)] border border-[var(--c-border)] hover:bg-[var(--c-hover)] transition-all">
              <span className="text-lg">💬</span>
              <span className="text-[9px] font-semibold text-center text-emerald-400">WhatsApp</span>
            </button>
            <button onClick={contactarEmail}
              className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-[var(--c-card2)] border border-[var(--c-border)] hover:bg-[var(--c-hover)] transition-all">
              <span className="text-lg">📧</span>
              <span className="text-[9px] font-semibold text-center text-sky-400">Escribir correo</span>
            </button>
          </div>

          <p className="text-xs font-bold text-[var(--c-text)] mb-2 mt-4">Gestión de cuenta</p>
          <div className="grid grid-cols-3 gap-2">
            <button onClick={toggleSuspender} disabled={pending}
              className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-[var(--c-card2)] border border-[var(--c-border)] hover:bg-[var(--c-hover)] transition-all disabled:opacity-50">
              <span className="text-lg">🚫</span>
              <span className={`text-[9px] font-semibold text-center ${estaInactivo ? "text-emerald-400" : "text-red-400"}`}>{estaInactivo ? "Reactivar" : "Suspender"}</span>
            </button>
            {c.estado !== "cancelado" && (
              <button onClick={cancelar} disabled={pending}
                className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-[var(--c-card2)] border border-[var(--c-border)] hover:bg-[var(--c-hover)] transition-all disabled:opacity-50">
                <span className="text-lg">✕</span>
                <span className="text-[9px] font-semibold text-center text-zinc-400">Cancelar</span>
              </button>
            )}
            {c.suscripcionId && (
              <button onClick={toggleEsPrueba} disabled={pending}
                className="flex flex-col items-center gap-1 p-2.5 rounded-xl bg-[var(--c-card2)] border border-[var(--c-border)] hover:bg-[var(--c-hover)] transition-all disabled:opacity-50">
                <span className="text-lg">🧪</span>
                <span className={`text-[9px] font-semibold text-center ${c.esPrueba ? "text-purple-400" : "text-[var(--c-text3)]"}`}>{c.esPrueba ? "Quitar prueba" : "Marcar prueba"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Notas internas */}
        <div>
          <p className="text-xs font-bold text-[var(--c-text)] mb-2">Notas internas</p>
          <textarea value={nota} onChange={e => setNota(e.target.value)} rows={3} placeholder="Notas sobre este cliente..."
            className="w-full bg-[var(--c-input)] border border-[var(--c-border)] rounded-xl px-3 py-2 text-xs text-[var(--c-text)] outline-none focus:border-sky-500 resize-none placeholder:text-[var(--c-text4)]" />
          <button onClick={guardarNota} disabled={pending}
            className="mt-1.5 text-xs text-sky-400 hover:text-sky-300 disabled:opacity-50">Guardar nota</button>
        </div>
      </div>
    </div>
  )
}

export function ClientesAdminClient({ clientes, metricas, alertas, planes, datosBancarios }: { clientes: Cliente[]; metricas: Metricas; alertas: Alerta[]; planes: PlanDTO[]; datosBancarios: DatosBancariosDTO }) {
  const [filtro, setFiltro] = useState<Filtro>("todos")
  const [busqueda, setBusqueda] = useState("")
  const [orden, setOrden] = useState<"urgencia" | "deuda" | "atraso">("urgencia")
  const [selected, setSelected] = useState<Cliente | null>(null)
  // Id del cliente para el que el panel debe abrir directo en "Revisar
  // comprobante" (ver ícono 🧾 de vista previa en la fila) — se limpia en
  // cualquier otra forma de abrir el panel, para que no quede "pegado" al
  // reabrir un cliente distinto.
  const [autoRevisarId, setAutoRevisarId] = useState<string | null>(null)
  const [showNuevo, setShowNuevo] = useState(false)
  const [showPlanes, setShowPlanes] = useState(false)
  const [showBancarios, setShowBancarios] = useState(false)

  const filtrados = useMemo(() => {
    let list = clientes
    // "con_comprobante" no es un estado — un comprobante pendiente de
    // revisar puede darse con el cliente en "pendiente" o "vencido", así
    // que es un filtro aparte, no un valor más de c.estado.
    if (filtro === "con_comprobante") list = list.filter(c => !!c.cobroPendiente?.pagoPendienteRevision)
    else if (filtro !== "todos") list = list.filter(c => c.estado === filtro)
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase()
      list = list.filter(c =>
        c.nombre.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || (c.negocio?.toLowerCase().includes(q)) ||
        // Código de referencia (el que ve el cliente en "Mi suscripción" y
        // puede usar como glosa al transferir) — se busca tanto en el cobro
        // pendiente actual como en los ya resueltos, por si transfiere tarde
        // referenciando uno viejo.
        c.cobroPendiente?.referencia?.toLowerCase().includes(q) ||
        c.historialCobros.some(h => h.referencia?.toLowerCase().includes(q))
      )
    }
    return list
  }, [clientes, filtro, busqueda])

  // "urgencia" (default) respeta el orden con el que ya llega la lista —
  // prioridadUrgenciaCliente en page.tsx. Los otros dos son para cuando
  // querés escanear primero a quién le debés poner el ojo por plata (no por
  // tipo de estado): mayor deuda o más días de atraso. Sort estable
  // (ES2019+): dentro de un mismo monto/atraso, se mantiene el orden base.
  const ordenados = useMemo(() => {
    if (orden === "urgencia") return filtrados
    const list = [...filtrados]
    if (orden === "deuda") list.sort((a, b) => saldoPendienteDe(b) - saldoPendienteDe(a))
    else list.sort((a, b) => (diasAtrasoDe(b) ?? -1) - (diasAtrasoDe(a) ?? -1))
    return list
  }, [filtrados, orden])

  const selectedUpdated = selected ? clientes.find(c => c.id === selected.id) ?? selected : null

  function exportarCSV() {
    const headers = ["Negocio", "Nombre", "Email", "Teléfono", "Estado", "Plan", "Precio plan", "Próximo cobro / fecha de emisión", "Monto adeudado", "Días de atraso", "Último acceso", "Salud", "Equipo", "Cuenta"]
    const filas = ordenados.map(c => {
      const fechaRelevante = c.estado === "prueba_gratuita" ? c.fechaFinPrueba : c.fechaProximoCobro
      const atraso = diasAtrasoDe(c)
      return [
        c.negocio ?? "", c.nombre, c.email, c.telefono ?? "",
        ESTADO_CFG[c.estado]?.label ?? c.estado, c.planLabel, String(c.precioPlan),
        fmtDate(fechaRelevante), String(saldoPendienteDe(c)), atraso !== null ? String(atraso) : "",
        c.diasSinAcceso === null ? "Nunca" : String(c.diasSinAcceso), String(c.salud), String(c.equipo),
        ACCESO_CFG[c.cuentaAcceso].label,
      ]
    })
    const esc = (v: string) => /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
    // BOM al inicio: sin esto Excel abre los acentos como caracteres sueltos
    // en vez de interpretar el archivo como UTF-8.
    const csv = "﻿" + [headers, ...filas].map(fila => fila.map(esc).join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `clientes-nelyx-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const conComprobante = useMemo(() => clientes.filter(c => !!c.cobroPendiente?.pagoPendienteRevision).length, [clientes])

  const TABS: { key: Filtro; label: string; count: number }[] = [
    { key: "todos", label: "Todos", count: metricas.total },
    { key: "con_comprobante", label: "📎 Con comprobante", count: conComprobante },
    { key: "prueba_gratuita", label: "Prueba gratuita", count: metricas.enPrueba },
    { key: "al_dia", label: "Al día", count: metricas.activos },
    { key: "pendiente", label: "Pendientes", count: metricas.pendientes },
    { key: "proximo_vencer", label: "Próximos a vencer", count: metricas.proximosVencer },
    { key: "vencido", label: "Vencidos", count: metricas.vencidos },
    { key: "suspendido", label: "Suspendidos", count: metricas.suspendidos },
  ]

  function seleccionarPorId(id: string) {
    const c = clientes.find(x => x.id === id)
    if (c) { setSelected(c); setAutoRevisarId(null) }
  }

  return (
    <div className="space-y-4 animate-fade-up pb-6">
      {showNuevo && <FormNuevoCliente planes={planes} onClose={() => setShowNuevo(false)} />}
      {showPlanes && <ModalGestionarPlanes planes={planes} onClose={() => setShowPlanes(false)} />}
      {showBancarios && <ModalDatosBancarios datos={datosBancarios} onClose={() => setShowBancarios(false)} />}

      {/* Header */}
      <div className="flex flex-col gap-3">
        <Link href="/dashboard/resumen" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--c-text3)] hover:text-sky-400 transition-colors w-fit">
          ← Volver al Dashboard
          <SincronizarPendiente />
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--c-text)] tracking-tight">Clientes NELYX</h1>
            <p className="text-sm text-[var(--c-text3)] mt-0.5">Panel administrativo de suscripciones — solo visible para ti.</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <div className="relative">
              <input value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Buscar cliente o código..."
                className="h-9 pl-8 pr-4 w-full sm:w-48 bg-[var(--c-card)] border border-[var(--c-border)] rounded-xl text-sm text-[var(--c-text)] outline-none focus:border-sky-500 placeholder:text-[var(--c-text4)]" />
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--c-text4)] text-sm">🔍</span>
            </div>
            <button onClick={() => setShowBancarios(true)}
              className="h-9 px-4 border border-[var(--c-border)] text-[var(--c-text2)] hover:bg-[var(--c-hover)] text-sm font-semibold rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap">
              🏦 Datos bancarios
            </button>
            <button onClick={() => setShowPlanes(true)}
              className="h-9 px-4 border border-[var(--c-border)] text-[var(--c-text2)] hover:bg-[var(--c-hover)] text-sm font-semibold rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap">
              ⚙️ Gestionar planes
            </button>
            <button onClick={() => setShowNuevo(true)}
              className="h-9 px-4 bg-sky-500 hover:bg-sky-400 text-white text-sm font-bold rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap">
              + Nuevo cliente
            </button>
          </div>
        </div>
      </div>

      <AlertasBanner alertas={alertas} onSelect={seleccionarPorId} />

      {/* Metrics — antes había 3 tarjetas más (Clientes al día, En prueba
          gratuita, Próximos vencimientos) que repetían el mismo número que
          ya muestran las pestañas de la tabla, justo abajo. "Cuentas por
          cobrar" y "MRR" se muestran una al lado de la otra a propósito:
          son números distintos (plata que te deben HOY vs. ingreso
          recurrente esperado) y antes se podían confundir. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard icon="⚠️" label="Pendientes y vencidos" value={String(metricas.pagosPendientes)} sub={metricas.pagosPendientes === 1 ? "cliente" : "clientes"} />
        <MetricCard icon="🧾" label="Cuentas por cobrar" value={formatCLP(metricas.montoPendiente)} sub="Plata que te deben ahora" subColor="text-red-400" />
        <MetricCard icon="💰" label="MRR" value={formatCLP(metricas.mrr)} sub="Ingreso mensual recurrente" subColor="text-emerald-400" />
        <MetricCard icon="🔄" label="Tasa de renovación" value={`${metricas.tasaRenovacion}%`} sub={metricas.tasaRenovacion >= 80 ? "Excelente" : "A mejorar"} subColor={metricas.tasaRenovacion >= 80 ? "text-emerald-400" : "text-[var(--c-warning)]"} />
      </div>

      <AntiguedadMora clientes={clientes} />

      {/* Lista — a lo ancho completo. El detalle ya no se incrusta al lado
          (columna angosta de 340px en desktop) ni abajo (bottom sheet en
          celular) — ahora se abre en un panel lateral de 460px que se
          desliza desde la derecha, mismo patrón que Cuentas por cobrar,
          Productos y Deudas. */}
        <div className="bg-[var(--c-card)] border border-[var(--c-border)] rounded-2xl overflow-hidden">
          {/* Tabs */}
          <div className="flex items-center gap-1 px-4 pt-3 overflow-x-auto">
            {TABS.map(t => (
              <button key={t.key} onClick={() => setFiltro(t.key)}
                className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap outline-none focus:outline-none border ${filtro === t.key ? "bg-sky-500/10 text-sky-400 border-sky-500/20" : "border-transparent text-[var(--c-text4)] hover:text-[var(--c-text)]"}`}>
                {t.label}
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${filtro === t.key ? "bg-sky-500/20" : "bg-white/5"}`}>{t.count}</span>
              </button>
            ))}
          </div>

          {/* Orden + exportar — afecta tabla y cards por igual */}
          <div className="flex items-center justify-between gap-2 px-4 pt-2.5 flex-wrap">
            <select value={orden} onChange={e => setOrden(e.target.value as typeof orden)}
              className="h-8 px-2 text-[11px] bg-[var(--c-card2)] border border-[var(--c-border)] rounded-lg text-[var(--c-text2)] outline-none focus:border-sky-500">
              <option value="urgencia">Ordenar: urgencia (por defecto)</option>
              <option value="deuda">Ordenar: mayor deuda primero</option>
              <option value="atraso">Ordenar: mayor atraso primero</option>
            </select>
            <button onClick={exportarCSV} disabled={ordenados.length === 0}
              className="h-8 px-3 text-[11px] border border-[var(--c-border)] text-[var(--c-text2)] hover:bg-[var(--c-hover)] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg font-semibold flex items-center gap-1.5 whitespace-nowrap">
              ⬇️ Exportar CSV
            </button>
          </div>

          {/* Tabla — desktop / tablet */}
          <div className="hidden md:block mt-3 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--c-border2)]">
                  {["Cliente", "Estado", "Cuenta", "Plan", "Inicio", "Próximo cobro", "Monto", "Equipo", "Salud", "Último acceso", ""].map(h => (
                    <th key={h} className="text-left text-[var(--c-text4)] font-semibold px-4 py-2.5 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--c-border2)]">
                {ordenados.length === 0 ? (
                  <tr><td colSpan={11} className="text-center py-10 text-[var(--c-text4)]">Sin clientes</td></tr>
                ) : ordenados.map((c, idx) => {
                  const cfg = ESTADO_CFG[c.estado] ?? ESTADO_CFG.al_dia
                  const isSelected = selectedUpdated?.id === c.id
                  const fechaRelevante = c.estado === "prueba_gratuita" ? c.fechaFinPrueba : c.fechaProximoCobro
                  const atraso = diasAtrasoDe(c)
                  const comprobantePendiente = c.cobroPendiente?.pagoPendienteRevision ?? null
                  // La vista previa del comprobante puede medir ~190px de
                  // alto (imagen + texto) — para las últimas filas no hay
                  // espacio abajo antes del borde redondeado de la tarjeta
                  // (que recorta con overflow-hidden), así que ahí se abre
                  // hacia arriba en vez de hacia abajo.
                  const previewHaciaArriba = idx >= ordenados.length - 2
                  return (
                    <tr key={c.id} onClick={() => { setSelected(isSelected ? null : c); setAutoRevisarId(null) }}
                      className={`cursor-pointer transition-all ${isSelected ? "bg-sky-500/5" : "hover:bg-[var(--c-hover)]"}`}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black text-[var(--c-text)] flex-shrink-0"
                            style={{background:"linear-gradient(135deg,#3b82f6,#8b5cf6)"}}>
                            {initials(c.nombre)}
                          </div>
                          <div>
                            <p className="font-semibold text-[var(--c-text)] whitespace-nowrap">{c.negocio ?? c.nombre}</p>
                            <p className="text-[var(--c-text4)]">{c.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap ${cfg.cls}`}>{cfg.label}</span>
                          {c.esPrueba && <span className="px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap bg-purple-500/10 text-purple-400 border-purple-500/20">🧪</span>}
                          {c.cobroPendiente?.pagoPendienteRevision && (
                            <span title="Comprobante pendiente de revisar"
                              className="px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap bg-violet-500/10 text-violet-400 border-violet-500/20">
                              📎 {c.cobroPendiente.referencia?.replace(/^NLX-/, "")}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap ${ACCESO_CFG[c.cuentaAcceso].cls}`}>{ACCESO_CFG[c.cuentaAcceso].label}</span>
                      </td>
                      <td className="px-4 py-3 text-[var(--c-text2)] whitespace-nowrap">{c.planLabel}</td>
                      <td className="px-4 py-3 text-[var(--c-text2)] whitespace-nowrap">{fmtDate(c.fechaInicio)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className={c.estado === "vencido" ? "text-red-400 font-semibold" : c.estado === "proximo_vencer" ? "text-orange-400 font-semibold" : "text-[var(--c-text2)]"}>
                          {fmtDate(fechaRelevante)}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-[var(--c-text2)]">{precioMostrado(c)}</p>
                        {!c.esPrueba && c.cobroPendiente && (
                          <p className={`text-[10px] font-semibold ${c.estado === "vencido" ? "text-red-400" : "text-[var(--c-warning)]"}`}>
                            Debe {formatCLP(saldoPendienteDe(c))}{atraso ? ` · ${atraso}d` : ""}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[var(--c-text2)] whitespace-nowrap">{c.equipo > 0 ? `👤 ${c.equipo}` : "—"}</td>
                      <td className="px-4 py-3"><SaludBar value={c.salud} /></td>
                      <td className="px-4 py-3 text-[var(--c-text2)] whitespace-nowrap">
                        {c.diasSinAcceso === null ? "Nunca" : c.diasSinAcceso === 0 ? "Hoy" : c.diasSinAcceso === 1 ? "Hace 1 día" : `Hace ${c.diasSinAcceso} días`}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {comprobantePendiente && (
                            <div className="relative group">
                              <button onClick={e => { e.stopPropagation(); setSelected(c); setAutoRevisarId(c.id) }} title="Ver comprobante"
                                className="w-7 h-7 flex items-center justify-center rounded-lg text-sm hover:bg-[var(--c-hover)]">🧾</button>
                              {/* Vista previa al pasar el mouse — en celular no hay
                                  hover, así que ahí el ícono solo funciona por click
                                  (abre el panel directo en "Revisar comprobante"). */}
                              {/* pointer-events-none: es solo informativa (la
                                  acción es el click en el ícono) — sin esto,
                                  al estar debajo de la fila tapaba el mouse
                                  sobre la fila siguiente de la tabla. */}
                              <div className={`hidden group-hover:block absolute right-0 z-20 w-48 p-1.5 bg-[var(--c-card)] border border-[var(--c-border)] rounded-xl shadow-xl text-left normal-case pointer-events-none ${previewHaciaArriba ? "bottom-full mb-1" : "top-full mt-1"}`}>
                                {comprobantePendiente.comprobanteUrl && esImagenUrl(comprobantePendiente.comprobanteUrl) ? (
                                  <>
                                    {/* eslint-disable-next-line @next/next/no-img-element -- comprobante subido por el cliente, no una imagen propia del sitio */}
                                    <img src={comprobantePendiente.comprobanteUrl} alt="Comprobante de pago" className="w-full max-h-40 object-contain rounded-lg" />
                                    <p className="text-[10px] text-[var(--c-text4)] mt-1 text-center">{formatCLP(saldoPendienteDe(c))}</p>
                                  </>
                                ) : comprobantePendiente.comprobanteUrl ? (
                                  <p className="text-[11px] text-[var(--c-text2)] p-1">📄 Comprobante en PDF</p>
                                ) : (
                                  <p className="text-[11px] text-[var(--c-text2)] p-1">El comprobante ya no está disponible (se borra a los 5 días) — el monto sigue pendiente de confirmar</p>
                                )}
                              </div>
                            </div>
                          )}
                          <button onClick={e => { e.stopPropagation(); abrirWhatsapp(c) }} disabled={!c.telefono}
                            title={c.telefono ? "Escribir por WhatsApp" : "Sin teléfono registrado"}
                            className="w-7 h-7 flex items-center justify-center rounded-lg text-sm hover:bg-[var(--c-hover)] disabled:opacity-25 disabled:cursor-not-allowed">📱</button>
                          <button onClick={e => { e.stopPropagation(); abrirEmail(c) }} title="Escribir por correo"
                            className="w-7 h-7 flex items-center justify-center rounded-lg text-sm hover:bg-[var(--c-hover)]">✉️</button>
                          <button onClick={e => { e.stopPropagation(); setSelected(isSelected ? null : c); setAutoRevisarId(null) }} title="Ver detalle"
                            className="w-7 h-7 flex items-center justify-center text-[var(--c-text4)] hover:text-[var(--c-text)] text-base">···</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Cards — mobile */}
          <div className="md:hidden mt-3 px-3 pb-3 space-y-2">
            {ordenados.length === 0 ? (
              <p className="text-center py-10 text-[var(--c-text4)] text-sm">Sin clientes</p>
            ) : ordenados.map(c => {
              const cfg = ESTADO_CFG[c.estado] ?? ESTADO_CFG.al_dia
              const fechaRelevante = c.estado === "prueba_gratuita" ? c.fechaFinPrueba : c.fechaProximoCobro
              return (
                <button key={c.id} onClick={() => { setSelected(c); setAutoRevisarId(null) }}
                  className="w-full text-left bg-[var(--c-card2)] border border-[var(--c-border)] rounded-xl p-3 active:bg-[var(--c-hover)] transition-all">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black text-[var(--c-text)] flex-shrink-0"
                        style={{background:"linear-gradient(135deg,#3b82f6,#8b5cf6)"}}>
                        {initials(c.nombre)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--c-text)] text-sm truncate">{c.negocio ?? c.nombre}</p>
                        <p className="text-[var(--c-text4)] text-[11px] truncate">{c.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {c.esPrueba && <span className="px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap bg-purple-500/10 text-purple-400 border-purple-500/20">🧪</span>}
                      {c.cobroPendiente?.pagoPendienteRevision && (
                        <span className="px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap bg-violet-500/10 text-violet-400 border-violet-500/20">📎</span>
                      )}
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap ${cfg.cls}`}>{cfg.label}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-2.5 text-[11px]">
                    <span className="text-[var(--c-text3)]">{c.planLabel} · {precioMostrado(c)}</span>
                    <span className={c.estado === "vencido" ? "text-red-400 font-semibold" : c.estado === "proximo_vencer" ? "text-orange-400 font-semibold" : "text-[var(--c-text4)]"}>
                      {fmtDate(fechaRelevante)}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {ordenados.length > 0 && (
            <div className="px-4 py-3 border-t border-[var(--c-border2)] text-xs text-[var(--c-text4)]">
              Mostrando {ordenados.length} de {metricas.total} clientes
            </div>
          )}
        </div>

      {/* Ficha del cliente — panel lateral */}
      <PanelLateral abierto={!!selectedUpdated} onClose={() => { setSelected(null); setAutoRevisarId(null) }}>
        {selectedUpdated && (
          // key remonta el panel al cambiar de cliente — evita que
          // showPago/showEditar/nota queden pegados del cliente anterior
          // (mismo fix que ClientePanel/ProveedorPanel).
          <DetailPanel key={selectedUpdated.id} c={selectedUpdated} planes={planes}
            onClose={() => { setSelected(null); setAutoRevisarId(null) }}
            abrirRevisarAlMontar={autoRevisarId === selectedUpdated.id} />
        )}
      </PanelLateral>
    </div>
  )
}
