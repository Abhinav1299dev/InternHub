import { z } from 'zod';

const flag = z.enum(['true', 'false']).default('false').transform((v) => v === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(5000), // set by the host in production
  API_PORT: z.coerce.number().int().optional(), // wins over PORT in development, where the website has its own port
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_SSL: flag,
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  SESSION_HOURS: z.coerce.number().positive().default(12),
  DEMO_MODE: flag,
  CRON_SECRET: z.string().min(16).optional(), // lets the host's scheduler reset the demo each night
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
  throw new Error(`Invalid environment:\n${problems}\nCopy server/.env.example to server/.env to get started.`);
}

export const env = { ...parsed.data, PORT: parsed.data.API_PORT ?? parsed.data.PORT };
export const isProduction = env.NODE_ENV === 'production';
