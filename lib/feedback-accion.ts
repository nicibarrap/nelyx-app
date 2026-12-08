const CLAVE_LOCALSTORAGE = "nelyx-feedback"

/** Si la persona desactivó la vibración/sonido en Configuración → Sonido y
 * vibración. Activo por defecto (no hace falta tocar nada para sentirlo). */
export function feedbackHabilitado(): boolean {
  if (typeof window === "undefined") return true
  try {
    return localStorage.getItem(CLAVE_LOCALSTORAGE) !== "off"
  } catch {
    return true
  }
}

export function setFeedbackHabilitado(activo: boolean) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(CLAVE_LOCALSTORAGE, activo ? "on" : "off")
  } catch {
    // Storage bloqueado (navegación privada estricta) — no hay dónde
    // guardar la preferencia, pero no es motivo para romper nada.
  }
}

// Un solo AudioContext reutilizado entre toques — crear uno por click sería
// innecesario y algunos navegadores limitan cuántos se pueden tener vivos.
// Se crea recién al primer toque real (nunca antes), que es justo el gesto
// de usuario que algunos navegadores (Safari/iOS) exigen para permitirlo.
let audioCtx: AudioContext | null = null

function sonarClick() {
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtor) return
    if (!audioCtx) audioCtx = new AudioCtor()
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {})

    // Un "tick" corto y agudo (880Hz, ~70ms, bajo volumen) — no una
    // melodía ni un archivo de audio: alcanza para notar que el toque
    // "hizo algo" sin ser invasivo en una caja con mucho movimiento.
    const ahora = audioCtx.currentTime
    const osc = audioCtx.createOscillator()
    const ganancia = audioCtx.createGain()
    osc.type = "sine"
    osc.frequency.setValueAtTime(880, ahora)
    ganancia.gain.setValueAtTime(0.05, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.0001, ahora + 0.07)
    osc.connect(ganancia)
    ganancia.connect(audioCtx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.08)
  } catch {
    // Web Audio no disponible o bloqueado — sin sonido, sigue la vibración.
  }
}

/**
 * Vibración corta + click sutil al tocar un botón de acción (Guardar,
 * Registrar, Cobrar, Eliminar...) o al escribir en un campo numérico de
 * monto/cantidad. navigator.vibrate no existe en iOS Safari (limitación
 * de la plataforma, no se puede evitar desde la web) — ahí solo se oye
 * el click; en Android/Chrome se sienten ambos.
 */
export function dispararFeedbackAccion() {
  if (typeof window === "undefined" || !feedbackHabilitado()) return
  try {
    if (navigator.vibrate) navigator.vibrate(15)
  } catch {
    // Vibration API bloqueada en este contexto — no es crítico.
  }
  sonarClick()
}
