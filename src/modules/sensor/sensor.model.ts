import { DataTypes, Model } from 'sequelize';
import type { Sequelize, InferAttributes, InferCreationAttributes, CreationOptional } from 'sequelize';

export class SensorData extends Model<InferAttributes<SensorData>, InferCreationAttributes<SensorData>> {
  declare id: CreationOptional<string>;
  declare tower_name: string;
  declare ph_level: number;
  declare turbidity: number;
  declare temperature: number;
  declare recorded_at: Date;
}

export function initModel(sequelize: Sequelize): typeof SensorData {
  SensorData.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      tower_name: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      ph_level: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      turbidity: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      temperature: {
        type: DataTypes.FLOAT,
        allowNull: false,
      },
      recorded_at: {
        type: DataTypes.DATE,
        allowNull: false,
      },
    },
    {
      sequelize,
      tableName: 'sensor_data',
      timestamps: false,
    },
  );
  return SensorData;
}
