import { SensorRepository } from './sensor.repository.js';
import { env } from '../../config/env.js';
import { sequelize } from '../../config/database.js';
import { cacheService } from '../../core/cache/cache.service.js';
import { auditService } from '../../core/audit/audit.service.js';
import { HttpError } from '../../core/errors/http-error.js';
import { buildFindOptions } from '../../core/database/query-builder.js';
import { buildPaginationMeta } from '../../utils/pagination.js';
import { AuditAction } from '../../constants/audit.constants.js';
import { SENSOR_MODULE } from '../../constants/modules.constants.js';
import { toSensorResponse, toSensorResponseList } from './mappers/sensor.mapper.js';
import { sensorPolicy } from './policies/sensor.policy.js';
import { sensorQueryConfig } from './queries/sensor.query.js';
import { invalidateSensorBotCaches } from '../bot/sensor-bot.service.js';
import type { CreateSensorDto } from './dto/create-sensor.dto.js';
import type { UpdateSensorDto } from './dto/update-sensor.dto.js';
import type { SearchSensorDto } from './dto/search-sensor.dto.js';
import type { JwtUserPayload } from '../../types/index.js';

const repository = new SensorRepository();
const CACHE_PREFIX = SENSOR_MODULE;

export class SensorService {
  async findAll(query: SearchSensorDto) {
    const cacheKey = `${CACHE_PREFIX}:list:${JSON.stringify(query)}`;
    const cached = await cacheService.get(cacheKey);
    if (cached) return cached;

    const findOptions = buildFindOptions(query, sensorQueryConfig);
    const { rows, count } = await repository.findAll(findOptions);
    const { page, limit } = query;

    const result = {
      data: toSensorResponseList(rows),
      meta: buildPaginationMeta(page, limit, count),
    };

    await cacheService.set(cacheKey, result, 60);
    return result;
  }

  async findById(id: string) {
    const cacheKey = `${CACHE_PREFIX}:${id}`;
    const cached = await cacheService.get(cacheKey);
    if (cached) return cached;

    const record = await repository.findById(id);
    if (!record) throw HttpError.notFound('Data sensor tidak ditemukan.');

    const response = toSensorResponse(record);
    await cacheService.set(cacheKey, response, 120);
    return response;
  }

  async create(data: CreateSensorDto, user: JwtUserPayload, requestId?: string) {
    sensorPolicy.canCreate(user);

    let record: Awaited<ReturnType<typeof repository.create>>;

    if (env.USE_MYSQL) {
      record = await sequelize.transaction(async (trx) => {
        const created = await repository.create(data, trx);
        await auditService.persist({
          action: AuditAction.CREATE,
          module: SENSOR_MODULE,
          entityId: created.id,
          userId: user.id,
          after: created.toJSON(),
          requestId,
          trx,
        });
        return created;
      });
    } else {
      record = await repository.create(data);
      await auditService.persist({
        action: AuditAction.CREATE,
        module: SENSOR_MODULE,
        entityId: record.id,
        userId: user.id,
        after: record.toJSON(),
        requestId,
      });
    }

    await cacheService.invalidatePattern(`${CACHE_PREFIX}:list:*`);
    await invalidateSensorBotCaches();
    return toSensorResponse(record);
  }

  async update(id: string, data: UpdateSensorDto, user: JwtUserPayload, requestId?: string) {
    const existing = await repository.findById(id);
    if (!existing) throw HttpError.notFound('Data sensor tidak ditemukan.');
    sensorPolicy.canUpdate(user, existing);

    let record: Awaited<ReturnType<typeof repository.update>>;

    if (env.USE_MYSQL) {
      record = await sequelize.transaction(async (trx) => {
        const updated = await repository.update(id, data, trx);
        if (!updated) throw HttpError.notFound('Data sensor tidak ditemukan.');
        await auditService.persist({
          action: AuditAction.UPDATE,
          module: SENSOR_MODULE,
          entityId: id,
          userId: user.id,
          before: existing.toJSON(),
          after: updated.toJSON(),
          requestId,
          trx,
        });
        return updated;
      });
    } else {
      record = await repository.update(id, data);
      if (!record) throw HttpError.notFound('Data sensor tidak ditemukan.');
      await auditService.persist({
        action: AuditAction.UPDATE,
        module: SENSOR_MODULE,
        entityId: id,
        userId: user.id,
        before: existing.toJSON(),
        after: record.toJSON(),
        requestId,
      });
    }

    await cacheService.del(`${CACHE_PREFIX}:${id}`);
    await cacheService.invalidatePattern(`${CACHE_PREFIX}:list:*`);
    await invalidateSensorBotCaches();
    return toSensorResponse(record);
  }

  async delete(id: string, user: JwtUserPayload, requestId?: string) {
    const existing = await repository.findById(id);
    if (!existing) throw HttpError.notFound('Data sensor tidak ditemukan.');
    sensorPolicy.canDelete(user, existing);

    if (env.USE_MYSQL) {
      await sequelize.transaction(async (trx) => {
        const deleted = await repository.delete(id, trx);
        if (!deleted) throw HttpError.notFound('Data sensor tidak ditemukan.');

        await auditService.persist({
          action: AuditAction.DELETE,
          module: SENSOR_MODULE,
          entityId: id,
          userId: user.id,
          before: existing.toJSON(),
          requestId,
          trx,
        });
      });
    } else {
      const deleted = await repository.delete(id);
      if (!deleted) throw HttpError.notFound('Data sensor tidak ditemukan.');

      await auditService.persist({
        action: AuditAction.DELETE,
        module: SENSOR_MODULE,
        entityId: id,
        userId: user.id,
        before: existing.toJSON(),
        requestId,
      });
    }

    await cacheService.del(`${CACHE_PREFIX}:${id}`);
    await cacheService.invalidatePattern(`${CACHE_PREFIX}:list:*`);
    await invalidateSensorBotCaches();
  }
}
