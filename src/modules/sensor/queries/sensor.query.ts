import { Op } from 'sequelize';
import type { QueryBuilderConfig } from '../../../core/database/query-builder.js';

export const sensorQueryConfig: QueryBuilderConfig = {
  searchFields: [
    'tower_name',
  ],
  sortableFields: [
    'tower_name',
    'ph_level',
    'turbidity',
    'temperature',
    'recorded_at',
  ],
  selectableFields: [
    'id',
    'tower_name',
    'ph_level',
    'turbidity',
    'temperature',
    'recorded_at',
  ],
  filters: {
    tower_name: { column: 'tower_name', type: 'string', operator: Op.eq },
  },
};

export { Op };
