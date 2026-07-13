import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  createdAt: string;
}

export interface Service {
  id: string;
  title: string;
  description: string;
  duration: number; // in minutes
  price: number;
  isActive: boolean;
  createdAt: string;
}

export type BookingStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED";

export interface BookingStatusChange {
  status: BookingStatus;
  timestamp: string;
  note?: string;
}

export interface Booking {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  serviceId: string;
  bookingDate: string; // YYYY-MM-DD
  bookingTime: string; // HH:MM
  status: BookingStatus;
  notes: string;
  createdAt: string;
  statusHistory?: BookingStatusChange[];
  adminNotes?: string;
}

export interface SystemLog {
  id: string;
  timestamp: string;
  type: "API" | "SQL";
  method?: string;
  url?: string;
  status?: number;
  query?: string;
  details: string;
}

interface DatabaseSchema {
  users: User[];
  services: Service[];
  bookings: Booking[];
  logs: SystemLog[];
}

const DEFAULT_SERVICES: Service[] = [
  {
    id: "srv_1",
    title: "Initial Consultation",
    description: "One-on-one session with our senior NestJS solutions architect to design your high-throughput cloud booking pipeline.",
    duration: 30,
    price: 0,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: "srv_2",
    title: "Production System Health Audit",
    description: "A comprehensive dive into memory leaks, database query performance, and active connection pool status.",
    duration: 60,
    price: 150,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: "srv_3",
    title: "Custom NestJS Microservice Blueprint",
    description: "Design and skeleton setup for a highly modular NestJS microservice running RabbitMQ or gRPC transports.",
    duration: 120,
    price: 400,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: "srv_4",
    title: "Database Performance Tuning Session",
    description: "Deep indexing analysis and query profiling for PostgreSQL, SQLite or Spanner, ensuring sub-10ms response times.",
    duration: 45,
    price: 180,
    isActive: true,
    createdAt: new Date().toISOString(),
  }
];

class Database {
  private data: DatabaseSchema = {
    users: [],
    services: [],
    bookings: [],
    logs: [],
  };

  constructor() {
    this.init();
  }

