import { ApparatusStatus, ApparatusType } from './enums';
import { UserSummary } from './user';

export interface Station {
  id: string;
  name: string;
  stationNumber: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  nerisEntityId?: string | null;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export interface StationDashboard {
  station: Station;
  apparatus: ApparatusSummary[];
  personnelOnShift: UserSummary[];
  activeMemosCount: number;
  pendingHandoverCount: number;
  assetsRequiringInspectionCount: number;
}

export interface Apparatus {
  id: string;
  stationId: string;
  unitDesignator: string;
  type: ApparatusType;
  make?: string | null;
  model?: string | null;
  year?: number | null;
  status: ApparatusStatus;
  lastInspection?: string | null;
  nextInspection?: string | null;
  mileage?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApparatusSummary {
  id: string;
  unitDesignator: string;
  type: ApparatusType;
  status: ApparatusStatus;
  nextInspection?: string | null;
}

export interface CreateApparatusRequest {
  unitDesignator: string;
  type: ApparatusType;
  make?: string;
  model?: string;
  year?: number;
  vin?: string;
}

export interface UpdateApparatusRequest {
  unitDesignator?: string;
  type?: ApparatusType;
  status?: ApparatusStatus;
  make?: string;
  model?: string;
  year?: number;
  mileage?: number;
  lastInspection?: string;
  nextInspection?: string;
}
