import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merges Tailwind classes with clsx — handles conditional classes cleanly */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a date string for display in the UI */
export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return 'N/A';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(date));
}

/** Format a datetime string with time */
export function formatDateTime(date: string | Date | null | undefined): string {
  if (!date) return 'N/A';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(date));
}

/** Returns true if an inspection date is overdue or due within 30 days */
export function isInspectionUrgent(nextInspection: string | null | undefined): boolean {
  if (!nextInspection) return false;
  const due = new Date(nextInspection);
  const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  return due <= thirtyDaysFromNow;
}

const STATUS_COLORS: Record<string, string> = {
  IN_SERVICE: 'text-green-700 bg-green-50 ring-green-600/20',
  OUT_OF_SERVICE: 'text-red-700 bg-red-50 ring-red-600/20',
  MAINTENANCE: 'text-yellow-700 bg-yellow-50 ring-yellow-600/20',
  RESERVE: 'text-blue-700 bg-blue-50 ring-blue-600/20',
  DECOMMISSIONED: 'text-gray-600 bg-gray-50 ring-gray-500/20',
};

export function getStatusColorClass(status: string): string {
  return STATUS_COLORS[status] ?? 'text-gray-600 bg-gray-50 ring-gray-500/20';
}

const PRIORITY_COLORS: Record<string, string> = {
  LOW: 'text-gray-600 bg-gray-50',
  NORMAL: 'text-blue-700 bg-blue-50',
  HIGH: 'text-orange-700 bg-orange-50',
  CRITICAL: 'text-red-700 bg-red-50 font-semibold',
};

export function getPriorityColorClass(priority: string): string {
  return PRIORITY_COLORS[priority] ?? 'text-gray-600 bg-gray-50';
}