  private init() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }

      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, "utf-8");
        this.data = JSON.parse(fileContent);
        // Ensure services are populated if empty
        if (this.data.services.length === 0) {
          this.data.services = [...DEFAULT_SERVICES];
          this.save();
        }
      } else {
        this.data = {
          users: [],
          services: [...DEFAULT_SERVICES],
          bookings: [],
          logs: [
            {
              id: "log_init",
              timestamp: new Date().toISOString(),
              type: "SQL",
              query: "CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE, password_hash TEXT, name TEXT, created_at TEXT);\nCREATE TABLE IF NOT EXISTS services (id TEXT PRIMARY KEY, title TEXT, description TEXT, duration INTEGER, price REAL, is_active INTEGER, created_at TEXT);\nCREATE TABLE IF NOT EXISTS bookings (id TEXT PRIMARY KEY, customer_name TEXT, customer_email TEXT, customer_phone TEXT, service_id TEXT, booking_date TEXT, booking_time TEXT, status TEXT, notes TEXT, created_at TEXT);",
              details: "Database tables initialized in SQLite schema simulator."
            }
          ],
        };
        this.save();
      }
    } catch (e) {
      console.error("Failed to initialize database simulator, resetting to default:", e);
    }
  }

  private save() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), "utf-8");
    } catch (e) {
      console.error("Failed to save data:", e);
    }
  }

  // Logs helper
  public addLog(type: "API" | "SQL", details: string, extra?: { query?: string; method?: string; url?: string; status?: number }) {
    const log: SystemLog = {
      id: "log_" + Math.random().toString(36).substring(2, 11),
      timestamp: new Date().toISOString(),
      type,
      details,
      ...extra,
    };
    this.data.logs.unshift(log);
    // Keep logs size reasonable (last 100 logs)
    if (this.data.logs.length > 100) {
      this.data.logs = this.data.logs.slice(0, 100);
    }
    this.save();
  }

  public getLogs(): SystemLog[] {
    return this.data.logs;
  }

  public clearLogs() {
    this.data.logs = [
      {
        id: "log_clear",
        timestamp: new Date().toISOString(),
        type: "SQL",
        query: "DELETE FROM logs;",
        details: "Logs cleared by user."
      }
    ];
    this.save();
  }

  // Users
  public getUsers(): User[] {
    return this.data.users;
  }

  public getUserByEmail(email: string): User | undefined {
    const q = `SELECT * FROM users WHERE email = '${email}' LIMIT 1;`;
    const user = this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    this.addLog("SQL", `Query user by email: ${email}`, { query: q });
    return user;
  }

  public getUserById(id: string): User | undefined {
    const q = `SELECT * FROM users WHERE id = '${id}' LIMIT 1;`;
    const user = this.data.users.find((u) => u.id === id);
    this.addLog("SQL", `Query user by ID: ${id}`, { query: q });
    return user;
  }

  public createUser(email: string, passwordHash: string, name: string): User {
    const user: User = {
      id: "usr_" + Math.random().toString(36).substring(2, 11),
      email,
      passwordHash,
      name,
      createdAt: new Date().toISOString(),
    };
    const q = `INSERT INTO users (id, email, password_hash, name, created_at) VALUES ('${user.id}', '${user.email}', '[HASH]', '${user.name}', '${user.createdAt}');`;
    this.data.users.push(user);
    this.save();
    this.addLog("SQL", `Inserted new user: ${email}`, { query: q });
    return user;
  }

  // Services
  public getServices(): Service[] {
    const q = "SELECT * FROM services;";
    this.addLog("SQL", "Query all services", { query: q });
    return this.data.services;
  }

  public getServiceById(id: string): Service | undefined {
    const q = `SELECT * FROM services WHERE id = '${id}' LIMIT 1;`;
    const service = this.data.services.find((s) => s.id === id);
    this.addLog("SQL", `Query service by ID: ${id}`, { query: q });
    return service;
  }

  public createService(data: Omit<Service, "id" | "createdAt">): Service {
    const service: Service = {
      id: "srv_" + Math.random().toString(36).substring(2, 11),
      ...data,
      createdAt: new Date().toISOString(),
    };
    const q = `INSERT INTO services (id, title, description, duration, price, is_active, created_at) VALUES ('${service.id}', '${service.title}', '${service.description}', ${service.duration}, ${service.price}, ${service.isActive ? 1 : 0}, '${service.createdAt}');`;
    this.data.services.push(service);
    this.save();
    this.addLog("SQL", `Created service: ${service.title}`, { query: q });
    return service;
  }

  public updateService(id: string, updates: Partial<Omit<Service, "id" | "createdAt">>): Service | undefined {
    const index = this.data.services.findIndex((s) => s.id === id);
    if (index === -1) return undefined;

    const existing = this.data.services[index];
    const updated = { ...existing, ...updates };
    this.data.services[index] = updated;
    this.save();

    const setClauses = Object.entries(updates)
      .map(([k, v]) => `${k} = ${typeof v === "boolean" ? (v ? 1 : 0) : typeof v === "number" ? v : `'${v}'`}`)
      .join(", ");
    const q = `UPDATE services SET ${setClauses} WHERE id = '${id}';`;

    this.addLog("SQL", `Updated service: ${updated.title}`, { query: q });
    return updated;
  }

  public deleteService(id: string): boolean {
    const index = this.data.services.findIndex((s) => s.id === id);
    if (index === -1) return false;

    const title = this.data.services[index].title;
    this.data.services.splice(index, 1);
    this.save();

    const q = `DELETE FROM services WHERE id = '${id}';`;
    this.addLog("SQL", `Deleted service: ${title}`, { query: q });
    return true;
  }

  // Bookings
  public getBookings(): Booking[] {
    const q = "SELECT * FROM bookings ORDER BY created_at DESC;";
    this.addLog("SQL", "Query all bookings", { query: q });
    return this.data.bookings;
  }

  public getBookingById(id: string): Booking | undefined {
    const q = `SELECT * FROM bookings WHERE id = '${id}' LIMIT 1;`;
    const booking = this.data.bookings.find((b) => b.id === id);
    this.addLog("SQL", `Query booking by ID: ${id}`, { query: q });
    return booking;
  }

  public createBooking(data: Omit<Booking, "id" | "status" | "createdAt">): Booking {
    const createdAt = new Date().toISOString();
    const booking: Booking = {
      id: "bkg_" + Math.random().toString(36).substring(2, 11),
      ...data,
      status: "PENDING",
      createdAt,
      statusHistory: [
        { status: "PENDING", timestamp: createdAt, note: "Booking submitted by customer" }
      ]
    };
    const q = `INSERT INTO bookings (id, customer_name, customer_email, customer_phone, service_id, booking_date, booking_time, status, notes, created_at) VALUES ('${booking.id}', '${booking.customerName}', '${booking.customerEmail}', '${booking.customerPhone}', '${booking.serviceId}', '${booking.bookingDate}', '${booking.bookingTime}', 'PENDING', '${booking.notes}', '${booking.createdAt}');`;
    this.data.bookings.push(booking);
    this.save();
    this.addLog("SQL", `Created booking for ${booking.customerName} (Service: ${booking.serviceId})`, { query: q });
    return booking;
  }

  public updateBookingStatus(id: string, status: BookingStatus): Booking | undefined {
    const index = this.data.bookings.findIndex((b) => b.id === id);
    if (index === -1) return undefined;

    const existing = this.data.bookings[index];
    const timestamp = new Date().toISOString();
    const history = existing.statusHistory || [
      { status: "PENDING", timestamp: existing.createdAt, note: "Booking submitted by customer" }
    ];
    
    const updatedHistory = [
      ...history,
      { status, timestamp, note: `Status updated to ${status} via system/admin action` }
    ];

    const updated = { ...existing, status, statusHistory: updatedHistory };
    this.data.bookings[index] = updated;
    this.save();

    const q = `UPDATE bookings SET status = '${status}' WHERE id = '${id}';`;
    this.addLog("SQL", `Updated booking status of ${existing.customerName} to ${status}`, { query: q });
    return updated;
  }

  public updateBookingNotes(id: string, adminNotes: string): Booking | undefined {
    const index = this.data.bookings.findIndex((b) => b.id === id);
    if (index === -1) return undefined;

    const existing = this.data.bookings[index];
    const updated = { ...existing, adminNotes };
    this.data.bookings[index] = updated;
    this.save();

    const q = `UPDATE bookings SET admin_notes = '${adminNotes.replace(/'/g, "''")}' WHERE id = '${id}';`;
    this.addLog("SQL", `Updated booking admin notes for ${existing.customerName}`, { query: q });
    return updated;
  }

  // Check duplicates
  public checkDuplicateBooking(serviceId: string, bookingDate: string, bookingTime: string): boolean {
    const q = `SELECT COUNT(*) FROM bookings WHERE service_id = '${serviceId}' AND booking_date = '${bookingDate}' AND booking_time = '${bookingTime}' AND status != 'CANCELLED';`;
    const duplicate = this.data.bookings.some(
      (b) =>
        b.serviceId === serviceId &&
        b.bookingDate === bookingDate &&
        b.bookingTime === bookingTime &&
        b.status !== "CANCELLED"
    );
    this.addLog("SQL", `Check duplicate booking for service ${serviceId} on ${bookingDate} at ${bookingTime}`, { query: q });
    return duplicate;
  }
}

export const db = new Database();
