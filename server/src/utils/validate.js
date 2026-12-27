import { badRequest } from './errors.js';

/** Parse input with a zod schema, or throw a 400 that names each field that needs fixing. */
export function validate(schema, input) {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  const fields = {};
  for (const issue of result.error.issues) fields[issue.path.join('.') || 'form'] ??= issue.message;
  throw badRequest('Check the highlighted fields.', fields);
}
