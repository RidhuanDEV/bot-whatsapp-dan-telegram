import type { QueryInterface } from 'sequelize';
import { v4 as uuidv4 } from 'uuid';

const BOT_TOWERS: string[] = ['Tower 1', 'Tower 2', 'Tower 3'];

function randomBetween(min: number, max: number): number {
  return parseFloat((Math.random() * (max - min) + min).toFixed(2));
}

function randomDate(daysBack: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - Math.floor(Math.random() * daysBack));
  date.setHours(Math.floor(Math.random() * 24), Math.floor(Math.random() * 60), 0, 0);
  return date;
}

export async function up(queryInterface: QueryInterface): Promise<void> {
  const records = BOT_TOWERS.flatMap((tower, idx) =>
    Array.from({ length: 34 + (idx === 0 ? 2 : 0) }, () => ({
      id: uuidv4(),
      tower_name: tower,
      ph_level: randomBetween(6.2, 8.8),
      turbidity: randomBetween(0.5, 25.0),
      temperature: randomBetween(22.0, 34.0),
      recorded_at: randomDate(7),
    })),
  );

  await queryInterface.bulkInsert('sensor_data', records);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.bulkDelete('sensor_data', {});
}
