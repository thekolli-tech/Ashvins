import { ConflictException } from '@nestjs/common';
import {
  assertValidOrderTransition,
  canTransitionOrderStatus,
  computeNextInventoryQuantity,
  shouldReleaseStock,
  shouldReserveStock,
} from './pharmacy-order-state';

describe('Pharmacy order state machine & inventory guards', () => {
  it('allows valid forward lifecycle PENDING -> ACCEPTED -> PREPARING -> READY -> DISPATCHED -> DELIVERED', () => {
    expect(canTransitionOrderStatus('PENDING', 'ACCEPTED')).toBe(true);
    expect(canTransitionOrderStatus('ACCEPTED', 'PREPARING')).toBe(true);
    expect(canTransitionOrderStatus('PREPARING', 'READY')).toBe(true);
    expect(canTransitionOrderStatus('READY', 'DISPATCHED')).toBe(true);
    expect(canTransitionOrderStatus('DISPATCHED', 'DELIVERED')).toBe(true);
    // Idempotent retry of same state is allowed
    expect(canTransitionOrderStatus('ACCEPTED', 'ACCEPTED')).toBe(true);
  });

  it('allows valid cancellation/rejection paths and blocks invalid transitions', () => {
    expect(canTransitionOrderStatus('PENDING', 'REJECTED')).toBe(true);
    expect(canTransitionOrderStatus('PENDING', 'CANCELLED')).toBe(true);
    expect(canTransitionOrderStatus('ACCEPTED', 'CANCELLED')).toBe(true);
    expect(canTransitionOrderStatus('PREPARING', 'CANCELLED')).toBe(true);

    expect(() => assertValidOrderTransition('PENDING', 'DELIVERED')).toThrow(ConflictException);
    expect(() => assertValidOrderTransition('DELIVERED', 'CANCELLED')).toThrow(ConflictException);
    expect(() => assertValidOrderTransition('REJECTED', 'ACCEPTED')).toThrow(ConflictException);
    expect(() => assertValidOrderTransition('READY', 'CANCELLED')).toThrow(ConflictException);
    expect(() => assertValidOrderTransition('DISPATCHED', 'PENDING')).toThrow(ConflictException);
  });

  it('reserves stock only on PENDING -> ACCEPTED and releases only when previously reserved', () => {
    expect(shouldReserveStock('PENDING', 'ACCEPTED')).toBe(true);
    expect(shouldReserveStock('ACCEPTED', 'PREPARING')).toBe(false);

    expect(shouldReleaseStock('ACCEPTED', 'CANCELLED', true)).toBe(true);
    expect(shouldReleaseStock('PREPARING', 'CANCELLED', true)).toBe(true);
    expect(shouldReleaseStock('PENDING', 'REJECTED', false)).toBe(false);
    expect(shouldReleaseStock('CANCELLED', 'CANCELLED', true)).toBe(false);
  });

  it('prevents negative inventory / overselling under concurrent deductions', () => {
    expect(computeNextInventoryQuantity({ available: 5, delta: -3 })).toEqual({
      ok: true,
      nextAvailable: 2,
    });
    expect(computeNextInventoryQuantity({ available: 2, delta: -3 })).toEqual({
      ok: false,
      nextAvailable: 2,
    });
    expect(computeNextInventoryQuantity({ available: 2, delta: 3 })).toEqual({
      ok: true,
      nextAvailable: 5,
    });
  });
});
