import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatSpeed(speedInFeet?: number | null): string {
  const feet =
    typeof speedInFeet === "number" && Number.isFinite(speedInFeet) && speedInFeet > 0
      ? speedInFeet
      : 30
  const meters = Math.round(feet * 0.3 * 10) / 10
  const metersStr = Number.isInteger(meters)
    ? String(meters)
    : String(meters).replace(".", ",")
  return `${metersStr}m (${feet} pés)`
}

export function formatMetersToFeet(meters?: number | string | null): string {
  if (meters === undefined || meters === null || meters === "") return ""
  const num =
    typeof meters === "number"
      ? meters
      : parseFloat(String(meters).replace(",", ".").replace(/[^\d.]/g, ""))
  if (!Number.isFinite(num) || num < 0) return ""
  const feet = Math.round(num / 0.3)
  const metersStr = Number.isInteger(num) ? String(num) : String(num).replace(".", ",")
  return `${metersStr} m (${feet} pés)`
}
