export interface SensorResponseDto {
  id: string;
  tower_name: string;
  ph_level: number;
  turbidity: number;
  temperature: number;
  recorded_at: string;
}

export type SensorResponseProjection = Partial<SensorResponseDto>;
