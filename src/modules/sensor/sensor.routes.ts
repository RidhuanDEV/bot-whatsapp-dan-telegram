import { Router } from 'express';
import { SensorController } from './sensor.controller.js';
import { authenticate } from '../../core/auth/auth.middleware.js';
import { requirePermission } from '../../core/auth/rbac.middleware.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import { SENSOR_PERMISSIONS } from '../../constants/permissions.constants.js';
import { createSensorSchema, updateSensorSchema, sensorIdSchema, searchSensorSchema } from './sensor.schema.js';

const router = Router();
const controller = new SensorController();

/**
 * @openapi
 * /sensors:
 *   get:
 *     tags: [Sensor]
 *     summary: List all sensors
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 10 }
 *       - in: query
 *         name: sortBy
 *         schema: { type: string }
 *       - in: query
 *         name: orderBy
 *         schema: { type: string, enum: [asc, desc] }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: fields
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Paginated list
 */
router.get('/', authenticate, requirePermission(SENSOR_PERMISSIONS.VIEW), validate({ query: searchSensorSchema }), controller.findAll.bind(controller));

/**
 * @openapi
 * /sensors/{id}:
 *   get:
 *     tags: [Sensor]
 *     summary: Get sensor by ID
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Single record
 *       404:
 *         description: Not found
 */
router.get(
  '/:id',
  authenticate,
  requirePermission(SENSOR_PERMISSIONS.VIEW),
  validate({ params: sensorIdSchema }),
  controller.findById.bind(controller),
);

/**
 * @openapi
 * /sensors:
 *   post:
 *     tags: [Sensor]
 *     summary: Create sensor
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       201:
 *         description: Created
 */
router.post(
  '/',
  authenticate,
  requirePermission(SENSOR_PERMISSIONS.CREATE),
  validate({ body: createSensorSchema }),
  controller.create.bind(controller),
);

/**
 * @openapi
 * /sensors/{id}:
 *   put:
 *     tags: [Sensor]
 *     summary: Update sensor
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: Updated
 *       404:
 *         description: Not found
 */
router.put(
  '/:id',
  authenticate,
  requirePermission(SENSOR_PERMISSIONS.UPDATE),
  validate({ params: sensorIdSchema, body: updateSensorSchema }),
  controller.update.bind(controller),
);

/**
 * @openapi
 * /sensors/{id}:
 *   delete:
 *     tags: [Sensor]
 *     summary: Delete sensor
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       204:
 *         description: Deleted
 *       404:
 *         description: Not found
 */
router.delete(
  '/:id',
  authenticate,
  requirePermission(SENSOR_PERMISSIONS.DELETE),
  validate({ params: sensorIdSchema }),
  controller.delete.bind(controller),
);

export const path = '/sensors';
export default router;
