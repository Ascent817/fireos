/**
 * Shared enumerations — these mirror the Prisma schema enums exactly.
 * Having them here (rather than only in Prisma-generated types) allows
 * the web app and other consumers to use them without importing Prisma client.
 */

export enum UserRank {
  FIREFIGHTER = 'FIREFIGHTER',
  ENGINEER = 'ENGINEER',
  CAPTAIN = 'CAPTAIN',
  BATTALION_CHIEF = 'BATTALION_CHIEF',
  CHIEF = 'CHIEF',
}

export enum UserRole {
  MEMBER = 'MEMBER',
  OFFICER = 'OFFICER',
  ADMIN = 'ADMIN',
  SYSTEM_ADMIN = 'SYSTEM_ADMIN',
}

export enum ApparatusType {
  ENGINE = 'ENGINE',
  TRUCK_LADDER = 'TRUCK_LADDER',
  RESCUE = 'RESCUE',
  AMBULANCE = 'AMBULANCE',
  BATTALION = 'BATTALION',
  BRUSH = 'BRUSH',
  HAZMAT = 'HAZMAT',
  OTHER = 'OTHER',
}

export enum ApparatusStatus {
  IN_SERVICE = 'IN_SERVICE',
  OUT_OF_SERVICE = 'OUT_OF_SERVICE',
  RESERVE = 'RESERVE',
  MAINTENANCE = 'MAINTENANCE',
  DECOMMISSIONED = 'DECOMMISSIONED',
}

export enum AssetType {
  PPE = 'PPE',
  SCBA = 'SCBA',
  HOSE = 'HOSE',
  NOZZLE = 'NOZZLE',
  POWER_TOOL = 'POWER_TOOL',
  HAND_TOOL = 'HAND_TOOL',
  MEDICAL_EQUIPMENT = 'MEDICAL_EQUIPMENT',
  COMMUNICATIONS = 'COMMUNICATIONS',
  OTHER = 'OTHER',
}

export enum AssetStatus {
  IN_SERVICE = 'IN_SERVICE',
  OUT_OF_SERVICE = 'OUT_OF_SERVICE',
  MAINTENANCE = 'MAINTENANCE',
  CONDEMNED = 'CONDEMNED',
  RETIRED = 'RETIRED',
}

export enum VoiceLogCategory {
  APPARATUS_CHECK = 'APPARATUS_CHECK',
  MAINTENANCE_ISSUE = 'MAINTENANCE_ISSUE',
  SHIFT_MEMO = 'SHIFT_MEMO',
  SAFETY_CONCERN = 'SAFETY_CONCERN',
  INVENTORY_NOTE = 'INVENTORY_NOTE',
  GENERAL = 'GENERAL',
}

export enum Priority {
  LOW = 'LOW',
  NORMAL = 'NORMAL',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export enum VoiceLogStatus {
  PENDING = 'PENDING',
  TRANSCRIBING = 'TRANSCRIBING',
  REVIEW = 'REVIEW',
  CONFIRMED = 'CONFIRMED',
  FAILED = 'FAILED',
}

export enum ShiftStatus {
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum HandoverStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
}
