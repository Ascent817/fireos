/**
 * ShiftsModule — Phase 3: Shift lifecycle, digital handover, and NERIS data export.
 *
 * Provides:
 *   - Shift start/end with single-active-shift enforcement per station
 *   - Personnel assignment to active shifts
 *   - Digital handover: auto-generated summary + incoming crew sign-off workflow
 *   - NERIS-aligned JSON export for compliance reporting
 *
 * Routes registered:
 *   /api/v1/shifts/*        — shift CRUD and handover creation
 *   /api/v1/handovers/*     — handover detail and sign-off
 */
import { Module } from '@nestjs/common';
import { ShiftsController, HandoverController } from './shifts.controller';
import { ShiftsService } from './shifts.service';

@Module({
  controllers: [ShiftsController, HandoverController],
  providers: [ShiftsService],
  exports: [ShiftsService],
})
export class ShiftsModule {}
