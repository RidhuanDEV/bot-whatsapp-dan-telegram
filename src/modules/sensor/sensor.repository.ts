import { SensorData } from './sensor.model.js';
import type { FindOptions, WhereOptions, Transaction } from 'sequelize';
import type { CreateSensorDto } from './dto/create-sensor.dto.js';
import type { UpdateSensorDto } from './dto/update-sensor.dto.js';

export class SensorRepository {
  async findAll(options: FindOptions = {}): Promise<{ rows: SensorData[]; count: number }> {
    return SensorData.findAndCountAll(options);
  }

  async findById(id: string, trx?: Transaction): Promise<SensorData | null> {
    return SensorData.findByPk(id, trx ? { transaction: trx } : undefined);
  }

  async create(data: CreateSensorDto, trx?: Transaction): Promise<SensorData> {
    return SensorData.create(data, trx ? { transaction: trx } : undefined);
  }

  async update(id: string, data: UpdateSensorDto, trx?: Transaction): Promise<SensorData | null> {
    const record = await SensorData.findByPk(id, trx ? { transaction: trx } : undefined);
    if (!record) return null;
    const defined = Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== undefined),
    ) as Parameters<typeof record.update>[0];
    return record.update(defined, trx ? { transaction: trx } : undefined);
  }

  async delete(id: string, trx?: Transaction): Promise<boolean> {
    const count = await SensorData.destroy({
      where: { id } as WhereOptions,
      ...(trx ? { transaction: trx } : {}),
    });
    return count > 0;
  }
}
