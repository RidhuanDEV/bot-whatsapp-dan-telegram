import { z } from 'zod';

export const createSensorSchema = z.object({
  tower_name: z.string().min(1).max(50),
  ph_level: z.number().min(0).max(14),
  turbidity: z.number().min(0),
  temperature: z.number(),
  recorded_at: z.coerce.date(),
});

export const updateSensorSchema = createSensorSchema.partial();

export const searchSensorSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  sortBy: z.string().optional(),
  orderBy: z.enum(['asc', 'desc']).optional(),
  fields: z.string().optional(),
  tower_name: z.string().optional(),
});

export const sensorIdSchema = z.object({
  id: z.uuid(),
});
