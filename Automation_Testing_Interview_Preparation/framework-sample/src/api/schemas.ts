import { z } from 'zod';

/**
 * Response contracts. One schema gives us BOTH:
 *   - a runtime check (the API really returned this shape)
 *   - a compile-time TypeScript type (z.infer) - no duplicated interfaces.
 */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');

export const bookingSchema = z.object({
  firstname: z.string(),
  lastname: z.string(),
  totalprice: z.number(),
  depositpaid: z.boolean(),
  bookingdates: z.object({ checkin: isoDate, checkout: isoDate }),
  additionalneeds: z.string().optional(),
});

export const createBookingResponseSchema = z.object({
  bookingid: z.number().int().positive(),
  booking: bookingSchema,
});

export const bookingIdListSchema = z.array(z.object({ bookingid: z.number().int() }));

export const authResponseSchema = z.union([
  z.object({ token: z.string().min(1) }),
  z.object({ reason: z.string() }),
]);

export const orderSchema = z.object({
  id: z.string().startsWith('ORD-'),
  items: z.array(z.string()),
  total: z.number(),
  customer: z.object({ firstName: z.string(), lastName: z.string(), postalCode: z.string() }).partial(),
});

export const registeredUserSchema = z.object({ username: z.string() });

export type Booking = z.infer<typeof bookingSchema>;
export type CreateBookingResponse = z.infer<typeof createBookingResponseSchema>;
export type Order = z.infer<typeof orderSchema>;
