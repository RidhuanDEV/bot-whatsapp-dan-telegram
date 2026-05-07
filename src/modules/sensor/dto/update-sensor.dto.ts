import type { z } from 'zod';
import type { updateSensorSchema } from '../sensor.schema.js';

export type UpdateSensorDto = z.infer<typeof updateSensorSchema>;
