/**
 * Parsea una duración en milisegundos (número plano).
 * Devuelve el fallback si el valor no es válido.
 */
export const parseDurationMs = (value: string | undefined, fallbackMs: number): number => {
  const ms = Number(value)
  return Number.isFinite(ms) && ms > 0 ? ms : fallbackMs
}

const envDurationMs = (name: string, fallbackMs: number): number =>
  parseDurationMs(process.env[name], fallbackMs)

/**
 * Cuánto bloquea inventario una reserva PENDING con pago manual.
 * Solo aplica a métodos distintos de Stripe: Stripe se resuelve vía webhook.
 */
export const getPendingReservationTtlMs = (): number =>
  envDurationMs('PENDING_RESERVATION_TTL_MANUAL', 72 * 60 * 60 * 1000)

/**
 * Con cuánta anticipación se recuerda al admin que una reserva
 * PENDING está por expirar.
 */
export const getPendingReservationReminderMs = (): number =>
  envDurationMs('PENDING_RESERVATION_REMINDER', 24 * 60 * 60 * 1000)

/**
 * Cada cuánto corre el escaneo de reservas pendientes.
 */
export const getPendingReservationScanIntervalMs = (): number =>
  envDurationMs('PENDING_RESERVATION_SCAN_INTERVAL', 30 * 60 * 1000)

/**
 * Corte para reservas PENDING heredadas (sin expiresAt): se consideran
 * expiradas si fueron creadas hace más del TTL manual.
 */
export const getLegacyPendingCutoff = (): Date =>
  new Date(Date.now() - getPendingReservationTtlMs())
