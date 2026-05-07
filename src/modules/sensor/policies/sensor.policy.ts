import type { JwtUserPayload } from '../../../types/index.js';
import type { SensorData } from '../sensor.model.js';

/**
 * Resource-level authorization policy for Sensor.
 *
 * Route-level RBAC (view_sensor, create_sensor, etc.) is handled by
 * requirePermission() middleware. Use this class for ownership checks
 * or additional business rules that need the loaded resource.
 *
 * Throw HttpError.forbidden() to deny access, return void to allow.
 */
export class SensorPolicy {
  canView(_user: JwtUserPayload, _resource?: SensorData): void {
    // Add resource-level checks here if needed.
  }

  canCreate(_user: JwtUserPayload): void {
    // Add creation business rules here if needed.
  }

  canUpdate(_user: JwtUserPayload, _resource: SensorData): void {
    // Example: throw HttpError.forbidden('...') when user cannot update.
  }

  canDelete(_user: JwtUserPayload, _resource: SensorData): void {
    // Example: throw HttpError.forbidden('...') when user cannot delete.
  }
}

export const sensorPolicy = new SensorPolicy();
