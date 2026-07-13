import express, { Request, Response, NextFunction } from "express";
import { db, BookingStatus } from "./db.js";
import { hashPassword, signToken, verifyToken } from "./authHelper.js";

const router = express.Router();

// Middleware to log API requests to DB
router.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    db.addLog("API", `HTTP ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`, {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
    });
  });
  next();
});

// Middleware for JWT authentication
export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
  };
}

function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      statusCode: 401,
      message: "Authentication token is missing. Please log in.",
      error: "Unauthorized",
    });
  }

  const payload = verifyToken(token);
  if (!payload || payload.type !== "access") {
    return res.status(401).json({
      statusCode: 401,
      message: "Invalid or expired session token. Please log in again.",
      error: "Unauthorized",
    });
  }

  req.user = {
    userId: payload.userId,
    email: payload.email,
  };
  next();
}

// Global Log endpoint for real-time visual output
router.get("/logs", (req: Request, res: Response) => {
  res.json(db.getLogs());
});

router.post("/logs/clear", (req: Request, res: Response) => {
  db.clearLogs();
  res.json({ message: "Logs cleared" });
});

/* ==========================================
   1. AUTHENTICATION MODULE
   ========================================== */

// POST /api/auth/register
router.post("/auth/register", (req: Request, res: Response) => {
  const { email, password, name } = req.body;

  // Validation
  if (!email || !password || !name) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: email, password, and name are required fields.",
      error: "Bad Request",
    });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: Invalid email address format.",
      error: "Bad Request",
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: Password must be at least 6 characters long.",
      error: "Bad Request",
    });
  }

  // Check unique email
  const existingUser = db.getUserByEmail(email);
  if (existingUser) {
    return res.status(409).json({
      statusCode: 409,
      message: `Conflict: User with email '${email}' already exists.`,
      error: "Conflict",
    });
  }

  // Create User
  const hashedPassword = hashPassword(password);
  const user = db.createUser(email, hashedPassword, name);

  // Issue Tokens
  const accessToken = signToken({ userId: user.id, email: user.email }, "access");
  const refreshToken = signToken({ userId: user.id, email: user.email }, "refresh");

  return res.status(201).json({
    id: user.id,
    email: user.email,
    name: user.name,
    accessToken,
    refreshToken,
    message: "User registration successful",
  });
});

// POST /api/auth/login
router.post("/auth/auth/login", (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: email and password are required.",
      error: "Bad Request",
    });
  }

  const user = db.getUserByEmail(email);
  if (!user) {
    return res.status(401).json({
      statusCode: 401,
      message: "Unauthorized: Invalid email or password.",
      error: "Unauthorized",
    });
  }

  const hashedPassword = hashPassword(password);
  if (user.passwordHash !== hashedPassword) {
    return res.status(401).json({
      statusCode: 401,
      message: "Unauthorized: Invalid email or password.",
      error: "Unauthorized",
    });
  }

  // Issue Tokens
  const accessToken = signToken({ userId: user.id, email: user.email }, "access");
  const refreshToken = signToken({ userId: user.id, email: user.email }, "refresh");

  return res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    accessToken,
    refreshToken,
    message: "Login successful",
  });
});

// POST /api/auth/refresh
router.post("/auth/refresh", (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: refresh token is required.",
      error: "Bad Request",
    });
  }

  const payload = verifyToken(refreshToken);
  if (!payload || payload.type !== "refresh") {
    return res.status(401).json({
      statusCode: 401,
      message: "Invalid or expired refresh token. Please log in again.",
      error: "Unauthorized",
    });
  }

  // Issue fresh tokens
  const newAccessToken = signToken({ userId: payload.userId, email: payload.email }, "access");
  const newRefreshToken = signToken({ userId: payload.userId, email: payload.email }, "refresh");

  return res.json({
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    message: "Tokens successfully refreshed",
  });
});


/* ==========================================
   2. SERVICE MANAGEMENT MODULE
   ========================================== */

