import type { DefaultSession } from "next-auth"
declare module "next-auth" {
  interface Session {
    user: {
      id: string; role: string; negocio?: string | null
      // Multi-usuario — id siempre es la cuenta (dueño), nunca cambia de
      // significado para no romper ninguna consulta existente. Estos son
      // los campos nuevos, solo para saber quién es realmente y qué puede ver.
      esEmpleado?: boolean
      empleadoId?: string | null
      modulosPermitidos?: string[] | null // null = acceso total (dueño, o empleado con todo habilitado)
    } & DefaultSession["user"]
  }
}

// Mismos campos que arriba, pero para el JWT crudo (lo que devuelve
// getToken() de next-auth/jwt) — middleware.ts lo usa en vez de auth() para
// no disparar el re-encode de la cookie en cada request (ver comentario en
// middleware.ts). El callback jwt() de lib/auth.ts es quien efectivamente
// guarda estos campos acá.
declare module "next-auth/jwt" {
  interface JWT {
    id: string; role: string; negocio?: string | null
    esEmpleado?: boolean
    empleadoId?: string | null
    modulosPermitidos?: string[] | null
  }
}
