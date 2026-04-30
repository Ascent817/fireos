import { Controller, Get, Post, Patch, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CurrentUser, JwtPayload } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuditAction } from '../../common/decorators/audit-action.decorator';
import { UserRole, UserRank } from '@fireos/shared-types';
import { IsEmail, IsString, IsEnum, IsOptional, MinLength } from 'class-validator';

class CreateUserDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(8) temporaryPassword!: string;
  @IsString() firstName!: string;
  @IsString() lastName!: string;
  @IsOptional() @IsString() badgeNumber?: string;
  @IsOptional() @IsEnum(UserRank) rank?: UserRank;
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
}

class UpdateUserDto {
  @IsOptional() @IsString() firstName?: string;
  @IsOptional() @IsString() lastName?: string;
  @IsOptional() @IsString() badgeNumber?: string;
  @IsOptional() @IsEnum(UserRank) rank?: UserRank;
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
}

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'List all users in the current station' })
  @AuditAction('user.list', 'User')
  findAll(@CurrentUser() user: JwtPayload) {
    return this.usersService.findAll(user.stationId!);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a user by ID' })
  @AuditAction('user.read', 'User')
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.usersService.findOne(id, user.stationId!);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'Create a new user (ADMIN+)' })
  @AuditAction('user.create', 'User')
  create(@Body() dto: CreateUserDto, @CurrentUser() user: JwtPayload) {
    return this.usersService.create({ ...dto, stationId: user.stationId ?? undefined });
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'Update a user (ADMIN+)' })
  @AuditAction('user.update', 'User')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.usersService.update(id, user.stationId!, dto);
  }

  @Patch(':id/deactivate')
  @Roles(UserRole.ADMIN, UserRole.SYSTEM_ADMIN)
  @ApiOperation({ summary: 'Deactivate (soft-delete) a user (ADMIN+)' })
  @AuditAction('user.deactivate', 'User')
  deactivate(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.usersService.deactivate(id, user.stationId!);
  }
}
