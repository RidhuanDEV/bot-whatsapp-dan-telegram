import type { SensorData } from '../sensor.model.js';
import type { SensorResponseDto, SensorResponseProjection } from '../dto/sensor-response.dto.js';

/**
 * Maps a Sequelize SensorData model to SensorResponseDto.
 *
 * This function is the **API contract boundary**: changes to DB column names
 * should be handled here, never in the controller or service.
 */
export function toSensorResponse(model: SensorData): SensorResponseDto {
  return {
    id: model.id,
    tower_name: model.tower_name,
    ph_level: model.ph_level,
    turbidity: model.turbidity,
    temperature: model.temperature,
    recorded_at: model.recorded_at.toISOString(),
  };
}

export function toSensorResponseList(models: SensorData[]): SensorResponseProjection[] {
  return models.map((model) => ({
    id: model.id,
    tower_name: model.tower_name,
    ph_level: model.ph_level,
    turbidity: model.turbidity,
    temperature: model.temperature,
    recorded_at: model.recorded_at.toISOString(),
  }));
}
