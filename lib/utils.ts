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