// GET /api/services (Public so customers can select a service)
router.get("/services", (req: Request, res: Response) => {
  const services = db.getServices();
  // Filter for active if requested by public
  const publicOnly = req.query.public === "true";
  const result = publicOnly ? services.filter((s) => s.isActive) : services;

  const page = req.query.page ? parseInt(req.query.page as string, 10) : undefined;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;

  if (page !== undefined && limit !== undefined) {
    const total = result.length;
    const totalPages = Math.ceil(total / limit);
    const startIndex = (page - 1) * limit;
    const paginatedResult = result.slice(startIndex, startIndex + limit);
    return res.json({
      data: paginatedResult,
      total,
      page,
      limit,
      totalPages,
    });
  }

  return res.json(result);
});

// GET /api/services/:id
router.get("/services/:id", (req: Request, res: Response) => {
  const service = db.getServiceById(req.params.id);
  if (!service) {
    return res.status(404).json({
      statusCode: 404,
      message: `Service with ID '${req.params.id}' was not found.`,
      error: "Not Found",
    });
  }
  return res.json(service);
});

// POST /api/services (Authenticated only)
router.post("/services", authenticateToken as any, (req: AuthenticatedRequest, res: Response) => {
  const { title, description, duration, price, isActive } = req.body;

  // Validation
  if (!title || duration === undefined || price === undefined) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: title, duration, and price are required fields.",
      error: "Bad Request",
    });
  }

  if (duration <= 0) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: Service duration must be greater than 0 minutes.",
      error: "Bad Request",
    });
  }

  if (price < 0) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: Service price cannot be negative.",
      error: "Bad Request",
    });
  }

  const service = db.createService({
    title,
    description: description || "",
    duration: Number(duration),
    price: Number(price),
    isActive: isActive !== undefined ? Boolean(isActive) : true,
  });

  return res.status(201).json(service);
});

// PUT /api/services/:id (Authenticated only)
router.put("/services/:id", authenticateToken as any, (req: AuthenticatedRequest, res: Response) => {
  const { title, description, duration, price, isActive } = req.body;
  const { id } = req.params;

  const service = db.getServiceById(id);
  if (!service) {
    return res.status(404).json({
      statusCode: 404,
      message: `Service with ID '${id}' was not found.`,
      error: "Not Found",
    });
  }

  // Validations
  if (duration !== undefined && duration <= 0) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: Service duration must be greater than 0 minutes.",
      error: "Bad Request",
    });
  }

  if (price !== undefined && price < 0) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: Service price cannot be negative.",
      error: "Bad Request",
    });
  }

  const updated = db.updateService(id, {
    ...(title !== undefined && { title }),
    ...(description !== undefined && { description }),
    ...(duration !== undefined && { duration: Number(duration) }),
    ...(price !== undefined && { price: Number(price) }),
    ...(isActive !== undefined && { isActive: Boolean(isActive) }),
  });

  return res.json(updated);
});

// DELETE /api/services/:id (Authenticated only)
router.delete("/services/:id", authenticateToken as any, (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const success = db.deleteService(id);

  if (!success) {
    return res.status(404).json({
      statusCode: 404,
      message: `Service with ID '${id}' was not found.`,
      error: "Not Found",
    });
  }

  return res.json({
    id,
    success: true,
    message: `Service with ID '${id}' has been successfully deleted.`,
  });
});


/* ==========================================
   3. BOOKING MANAGEMENT MODULE
   ========================================== */

// GET /api/bookings (Admin only - Authenticated)
router.get("/bookings", authenticateToken as any, (req: AuthenticatedRequest, res: Response) => {
  let bookings = db.getBookings();

  // Search bookings (Bonus Feature!)
  const search = req.query.search as string;
  if (search) {
    const s = search.toLowerCase();
    bookings = bookings.filter(
      (b) =>
        b.customerName.toLowerCase().includes(s) ||
        b.customerEmail.toLowerCase().includes(s) ||
        b.notes.toLowerCase().includes(s) ||
        b.id.toLowerCase().includes(s)
    );
  }

  // Filter by status (Bonus Feature!)
  const status = req.query.status as string;
  if (status) {
    bookings = bookings.filter((b) => b.status === status.toUpperCase());
  }

  // Filter by email (For customer lookups if needed)
  const email = req.query.email as string;
  if (email) {
    bookings = bookings.filter((b) => b.customerEmail.toLowerCase() === email.toLowerCase());
  }

  // Filter by custom start and end date range (inclusive)
  const startDate = req.query.startDate as string;
  const endDate = req.query.endDate as string;
  if (startDate) {
    bookings = bookings.filter((b) => b.bookingDate >= startDate);
  }
  if (endDate) {
    bookings = bookings.filter((b) => b.bookingDate <= endDate);
  }

  const page = req.query.page ? parseInt(req.query.page as string, 10) : undefined;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;

  if (page !== undefined && limit !== undefined) {
    const total = bookings.length;
    const totalPages = Math.ceil(total / limit);
    const startIndex = (page - 1) * limit;
    const paginatedBookings = bookings.slice(startIndex, startIndex + limit);
    return res.json({
      data: paginatedBookings,
      total,
      page,
      limit,
      totalPages,
    });
  }

  return res.json(bookings);
});

