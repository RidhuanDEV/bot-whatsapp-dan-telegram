import type { z } from 'zod';
import type { createSensorSchema } from '../sensor.schema.js';

export type CreateSensorDto = z.infer<typeof createSensorSchema>;
