import { z } from 'zod';
import { TestDataError } from '@errors/FrameworkErrors';
import productsJson from './products.json';
import loginCasesJson from './login-cases.json';
import checkoutValidationJson from './checkout-validation.json';

/**
 * Static test data: JSON files + a zod schema each.
 * Validating the JSON once at import time turns a typo in a data file into a clear
 * TestDataError instead of a confusing assertion failure 40 steps later.
 */
const productSchema = z.object({ name: z.string().min(1), price: z.number().positive() });
const loginCaseSchema = z.object({
  title: z.string(),
  username: z.string(),
  password: z.string(),
  error: z.string().min(1),
});
const checkoutValidationSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  postalCode: z.string(),
  error: z.string().min(1),
});

export type Product = z.infer<typeof productSchema>;
export type LoginCase = z.infer<typeof loginCaseSchema>;
export type CheckoutValidationCase = z.infer<typeof checkoutValidationSchema>;

function load<T>(name: string, schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) throw new TestDataError(`Invalid test data in ${name}:\n${z.prettifyError(result.error)}`);
  return result.data;
}

export const products: readonly Product[] = load('products.json', z.array(productSchema), productsJson);
export const loginCases: readonly LoginCase[] = load('login-cases.json', z.array(loginCaseSchema), loginCasesJson);
export const checkoutValidationCases: readonly CheckoutValidationCase[] = load(
  'checkout-validation.json',
  z.array(checkoutValidationSchema),
  checkoutValidationJson,
);

/** Look up a product by name or fail with a data error (not a vague "undefined"). */
export function productByName(name: string): Product {
  const product = products.find((p) => p.name === name);
  if (!product) throw new TestDataError(`No product named "${name}" in products.json`);
  return product;
}