// GET /api/bookings/check-availability (Public - to validate double-bookings)
router.get("/bookings/check-availability", (req: Request, res: Response) => {
  const { serviceId, bookingDate, bookingTime } = req.query;
  if (!serviceId || !bookingDate || !bookingTime) {
    return res.status(400).json({
      statusCode: 400,
      message: "serviceId, bookingDate, and bookingTime query parameters are required.",
      error: "Bad Request",
    });
  }
  const isOccupied = db.checkDuplicateBooking(
    serviceId as string,
    bookingDate as string,
    bookingTime as string
  );
  return res.json({ available: !isOccupied });
});

// GET /api/bookings/search (Public endpoint for customers to view/track their bookings by email)
router.get("/bookings/search", (req: Request, res: Response) => {
  const email = req.query.email as string;
  if (!email) {
    return res.status(400).json({
      statusCode: 400,
      message: "Customer email parameter is required.",
      error: "Bad Request",
    });
  }

  const bookings = db.getBookings().filter((b) => b.customerEmail.toLowerCase() === email.toLowerCase());
  return res.json(bookings);
});

// GET /api/bookings/:id (Public, for viewing booking receipt / summary)
router.get("/bookings/:id", (req: Request, res: Response) => {
  const booking = db.getBookingById(req.params.id);
  if (!booking) {
    return res.status(404).json({
      statusCode: 404,
      message: `Booking with ID '${req.params.id}' was not found.`,
      error: "Not Found",
    });
  }
  return res.json(booking);
});

// POST /api/bookings (Public - Customers create bookings without authentication)
router.post("/bookings", (req: Request, res: Response) => {
  const { customerName, customerEmail, customerPhone, serviceId, bookingDate, bookingTime, notes } = req.body;

  // Validation
  if (!customerName || !customerEmail || !customerPhone || !serviceId || !bookingDate || !bookingTime) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: customerName, customerEmail, customerPhone, serviceId, bookingDate, and bookingTime are all required fields.",
      error: "Bad Request",
    });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(customerEmail)) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: customerEmail is not a valid email address.",
      error: "Bad Request",
    });
  }

  // Rule 1: Service must exist and be active
  const service = db.getServiceById(serviceId);
  if (!service) {
    return res.status(404).json({
      statusCode: 404,
      message: `Business Rule Error: Selected Service (ID '${serviceId}') does not exist.`,
      error: "Not Found",
    });
  }
  if (!service.isActive) {
    return res.status(400).json({
      statusCode: 400,
      message: "Business Rule Error: The selected service is currently inactive and cannot accept bookings.",
      error: "Bad Request",
    });
  }

  // Rule 2: Booking date cannot be in the past
  const todayStr = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
  if (bookingDate < todayStr) {
    return res.status(400).json({
      statusCode: 400,
      message: "Business Rule Error: Booking date cannot be in the past. Time travel is not yet supported.",
      error: "Bad Request",
    });
  }

  // Rule 3: Prevent duplicates
  const isDuplicate = db.checkDuplicateBooking(serviceId, bookingDate, bookingTime);
  if (isDuplicate) {
    return res.status(409).json({
      statusCode: 409,
      message: "Business Rule Error: Duplicate booking detected! This service is already booked for the specified date and time.",
      error: "Conflict",
    });
  }

  // Create Booking
  const booking = db.createBooking({
    customerName,
    customerEmail,
    customerPhone,
    serviceId,
    bookingDate,
    bookingTime,
    notes: notes || "",
  });

  return res.status(201).json(booking);
});

