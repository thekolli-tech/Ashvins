import { ConflictException } from '@nestjs/common';

export const PHARMACY_ORDER_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED',
  'REJECTED',
] as const;

export type PharmacyOrderStatus = (typeof PHARMACY_ORDER_STATUSES)[number];

export const ALLOWED_ORDER_TRANSITIONS: Record<PharmacyOrderStatus, readonly PharmacyOrderStatus[]> = {
  PENDING: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  ACCEPTED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['DISPATCHED'],
  DISPATCHED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  REJECTED: [],
};

export function canTransitionOrderStatus(
  from: PharmacyOrderStatus,
  to: PharmacyOrderStatus,
): boolean {
  if (from === to) return true; // idempotent retry
  return ALLOWED_ORDER_TRANSITIONS[from].includes(to);
}

export function assertValidOrderTransition(
  from: PharmacyOrderStatus,
  to: PharmacyOrderStatus,
): void {
  if (!canTransitionOrderStatus(from, to)) {
    throw new ConflictException(`Invalid order status transition from ${from} to ${to}.`);
  }
}

export function shouldReserveStock(from: PharmacyOrderStatus, to: PharmacyOrderStatus): boolean {
  return from === 'PENDING' && to === 'ACCEPTED';
}

export function shouldReleaseStock(
  from: PharmacyOrderStatus,
  to: PharmacyOrderStatus,
  wasReserved: boolean,
): boolean {
  if (!wasReserved || from === to) return false;
  return to === 'CANCELLED' || to === 'REJECTED';
}

/**
 * Pure concurrency-safe inventory guard preventing negative stock / overselling.
 */
export function computeNextInventoryQuantity(params: {
  available: number;
  delta: number;
}): { ok: boolean; nextAvailable: number } {
  const next = params.available + params.delta;
  if (!Number.isFinite(next) || next < 0) {
    return { ok: false, nextAvailable: params.available };
  }
  return { ok: true, nextAvailable: next };
}
