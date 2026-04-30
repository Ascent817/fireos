import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { StationsModule } from './modules/stations/stations.module';
import { ShiftsModule } from './modules/shifts/shifts.module';
import { VoiceLogsModule } from './modules/voice-logs/voice-logs.module';
import { MemosModule } from './modules/memos/memos.module';
import { AssetsModule } from './modules/assets/assets.module';
import { AuditModule } from './modules/audit/audit.module';
import { PrismaModule } from './config/prisma.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';

@Module({
  imports: [
    // Environment config — loaded globally, no need to import in feature modules
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: process.env['NODE_ENV'] === 'production', // Production uses injected secrets
    }),

    // Rate limiting — applied globally via ThrottlerGuard (registered in AuthModule for auth routes)
    ThrottlerModule.forRoot([
      {
        name: 'global',
        ttl: parseInt(process.env['RATE_LIMIT_TTL_MS'] ?? '60000', 10),
        limit: parseInt(process.env['RATE_LIMIT_MAX_REQUESTS'] ?? '100', 10),
      },
    ]),

    // Database
    PrismaModule,

    // Feature modules
    AuthModule,
    UsersModule,
    StationsModule,
    ShiftsModule,
    VoiceLogsModule,
    MemosModule,
    AssetsModule,
    AuditModule,
  ],
  providers: [
    // JWT auth applied globally — every route requires authentication unless decorated with @Public()
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    // RBAC guard — enforces @Roles() decorators on all controllers
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    // Audit interceptor applied globally — every controller action is logged
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
  ],
})
export class AppModule {}