// PUT /api/bookings/:id/status (Admin only - Authenticated)
router.put("/bookings/:id/status", authenticateToken as any, (req: AuthenticatedRequest, res: Response) => {
  const { status } = req.body;
  const { id } = req.params;

  if (!status) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: status field is required.",
      error: "Bad Request",
    });
  }

  const validStatuses: BookingStatus[] = ["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"];
  const upperStatus = status.toUpperCase() as BookingStatus;

  if (!validStatuses.includes(upperStatus)) {
    return res.status(400).json({
      statusCode: 400,
      message: `Validation failed: Status must be one of: PENDING, CONFIRMED, CANCELLED, COMPLETED. Got: '${status}'`,
      error: "Bad Request",
    });
  }

  const booking = db.getBookingById(id);
  if (!booking) {
    return res.status(404).json({
      statusCode: 404,
      message: `Booking with ID '${id}' was not found.`,
      error: "Not Found",
    });
  }

  // Rule: Cancelled bookings cannot be marked as completed
  if (booking.status === "CANCELLED" && upperStatus === "COMPLETED") {
    return res.status(400).json({
      statusCode: 400,
      message: "Business Rule Error: A cancelled booking cannot be marked as completed. It is permanently inactive.",
      error: "Bad Request",
    });
  }

  const oldStatus = booking.status;
  if (oldStatus === "PENDING" && (upperStatus === "CONFIRMED" || upperStatus === "CANCELLED")) {
    const service = db.getServiceById(booking.serviceId);
    const serviceTitle = service ? service.title : booking.serviceId;
    db.addLog("API", `[EMAIL NOTIFICATION] Sent to ${booking.customerEmail} - Booking ${booking.id} status changed from ${oldStatus} to ${upperStatus}. Body: "Dear ${booking.customerName}, your appointment for '${serviceTitle}' on ${booking.bookingDate} at ${booking.bookingTime} has been ${upperStatus.toLowerCase()}."`);
  }

  const updated = db.updateBookingStatus(id, upperStatus);
  return res.json(updated);
});

// PUT /api/bookings/:id/notes (Admin only - Authenticated)
router.put("/bookings/:id/notes", authenticateToken as any, (req: AuthenticatedRequest, res: Response) => {
  const { adminNotes } = req.body;
  const { id } = req.params;

  if (adminNotes === undefined) {
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed: adminNotes field is required in request body.",
      error: "Bad Request",
    });
  }

  const booking = db.getBookingById(id);
  if (!booking) {
    return res.status(404).json({
      statusCode: 404,
      message: `Booking with ID '${id}' was not found.`,
      error: "Not Found",
    });
  }

  const updated = db.updateBookingNotes(id, adminNotes);
  return res.json(updated);
});

// PUT /api/bookings/:id/cancel (Public/Admin - can cancel a booking)
router.put("/bookings/:id/cancel", (req: Request, res: Response) => {
  const { id } = req.params;

  const booking = db.getBookingById(id);
  if (!booking) {
    return res.status(404).json({
      statusCode: 404,
      message: `Booking with ID '${id}' was not found.`,
      error: "Not Found",
    });
  }

  if (booking.status === "COMPLETED") {
    return res.status(400).json({
      statusCode: 400,
      message: "Business Rule Error: A completed booking cannot be cancelled.",
      error: "Bad Request",
    });
  }

  const oldStatus = booking.status;
  if (oldStatus === "PENDING") {
    const service = db.getServiceById(booking.serviceId);
    const serviceTitle = service ? service.title : booking.serviceId;
    db.addLog("API", `[EMAIL NOTIFICATION] Sent to ${booking.customerEmail} - Booking ${booking.id} status changed from ${oldStatus} to CANCELLED. Body: "Dear ${booking.customerName}, your appointment for '${serviceTitle}' on ${booking.bookingDate} at ${booking.bookingTime} has been cancelled."`);
  }

  const updated = db.updateBookingStatus(id, "CANCELLED");
  return res.json({
    booking: updated,
    message: "Booking successfully cancelled.",
  });
});

export default router;
