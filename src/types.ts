export interface User {
  id: string;
  email: string;
  name: string;
}

export interface Service {
  id: string;
  title: string;
  description: string;
  duration: number;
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
  bookingDate: string;
  bookingTime: string;
  status: BookingStatus;
  notes: string;
  createdAt: string;
  service?: Service; // Populated client-side or server-side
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
