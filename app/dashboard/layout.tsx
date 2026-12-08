import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { Sidebar } from "@/components/dashboard/sidebar"
import { Header } from "@/components/dashboard/header"
import { PermisoNotificacionesModal } from "@/components/notificaciones/permiso-modal"
import { AutoReparadorPush } from "@/components/notificaciones/auto-reparador-push"
import { AutoRevalidarReconexion } from "@/components/dashboard/auto-revalidar-reconexion"
import { AutoRevalidarPermisos } from "@/components/dashboard/auto-revalidar-permisos"
import { ChatSoporteWidget } from "@/components/soporte/chat-widget"
import { ActualizacionDisponible } from "@/components/shared/actualizacion-disponible"
import { FeedbackAcciones } from "@/components/shared/feedback-acciones"
import { NavegacionProvider } from "@/components/dashboard/navegacion-provider"
import { ContenidoDashboard } from "@/components/dashboard/contenido-dashboard"
import { db } from "@/lib/db"
import { tieneAcceso, esSoloLectura } from "@/lib/permisos"

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session) redirect("/auth/login")
  const notifCfg = await db.notificacionConfig.findUnique({ where: { userId: session.user.id }, select: { permisoPedido: true } })

  // Módulos permitidos frescos — nunca los del JWT (que solo se calculan
  // al iniciar sesión y quedarían viejos si el dueño cambia los permisos
  // de un empleado mientras ese empleado sigue conectado).
  let modulosPermitidos: string[] | null = null
  if (session.user.empleadoId) {
    const empleado = await db.user.findUnique({ where: { id: session.user.empleadoId }, select: { modulosPermitidos: true } })
    modulosPermitidos = empleado?.modulosPermitidos ?? []
  }

  return (
    <NavegacionProvider>
      {/* h-dvh (no min-h-screen) + overflow-hidden: ancla la altura total
          al viewport real (incluye el alto dinámico en mobile, con la
          barra del navegador entrando y saliendo) en vez de solo poner un
          mínimo — sin esto, nada obligaba a los hijos a quedarse dentro de
          esa altura, así que la página entera (Sidebar incluido) crecía
          según el contenido de cada módulo y terminaba scrolleando el
          documento completo en vez de solo el área de contenido. */}
      <div className="flex h-dvh overflow-hidden" style={{ backgroundColor: "var(--c-bg)" }}>
        <Sidebar userRole={session.user.role} modulosPermitidos={modulosPermitidos} esEmpleado={session.user.esEmpleado} />
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          <Header session={session} />
          <ContenidoDashboard>{children}</ContenidoDashboard>
        </div>
        <PermisoNotificacionesModal yaPedido={notifCfg?.permisoPedido ?? false} />
        <AutoReparadorPush />
        <AutoRevalidarReconexion />
        <AutoRevalidarPermisos esEmpleado={session.user.esEmpleado} />
        <ActualizacionDisponible />
        <FeedbackAcciones />
        {session.user.role !== "ADMIN" && tieneAcceso(modulosPermitidos, "soporte") && (
          <ChatSoporteWidget soloLectura={esSoloLectura(modulosPermitidos, "soporte")} />
        )}
      </div>
    </NavegacionProvider>
  )
}
