import type { z } from 'zod';
import type { searchSensorSchema } from '../sensor.schema.js';

export type SearchSensorDto = z.infer<typeof searchSensorSchema>;
