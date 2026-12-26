import { isValidRefillTransition } from './partners.service';

describe('PartnersService refill status transitions', () => {
  it('allows valid forward lifecycle transitions', () => {
    expect(isValidRefillTransition('pending', 'available')).toBe(true);
    expect(isValidRefillTransition('pending', 'partially_available')).toBe(true);
    expect(isValidRefillTransition('pending', 'unavailable')).toBe(true);
    expect(isValidRefillTransition('pending', 'clarification_required')).toBe(true);
    expect(isValidRefillTransition('available', 'confirmed')).toBe(true);
    expect(isValidRefillTransition('confirmed', 'completed')).toBe(true);
  });

  it('prevents skipping confirmation or duplicate fulfillment', () => {
    expect(isValidRefillTransition('pending', 'completed')).toBe(false);
    expect(isValidRefillTransition('completed', 'completed')).toBe(false);
    expect(isValidRefillTransition('completed', 'cancelled')).toBe(false);
    expect(isValidRefillTransition('unavailable', 'confirmed')).toBe(false);
    expect(isValidRefillTransition('cancelled', 'available')).toBe(false);
  });
});
