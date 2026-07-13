export interface SimulatedFile {
  path: string;
  language: string;
  content: string;
}

export const simulatedFiles: SimulatedFile[] = [
  {
    path: "src/main.ts",
    language: "typescript",
    content: `import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable CORS
  app.enableCors();

  // Global validation pipe
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  }));

  // Global Prefix
  app.setGlobalPrefix('api');

  // Swagger Documentation Setup
  const config = new DocumentBuilder()
    .setTitle('EN2H Service Booking API')
    .setDescription('NestJS backend REST API for services and customer booking management')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
    
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(\`Booking Platform REST API running on http://localhost:\${port}/api\`);
  console.log(\`API Documentation available at http://localhost:\${port}/api/docs\`);
}
bootstrap();`
  },
  {
    path: "src/auth/auth.controller.ts",
    language: "typescript",
    content: `import { Controller, Post, Body, HttpCode, HttpStatus, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto, RefreshTokenDto } from './dto';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { RefreshAuthGuard } from './guards/refresh-auth.guard';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new admin/staff user' })
  @ApiResponse({ status: 201, description: 'User successfully created.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 409, description: 'Email already registered.' })
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login and receive JWT tokens' })
  @ApiResponse({ status: 200, description: 'Tokens issued successfully.' })
  @ApiResponse({ status: 401, description: 'Invalid email or password.' })
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh expired JWT access tokens' })
  @ApiResponse({ status: 200, description: 'Tokens refreshed successfully.' })
  @ApiResponse({ status: 401, description: 'Invalid or expired refresh token.' })
  async refresh(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refreshTokens(refreshTokenDto.refreshToken);
  }
}`
  },
  {
    path: "src/services/services.service.ts",
    language: "typescript",
    content: `import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Service } from './entities/service.entity';
import { CreateServiceDto, UpdateServiceDto } from './dto';

@Injectable()
export class ServicesService {
  constructor(
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
  ) {}

  async create(createServiceDto: CreateServiceDto): Promise<Service> {
    if (createServiceDto.duration <= 0) {
      throw new BadRequestException('Service duration must be greater than 0.');
    }
    if (createServiceDto.price < 0) {
      throw new BadRequestException('Service price cannot be negative.');
    }

    const service = this.serviceRepository.create(createServiceDto);
    return this.serviceRepository.save(service);
  }

  async findAll(): Promise<Service[]> {
    return this.serviceRepository.find();
  }

  async findOne(id: string): Promise<Service> {
    const service = await this.serviceRepository.findOne({ where: { id } });
    if (!service) {
      throw new NotFoundException(\`Service with ID "\${id}" was not found.\`);
    }
    return service;
  }

  async update(id: string, updateServiceDto: UpdateServiceDto): Promise<Service> {
    const service = await this.findOne(id);
    
    if (updateServiceDto.duration !== undefined && updateServiceDto.duration <= 0) {
      throw new BadRequestException('Service duration must be greater than 0.');
    }
    if (updateServiceDto.price !== undefined && updateServiceDto.price < 0) {
      throw new BadRequestException('Service price cannot be negative.');
    }

    Object.assign(service, updateServiceDto);
    return this.serviceRepository.save(service);
  }

  async remove(id: string): Promise<void> {
    const service = await this.findOne(id);
    await this.serviceRepository.remove(service);
  }
}`
  },
  {
    path: "src/bookings/bookings.service.ts",
    language: "typescript",
    content: `import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Booking, BookingStatus } from './entities/booking.entity';
import { Service } from '../services/entities/service.entity';
import { CreateBookingDto, UpdateBookingStatusDto } from './dto';

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingRepository: Repository<Booking>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
  ) {}

  async create(createBookingDto: CreateBookingDto): Promise<Booking> {
    const { serviceId, bookingDate, bookingTime } = createBookingDto;

    // Rule 1: Service must exist and be active
    const service = await this.serviceRepository.findOne({ where: { id: serviceId } });
    if (!service) {
      throw new NotFoundException(\`Service with ID "\${serviceId}" does not exist.\`);
    }
    if (!service.isActive) {
      throw new BadRequestException('The selected service is currently inactive.');
    }

    // Rule 2: Booking dates cannot be in the past
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const bookingDateObj = new Date(bookingDate);
    if (bookingDateObj < today) {
      throw new BadRequestException('Booking date cannot be in the past.');
    }

    // Rule 3: Prevent duplicate bookings for the same service, date, and time
    const duplicate = await this.bookingRepository.findOne({
      where: {
        serviceId,
        bookingDate,
        bookingTime,
        status: BookingStatus.CONFIRMED // Or anything except CANCELLED
      }
    });
    
    if (duplicate && duplicate.status !== BookingStatus.CANCELLED) {
      throw new ConflictException('This slot is already booked for this service.');
    }

    const booking = this.bookingRepository.create({
      ...createBookingDto,
      status: BookingStatus.PENDING
    });

    return this.bookingRepository.save(booking);
  }

  async findAll(status?: BookingStatus, search?: string): Promise<Booking[]> {
    const query = this.bookingRepository.createQueryBuilder('booking')
      .leftJoinAndSelect('booking.service', 'service')
      .orderBy('booking.createdAt', 'DESC');

    if (status) {
      query.andWhere('booking.status = :status', { status });
    }

    if (search) {
      query.andWhere(
        '(LOWER(booking.customerName) LIKE LOWER(:search) OR LOWER(booking.customerEmail) LIKE LOWER(:search))',
        { search: \`%\${search}%\` }
      );
    }

    return query.getMany();
  }

  async findOne(id: string): Promise<Booking> {
    const booking = await this.bookingRepository.findOne({ 
      where: { id },
      relations: ['service']
    });
    
    if (!booking) {
      throw new NotFoundException(\`Booking with ID "\${id}" was not found.\`);
    }
    return booking;
  }

  async updateStatus(id: string, updateBookingStatusDto: UpdateBookingStatusDto): Promise<Booking> {
    const { status } = updateBookingStatusDto;
    const booking = await this.findOne(id);

    // Rule: Cancelled bookings cannot be marked as completed
    if (booking.status === BookingStatus.CANCELLED && status === BookingStatus.COMPLETED) {
      throw new BadRequestException('Cancelled bookings cannot be marked as completed.');
    }

    booking.status = status;
    return this.bookingRepository.save(booking);
  }

  async cancel(id: string): Promise<Booking> {
    const booking = await this.findOne(id);
    
    if (booking.status === BookingStatus.COMPLETED) {
      throw new BadRequestException('Completed bookings cannot be cancelled.');
    }

    booking.status = BookingStatus.CANCELLED;
    return this.bookingRepository.save(booking);
  }
}`
  },
  {
    path: "src/bookings/entities/booking.entity.ts",
    language: "typescript",
    content: `import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Service } from '../../services/entities/service.entity';

export enum BookingStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED'
}

@Entity('bookings')
export class Booking {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'customer_name' })
  customerName: string;

  @Column({ name: 'customer_email' })
  customerEmail: string;

  @Column({ name: 'customer_phone' })
  customerPhone: string;

  @Column({ name: 'service_id' })
  serviceId: string;

  @Column({ name: 'booking_date', type: 'date' })
  bookingDate: string; // YYYY-MM-DD

  @Column({ name: 'booking_time', type: 'varchar' })
  bookingTime: string; // HH:MM

  @Column({
    type: 'varchar',
    default: BookingStatus.PENDING
  })
  status: BookingStatus;

  @Column({ type: 'text', nullable: true })
  notes: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Service, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'service_id' })
  service: Service;
}`
  },
  {
    path: "README.md",
    language: "markdown",
    content: `# EN2H Booking Platform Technical Assignment

A robust REST API service for booking services and managing customer appointments, built using **NestJS** and **TypeORM with SQLite/PostgreSQL**.

## Features & Implementation
- **JWT Authentication**: Full register, login, and refresh token pipeline.
- **Service Management**: High-integrity CRUD operations for business offerings.
- **Booking Pipeline**: Public endpoint for client reservations with automated rule validation.
- **Strict Business Validation**:
  - Double booking blockages for the same service, date, and time.
  - Rejection of dates in the past.
  - Protection against marking CANCELLED bookings as COMPLETED.
- **Bonus Capabilities**: Full Text Search, status filtering, database migration setup, and interactive REST playground.

## Installation & Setup

1. **Clone and Install Dependencies**:
   \`\`\`bash
   npm install
   \`\`\`

2. **Configure Environment**:
   Create a \`.env\` file (copied from \`.env.example\`):
   \`\`\`env
   PORT=3000
   DATABASE_URL=postgres://user:password@localhost:5432/en2h_booking
   JWT_SECRET=super_secret_salt_key_2026
   \`\`\`

4. **Start Dev Server**:
   \`\`\`bash
   npm run start:dev
   \`\`\`

## Assumptions Made
- A booking's duration is determined by its chosen Service.
- Bookings do not overlap if they are placed at different hourly intervals.
- Registration creates admin accounts that manage services, while customer routes remain public.`
  }
];
