import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("")
}

/** Formats a 24h "HH:mm" time string (as stored on Class) into a 12h display string, e.g. "09:00" -> "9:00 AM". */
export function formatTime(value: string) {
  const [hoursStr, minutes] = value.split(":")
  const hours = Number(hoursStr)
  if (Number.isNaN(hours) || !minutes) return value
  const period = hours >= 12 ? "PM" : "AM"
  const displayHours = hours % 12 === 0 ? 12 : hours % 12
  return `${displayHours}:${minutes} ${period}`
}
