"use server"
import { headers } from "next/headers"
import * as Sentry from "@sentry/nextjs"
import { track } from "@vercel/analytics/server"
import { db } from "@/lib/db"
import { enviarEmail } from "@/lib/email"
import { notificar } from "@/lib/notificaciones"

// Única Server Action de este proyecto que se llama SIN sesión, a
// propósito: vive en /presentacion (pública, ver middleware.ts) y es la
// forma de que alguien deje sus datos sin pasar por WhatsApp. Por eso
// tiene su propio rate limit por IP (mismo patrón que
// solicitarResetPassword en password-reset-acciones.ts) — ningún otro
// archivo de acciones necesita esto porque todos los demás ya están
// detrás de getSession()/getSessionEscritura().
const MAX_SOLICITUDES_POR_IP = 5
const VENTANA_IP_MINUTOS = 60

async function ipActual(): Promise<string> {
  const h = await headers()
  const xff = h.get("x-forwarded-for")
  if (xff) return xff.split(",")[0].trim()
  return h.get("x-real-ip")?.trim() || "desconocida"
}

export type SolicitudDemoInput = { nombre: string; local: string; telefono: string; correo: string }

export async function solicitarDemo(input: SolicitudDemoInput): Promise<{ ok: boolean; mensaje: string }> {
  const nombre = input.nombre.trim().slice(0, 100)
  const local = input.local.trim().slice(0, 100)
  const telefono = input.telefono.trim().slice(0, 30)
  const correo = input.correo.trim().slice(0, 150)
  const MENSAJE_OK = "¡Listo! Te vamos a contactar a la brevedad."

  if (!nombre || !local || !telefono || !correo) {
    return { ok: false, mensaje: "Completa todos los campos." }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    return { ok: false, mensaje: "Ese correo no parece válido." }
  }

  const ip = await ipActual()
  if (ip !== "desconocida") {
    await db.intentoSolicitudDemo.create({ data: { ip } }).catch(() => {})
    // Limpieza oportunista, igual que IntentoResetPassword — no amerita
    // un cron aparte solo para esta tabla chica.
    if (Math.random() < 0.05) {
      const haceUnaSemana = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      await db.intentoSolicitudDemo.deleteMany({ where: { createdAt: { lt: haceUnaSemana } } }).catch(() => {})
    }

    const desde = new Date(Date.now() - VENTANA_IP_MINUTOS * 60 * 1000)
    const intentos = await db.intentoSolicitudDemo.count({ where: { ip, createdAt: { gte: desde } } })
    // Mismo mensaje de éxito aunque esté limitado — no hay nada que
    // "delatar" acá (no es como el reset de contraseña, donde confirmar
    // o no ya es información), pero tampoco hace falta avisarle a quien
    // esté mandando spam que lo estamos frenando.
    if (intentos > MAX_SOLICITUDES_POR_IP) return { ok: true, mensaje: MENSAJE_OK }
  }

  try {
    const admins = await db.user.findMany({ where: { rol: "ADMIN", cuentaPrincipalId: null }, select: { id: true, email: true } })
    await Promise.all(admins.map(async (admin) => {
      await notificar({
        userId: admin.id,
        categoria: "soporte",
        prioridad: "alta",
        titulo: `🎉 Nueva solicitud de demo — ${local}`,
        mensaje: `${nombre} quiere que lo contactes. Tel: ${telefono} · Correo: ${correo}`,
        claveUnica: `demo-presentacion-${Date.now()}-${admin.id}`,
      }).catch((err) => Sentry.captureException(err, { extra: { etapa: "notificar-solicitud-demo" } }))

      if (admin.email) {
        await enviarEmail({
          to: admin.email,
          subject: `Nueva solicitud de demo — ${local}`,
          text: `${nombre} dejó sus datos desde la página de presentación (/presentacion):\n\nLocal: ${local}\nNombre: ${nombre}\nTeléfono: ${telefono}\nCorreo: ${correo}\n\nEscribile para coordinar la demo y crear su cuenta.`,
        })
      }
    }))
  } catch (err) {
    console.error("Error notificando solicitud de demo:", err)
    Sentry.captureException(err)
    return { ok: false, mensaje: "No se pudo enviar — inténtalo de nuevo o escríbenos por WhatsApp." }
  }

  // Server-side (no client-side): se registra solo tras un envío real y
  // exitoso, sin depender de que el navegador de quien llena el formulario
  // no tenga un bloqueador de rastreo.
  await track("submit_demo_form").catch(() => {})

  return { ok: true, mensaje: MENSAJE_OK }
}
