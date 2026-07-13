import React, { useState, useEffect, useRef } from "react";
import { 
  Calendar, 
  Clock, 
  DollarSign, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Terminal, 
  Settings, 
  User, 
  BookOpen, 
  Plus, 
  Edit, 
  Trash2, 
  Play, 
  Check, 
  Lock, 
  Unlock, 
  Search, 
  Code, 
  Server, 
  RefreshCw, 
  FileText, 
  Database, 
  ChevronRight,
  Eye,
  LogOut,
  Info,
  Moon,
  Sun,
  Printer,
  X,
  Download
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Service, Booking, BookingStatus, SystemLog } from "./types";
import { simulatedFiles, SimulatedFile } from "./simulatedCode";

export default function App() {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<"customer" | "admin" | "swagger" | "code">("customer");

  // Theme State
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    return (localStorage.getItem("en2h_theme") as "light" | "dark") || "light";
  });

  // Save theme state
  useEffect(() => {
    localStorage.setItem("en2h_theme", theme);
  }, [theme]);

  const serviceFormRef = useRef<HTMLDivElement>(null);

  const scrollToServiceForm = () => {
    setTimeout(() => {
      serviceFormRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, 100);
  };

  // App Data State
  const [services, setServices] = useState<Service[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [allBookings, setAllBookings] = useState<Booking[]>([]); // For unpaginated stats & metrics
  const [logs, setLogs] = useState<SystemLog[]>([]);

  // Unpaginated Services cache for name lookup & dropdowns
  const [allServices, setAllServices] = useState<Service[]>([]);

  // Services Pagination State
  const [servicesPage, setServicesPage] = useState(1);
  const [servicesLimit] = useState(5);
  const [servicesTotal, setServicesTotal] = useState(0);
  const [servicesTotalPages, setServicesTotalPages] = useState(1);

  // Bookings Pagination State
  const [bookingsPage, setBookingsPage] = useState(1);
  const [bookingsLimit] = useState(5);
  const [bookingsTotal, setBookingsTotal] = useState(0);
  const [bookingsTotalPages, setBookingsTotalPages] = useState(1);

  // Customer status filter
  const [customerStatusFilter, setCustomerStatusFilter] = useState<string>("ALL");

  // Real-time booking slot availability checks
  const [isSlotAvailable, setIsSlotAvailable] = useState<boolean | null>(null);
  const [checkingSlotAvailability, setCheckingSlotAvailability] = useState(false);

  // Auth State
  const [authToken, setAuthToken] = useState<string | null>(localStorage.getItem("en2h_auth_token"));
  const [adminUser, setAdminUser] = useState<{ email: string; name: string } | null>(
    localStorage.getItem("en2h_admin_user") ? JSON.parse(localStorage.getItem("en2h_admin_user")!) : null
  );

  // Active terminal toggle
  const [isConsoleExpanded, setIsConsoleExpanded] = useState(true);

  /* ==========================================
     CONSOLIDATED STATE DECLARATIONS
     ========================================== */
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [bookingForm, setBookingForm] = useState({
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    bookingDate: "",
    bookingTime: "09:00",
    notes: "",
  });
  const [bookingResult, setBookingResult] = useState<{ success: boolean; message: string } | null>(null);
  const [trackEmail, setTrackEmail] = useState("");
  const [trackedBookings, setTrackedBookings] = useState<Booking[] | null>(null);
  const [trackSubmitted, setTrackSubmitted] = useState(false);

  const [adminLoginForm, setAdminLoginForm] = useState({ email: "", password: "" });
  const [adminRegisterForm, setAdminRegisterForm] = useState({ email: "", password: "", name: "" });
  const [isRegistering, setIsRegistering] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  const [editingService, setEditingService] = useState<Service | null>(null);
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [serviceForm, setServiceForm] = useState({
    title: "",
    description: "",
    duration: 60,
    price: 100,
    isActive: true,
  });

  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>("ALL");
  const [bookingStartDate, setBookingStartDate] = useState("");
  const [bookingEndDate, setBookingEndDate] = useState("");

  // Notification states
  const [acknowledgedBookingIds, setAcknowledgedBookingIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("en2h_ack_bookings") || "[]");
    } catch {
      return [];
    }
  });

  const acknowledgeBooking = (id: string) => {
    const updated = [...acknowledgedBookingIds, id];
    setAcknowledgedBookingIds(updated);
    localStorage.setItem("en2h_ack_bookings", JSON.stringify(updated));
  };

  // Invoice & Detailed Modal states
  const [selectedInvoice, setSelectedInvoice] = useState<Booking | null>(null);
  const [selectedAdminBooking, setSelectedAdminBooking] = useState<Booking | null>(null);
  const [adminNotesInput, setAdminNotesInput] = useState("");
  const [savingAdminNotes, setSavingAdminNotes] = useState(false);

  useEffect(() => {
    if (selectedAdminBooking) {
      setAdminNotesInput(selectedAdminBooking.adminNotes || "");
    } else {
      setAdminNotesInput("");
    }
  }, [selectedAdminBooking]);

  // Check if booking is within 24 hours
  const isUpcoming24Hours = (dateStr: string, timeStr: string, status: string): boolean => {
    if (status === "CANCELLED" || status === "COMPLETED") return false;
    try {
      const time = timeStr.includes(":") ? timeStr : "00:00";
      const bookingDateTime = new Date(`${dateStr}T${time}:00`);
      if (isNaN(bookingDateTime.getTime())) return false;

      const now = new Date();
      const diffMs = bookingDateTime.getTime() - now.getTime();
      const diffHours = diffMs / (1000 * 60 * 60);

      // Within next 24 hours (including past hour of the same day)
      return diffHours >= -1 && diffHours <= 24;
    } catch (e) {
      return false;
    }
  };

  // Helper to download invoice as a fully functional and beautifully formatted print-ready HTML file
  const downloadInvoiceHtml = (invoice: Booking, srv: Service | undefined, invoiceDate: string) => {
    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Invoice - ${invoice.id}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1e293b; line-height: 1.5; padding: 40px; max-width: 800px; margin: 0 auto; background-color: #f8fafc; }
    .card { background: white; padding: 40px; border-radius: 16px; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.05); }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #f1f5f9; padding-bottom: 24px; margin-bottom: 30px; }
    .title { color: #4f46e5; font-size: 24px; font-weight: 800; margin: 0; text-transform: uppercase; letter-spacing: -0.025em; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 40px; }
    .section-title { font-size: 11px; font-weight: bold; text-transform: uppercase; color: #94a3b8; letter-spacing: 0.05em; margin-bottom: 8px; }
    .value-bold { font-size: 15px; font-weight: bold; color: #0f172a; margin: 0; }
    .value-sub { font-size: 13px; color: #475569; margin: 4px 0 0 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    th { background: #f8fafc; font-size: 11px; font-weight: bold; text-transform: uppercase; color: #64748b; padding: 12px; border-bottom: 2px solid #e2e8f0; text-align: left; }
    td { padding: 16px 12px; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
    .text-right { text-align: right; }
    .text-center { text-align: center; }
    .totals { display: flex; justify-content: flex-end; margin-bottom: 40px; }
    .totals-box { width: 250px; font-size: 13px; }
    .totals-row { display: flex; justify-content: space-between; padding: 6px 0; color: #475569; }
    .totals-row.grand { border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 8px; font-size: 15px; font-weight: bold; color: #0f172a; }
    .notes { background: #faf5ff; border: 1px solid #f3e8ff; padding: 16px; border-radius: 12px; font-size: 13px; font-style: italic; margin-bottom: 40px; }
    .footer { border-top: 1px solid #f1f5f9; padding-top: 24px; text-align: center; font-size: 11px; color: #94a3b8; }
    .badge { display: inline-block; padding: 4px 10px; background: #ecfdf5; color: #047857; font-size: 11px; font-weight: bold; border-radius: 9999px; text-transform: uppercase; border: 1px solid #d1fae5; }
    .btn-print { padding: 10px 20px; background: #4f46e5; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; transition: background 0.2s; }
    .btn-print:hover { background: #4338ca; }
    @media print {
      body { padding: 0; background-color: white; }
      .card { border: none; box-shadow: none; padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom: 20px; text-align: right;">
    <button onclick="window.print()" class="btn-print">Print Invoice</button>
  </div>
  <div class="card">
    <div class="header">
      <div>
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
          <div style="width: 28px; height: 28px; background: #4f46e5; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: white; font-weight: 800; font-size: 14px;">E</div>
          <h2 style="font-size: 20px; font-weight: 800; margin: 0; letter-spacing: -0.02em;">EN2H Booking Engine</h2>
        </div>
        <p class="value-sub" style="margin: 0; font-size: 12px;">Professional Appointment Scheduling Services</p>
        <p class="value-sub" style="margin: 4px 0 0 0; font-size: 12px;">128 Innovation Way, Suite 400</p>
      </div>
      <div class="text-right">
        <h3 class="title">INVOICE</h3>
        <p class="value-sub" style="font-size: 12px; margin-top: 8px;">Invoice Ref: <strong style="font-family: monospace;">${invoice.id}</strong></p>
        <p class="value-sub" style="font-size: 12px;">Date Issued: ${invoiceDate}</p>
      </div>
    </div>

    <div class="grid">
      <div>
        <div class="section-title">Bill To (Customer)</div>
        <p class="value-bold">${invoice.customerName}</p>
        <p class="value-sub">${invoice.customerEmail}</p>
        <p class="value-sub">${invoice.customerPhone}</p>
      </div>
      <div class="text-right">
        <div class="section-title">Booking Schedule</div>
        <p class="value-bold">${invoice.bookingDate}</p>
        <p class="value-sub">Time Slot: ${invoice.bookingTime}</p>
        <div style="margin-top: 8px;"><span class="badge">${invoice.status}</span></div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Item / Service Details</th>
          <th class="text-center">Duration</th>
          <th class="text-right">Unit Price</th>
          <th class="text-right">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <p style="font-weight: bold; margin: 0; font-size: 14px; color: #0f172a;">${srv?.title || "Appointment Session"}</p>
            <p style="margin: 4px 0 0 0; font-size: 12px; color: #64748b; line-height: 1.4;">${srv?.description || "Confirmed online appointment session reservation."}</p>
          </td>
          <td class="text-center">${srv?.duration || 60} mins</td>
          <td class="text-right">$${srv?.price || 0}.00</td>
          <td class="text-right" style="font-weight: bold; color: #0f172a;">$${srv?.price || 0}.00</td>
        </tr>
      </tbody>
    </table>

    <div class="totals">
      <div class="totals-box">
        <div class="totals-row">
          <span>Subtotal:</span>
          <span>$${srv?.price || 0}.00</span>
        </div>
        <div class="totals-row">
          <span>VAT / Taxes (0%):</span>
          <span>$0.00</span>
        </div>
        <div class="totals-row grand">
          <span>Total Paid:</span>
          <span>$${srv?.price || 0}.00</span>
        </div>
      </div>
    </div>

    ${invoice.notes ? `
    <div class="notes">
      <div style="font-weight: bold; margin-bottom: 6px; color: #581c87;">Customer Reservation Notes:</div>
      <div style="color: #6b21a8; font-size: 13px;">"${invoice.notes}"</div>
    </div>
    ` : ''}

    <div class="footer">
      <p style="font-weight: bold; margin-bottom: 4px; color: #475569;">Thank you for scheduling your session with EN2H!</p>
      <p style="margin: 0;">This document serves as an official proof of payment and appointment reservation.</p>
      <p style="margin: 12px 0 0 0; font-family: monospace; font-size: 9px; color: #cbd5e1; letter-spacing: 0.05em;">EN2H SECURE DIGITAL RECEIPT &bull; ID: ${invoice.id} &bull; TIMESTAMP: ${invoice.createdAt || new Date().toISOString()}</p>
    </div>
  </div>
</body>
</html>
    `;
    
    const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `invoice_${invoice.id}.html`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const [selectedFile, setSelectedFile] = useState<SimulatedFile>(simulatedFiles[1]); // Auth controller by default

  // Poll intervals & global initialization
  useEffect(() => {
    fetchAllServices();
    fetchLogs();

    const interval = setInterval(() => {
      fetchLogs();
    }, 2500);

    return () => clearInterval(interval);
  }, []);

  const fetchAllServices = async () => {
    try {
      const res = await fetch("/api/services");
      if (res.ok) {
        const data = await res.json();
        setAllServices(data);
      }
    } catch (e) {
      console.error("Error fetching all services:", e);
    }
  };

  const fetchServices = async (page = 1, limit = 5, isPublic = false) => {
    try {
      const url = `/api/services?page=${page}&limit=${limit}${isPublic ? "&public=true" : ""}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.data) {
          setServices(data.data);
          setServicesTotal(data.total);
          setServicesTotalPages(data.totalPages);
        } else {
          setServices(data);
          setServicesTotal(data.length || 0);
          setServicesTotalPages(1);
        }
      }
    } catch (e) {
      console.error("Error fetching services:", e);
    }
  };

  const fetchBookings = async () => {
    if (!authToken) return;
    try {
      let url = `/api/bookings?page=${bookingsPage}&limit=${bookingsLimit}`;
      if (bookingSearch) {
        url += `&search=${encodeURIComponent(bookingSearch)}`;
      }
      if (bookingStatusFilter && bookingStatusFilter !== "ALL") {
        url += `&status=${bookingStatusFilter}`;
      }
      if (bookingStartDate) {
        url += `&startDate=${encodeURIComponent(bookingStartDate)}`;
      }
      if (bookingEndDate) {
        url += `&endDate=${encodeURIComponent(bookingEndDate)}`;
      }
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.data) {
          setBookings(data.data);
          setBookingsTotal(data.total);
          setBookingsTotalPages(data.totalPages);
        } else {
          setBookings(data);
          setBookingsTotal(data.length || 0);
          setBookingsTotalPages(1);
        }
      } else if (res.status === 401) {
        handleLogout();
      }
    } catch (e) {
      console.error("Error fetching bookings:", e);
    }
  };

  const fetchAllBookings = async () => {
    if (!authToken) return;
    try {
      const res = await fetch("/api/bookings?page=1&limit=1000", {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.data) {
          setAllBookings(data.data);
        } else {
          setAllBookings(data);
        }
      }
    } catch (e) {
      console.error("Error fetching all bookings:", e);
    }
  };

  // Sync services when activeTab or servicesPage changes
  useEffect(() => {
    fetchServices(servicesPage, servicesLimit, activeTab === "customer");
  }, [servicesPage, activeTab]);

  // Sync bookings when bookingsPage, search, status, or token changes
  useEffect(() => {
    if (authToken) {
      fetchBookings();
      fetchAllBookings();
    }
  }, [authToken, bookingsPage, bookingSearch, bookingStatusFilter, bookingStartDate, bookingEndDate]);

  // Reset service and booking pages on tab changes or filters
  useEffect(() => {
    setServicesPage(1);
  }, [activeTab]);

  useEffect(() => {
    setBookingsPage(1);
  }, [bookingSearch, bookingStatusFilter, bookingStartDate, bookingEndDate]);

  const getDailyBookingsChartData = () => {
    const dataMap: { [dateStr: string]: { date: string; label: string; count: number } } = {};
    const result: string[] = [];
    
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const date = String(d.getDate()).padStart(2, "0");
      const dateStr = `${year}-${month}-${date}`;
      
      const label = d.toLocaleDateString("en-US", { weekday: "short", day: "numeric" });
      dataMap[dateStr] = { date: dateStr, label, count: 0 };
      result.push(dateStr);
    }
    
    allBookings.forEach((b) => {
      if (b.bookingDate && dataMap[b.bookingDate]) {
        dataMap[b.bookingDate].count += 1;
      }
    });
    
    return result.map(dateStr => dataMap[dateStr]);
  };

  const getServicePopularityData = () => {
    return allServices.map(srv => {
      const count = allBookings.filter(b => b.serviceId === srv.id).length;
      return {
        name: srv.title,
        count
      };
    }).sort((a, b) => b.count - a.count);
  };

  // Dynamic slot check validation layer
  useEffect(() => {
    const checkAvailability = async () => {
      if (!selectedService || !bookingForm.bookingDate || !bookingForm.bookingTime) {
        setIsSlotAvailable(null);
        return;
      }
      setCheckingSlotAvailability(true);
      try {
        const res = await fetch(`/api/bookings/check-availability?serviceId=${selectedService.id}&bookingDate=${bookingForm.bookingDate}&bookingTime=${bookingForm.bookingTime}`);
        if (res.ok) {
          const data = await res.json();
          setIsSlotAvailable(data.available);
        } else {
          setIsSlotAvailable(null);
        }
      } catch (err) {
        setIsSlotAvailable(null);
      } finally {
        setCheckingSlotAvailability(false);
      }
    };

    const timer = setTimeout(() => {
      checkAvailability();
    }, 250);

    return () => clearTimeout(timer);
  }, [selectedService?.id, bookingForm.bookingDate, bookingForm.bookingTime]);

  const fetchLogs = async () => {
    try {
      const res = await fetch("/api/logs");
      if (res.ok) {
        const data = await res.json();
        setLogs(data);
      }
    } catch (e) {
      console.error("Error fetching logs:", e);
    }
  };

  const clearLogs = async () => {
    try {
      await fetch("/api/logs/clear", { method: "POST" });
      setLogs([]);
    } catch (e) {
      console.error("Error clearing logs:", e);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("en2h_auth_token");
    localStorage.removeItem("en2h_admin_user");
    setAuthToken(null);
    setAdminUser(null);
    setBookings([]);
    addConsoleMessage("SYSTEM", "Logged out of admin panel. Auth token discarded.");
  };

  const addConsoleMessage = (type: "SYSTEM" | "API" | "SQL", details: string) => {
    const mockLog: SystemLog = {
      id: "log_" + Math.random().toString(36).substring(2, 11),
      timestamp: new Date().toISOString(),
      type: type === "SYSTEM" ? "API" : type,
      details,
    };
    setLogs((prev) => [mockLog, ...prev]);
  };

  /* ==========================================
     CUSTOMER PORTAL STATES & LOGIC
     ========================================== */

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;

    if (isSlotAvailable === false) {
      setBookingResult({
        success: false,
        message: "Validation Error: This slot is already booked. Please choose another date or time.",
      });
      return;
    }

    setBookingResult(null);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...bookingForm,
          serviceId: selectedService.id,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setBookingResult({
          success: true,
          message: `Appointment successfully scheduled! Your Booking ID is: ${data.id}. Status is PENDING.`,
        });
        // Reset form
        setBookingForm({
          customerName: "",
          customerEmail: "",
          customerPhone: "",
          bookingDate: "",
          bookingTime: "09:00",
          notes: "",
        });
        setSelectedService(null);
        fetchLogs();
        if (authToken) fetchBookings();
      } else {
        setBookingResult({
          success: false,
          message: data.message || "Failed to create booking.",
        });
      }
    } catch (err) {
      setBookingResult({
        success: false,
        message: "An error occurred while connecting to the reservation backend.",
      });
    }
  };

  const handleTrackBookings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackEmail) return;

    try {
      const res = await fetch(`/api/bookings/search?email=${encodeURIComponent(trackEmail)}`);
      if (res.ok) {
        const data = await res.json();
        setTrackedBookings(data);
        setTrackSubmitted(true);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCancelBooking = async (id: string) => {
    try {
      const res = await fetch(`/api/bookings/${id}/cancel`, {
        method: "PUT",
      });
      const data = await res.json();
      if (res.ok) {
        // Refresh tracked bookings
        if (trackEmail) {
          const searchRes = await fetch(`/api/bookings/search?email=${encodeURIComponent(trackEmail)}`);
          if (searchRes.ok) {
            setTrackedBookings(await searchRes.json());
          }
        }
        if (authToken) {
          fetchBookings();
          fetchAllBookings();
        }
        addConsoleMessage("SYSTEM", `Booking ${id} was cancelled by the customer.`);
      } else {
        alert(data.message || "Could not cancel booking.");
      }
    } catch (e) {
      console.error(e);
    }
  };


  /* ==========================================
     ADMIN CONSOLE STATES & LOGIC
     ========================================== */

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError(null);

    const endpoint = "/api/auth/auth/login";
    const body = adminLoginForm;

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (res.ok) {
        setAuthToken(data.accessToken);
        const profile = { email: data.email, name: data.name };
        setAdminUser(profile);
        localStorage.setItem("en2h_auth_token", data.accessToken);
        localStorage.setItem("en2h_admin_user", JSON.stringify(profile));
        
        // Reset forms
        setAdminLoginForm({ email: "", password: "" });
        
        fetchBookings();
        addConsoleMessage("SYSTEM", `Admin ${profile.name} successfully logged in. JWT token acquired.`);
      } else {
        setAdminError(data.message || "Authentication failed.");
      }
    } catch (err) {
      setAdminError("Unable to reach authentication server.");
    }
  };

  const quickLogin = async () => {
    setAdminError(null);
    // Auto register a default admin if not existing, then login
    try {
      // Try login first
      const res = await fetch("/api/auth/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "admin@entwoh.com", password: "password123" }),
      });

      if (res.ok) {
        const data = await res.json();
        setAuthToken(data.accessToken);
        const profile = { email: data.email, name: data.name };
        setAdminUser(profile);
        localStorage.setItem("en2h_auth_token", data.accessToken);
        localStorage.setItem("en2h_admin_user", JSON.stringify(profile));
        fetchBookings();
        addConsoleMessage("SYSTEM", "Quick Login: Connected as admin@entwoh.com.");
      } else {
        // Register first
        const regRes = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "admin@entwoh.com", password: "password123", name: "Senior Architect" }),
        });

        if (regRes.ok) {
          const data = await regRes.json();
          setAuthToken(data.accessToken);
          const profile = { email: data.email, name: data.name };
          setAdminUser(profile);
          localStorage.setItem("en2h_auth_token", data.accessToken);
          localStorage.setItem("en2h_admin_user", JSON.stringify(profile));
          fetchBookings();
          addConsoleMessage("SYSTEM", "Quick Register & Login: admin@entwoh.com initialized.");
        } else {
          setAdminError("Unable to auto-provision default admin credentials.");
        }
      }
    } catch (err) {
      setAdminError("Could not reach auth server.");
    }
  };

  const handleCreateOrUpdateService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;

    try {
      const endpoint = editingService ? `/api/services/${editingService.id}` : "/api/services";
      const method = editingService ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(serviceForm),
      });

      const data = await res.json();

      if (res.ok) {
        fetchServices(servicesPage, servicesLimit, activeTab === "customer");
        fetchAllServices();
        setEditingService(null);
        setShowServiceForm(false);
        setServiceForm({ title: "", description: "", duration: 60, price: 100, isActive: true });
        addConsoleMessage("SYSTEM", `Service "${data.title}" successfully ${editingService ? "updated" : "created"}.`);
      } else {
        alert(data.message || "Failed to save service offerings.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleEditServiceInit = (srv: Service) => {
    setEditingService(srv);
    setServiceForm({
      title: srv.title,
      description: srv.description,
      duration: srv.duration,
      price: srv.price,
      isActive: srv.isActive,
    });
    setShowServiceForm(true);
    scrollToServiceForm();
  };

  const handleDeleteService = async (id: string) => {
    if (!authToken || !confirm("Are you sure you want to delete this service? All linked booking slot definitions will be cleared.")) return;

    try {
      const res = await fetch(`/api/services/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (res.ok) {
        fetchServices(servicesPage, servicesLimit, activeTab === "customer");
        fetchAllServices();
        if (authToken) fetchBookings();
        addConsoleMessage("SYSTEM", `Service ID ${id} deleted successfully.`);
      } else {
        const d = await res.json();
        alert(d.message || "Failed to delete service.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateBookingStatus = async (bookingId: string, status: BookingStatus) => {
    if (!authToken) return;

    try {
      const res = await fetch(`/api/bookings/${bookingId}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status }),
      });

      const data = await res.json();

      if (res.ok) {
        fetchBookings();
        fetchAllBookings();
        addConsoleMessage("SYSTEM", `Booking status updated to ${status} on client ${data.customerName}.`);
      } else {
        alert(data.message || "Failed to update booking status.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveAdminNotes = async () => {
    if (!authToken || !selectedAdminBooking) return;
    setSavingAdminNotes(true);
    try {
      const res = await fetch(`/api/bookings/${selectedAdminBooking.id}/notes`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ adminNotes: adminNotesInput }),
      });

      const data = await res.json();

      if (res.ok) {
        setSelectedAdminBooking(data);
        fetchBookings();
        fetchAllBookings();
        addConsoleMessage("SYSTEM", `Administrative internal notes updated for booking ID ${selectedAdminBooking.id}.`);
      } else {
        alert(data.message || "Failed to save administrative notes.");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSavingAdminNotes(false);
    }
  };


  /* ==========================================
     SWAGGER INTERACTIVE CLIENT
     ========================================== */
  const swaggerEndpoints = [
    {
      module: "Authentication",
      method: "POST",
      path: "/api/auth/register",
      description: "Register a new administrative/staff user",
      requiresAuth: false,
      defaultBody: JSON.stringify({
        email: `tester_${Math.random().toString(36).substring(7)}@example.com`,
        password: "securePassword123",
        name: "Test Engineer",
      }, null, 2),
    },
    {
      module: "Authentication",
      method: "POST",
      path: "/api/auth/auth/login",
      description: "Login with email & password to generate JWT access/refresh tokens",
      requiresAuth: false,
      defaultBody: JSON.stringify({
        email: "admin@entwoh.com",
        password: "password123",
      }, null, 2),
    },
    {
      module: "Service Management",
      method: "GET",
      path: "/api/services",
      description: "Retrieve list of all services (public lists active, admin lists all)",
      requiresAuth: false,
      defaultBody: "",
    },
    {
      module: "Service Management",
      method: "POST",
      path: "/api/services",
      description: "Create a new professional service offering",
      requiresAuth: true,
      defaultBody: JSON.stringify({
        title: "Advanced NestJS Refactoring",
        description: "Transforming standard Express controllers into fast, testable NestJS injectable providers.",
        duration: 90,
        price: 250,
        isActive: true,
      }, null, 2),
    },
    {
      module: "Booking Management",
      method: "POST",
      path: "/api/bookings",
      description: "Schedule a customer appointment (publicly accessible)",
      requiresAuth: false,
      defaultBody: JSON.stringify({
        customerName: "Jane Doe",
        customerEmail: "jane.doe@example.com",
        customerPhone: "+65 8888 9999",
        serviceId: "srv_2",
        bookingDate: new Date(Date.now() + 86400000).toISOString().split("T")[0], // tomorrow
        bookingTime: "11:00",
        notes: "Requesting audit documentation in advance.",
      }, null, 2),
    },
    {
      module: "Booking Management",
      method: "GET",
      path: "/api/bookings",
      description: "Admin search and listing of all user bookings",
      requiresAuth: true,
      defaultBody: "",
    },
  ];

  const [selectedEndpoint, setSelectedEndpoint] = useState(swaggerEndpoints[0]);
  const [swaggerPayload, setSwaggerPayload] = useState(swaggerEndpoints[0].defaultBody);
  const [swaggerResponse, setSwaggerResponse] = useState<any>(null);
  const [swaggerCurl, setSwaggerCurl] = useState("");
  const [swaggerLoading, setSwaggerLoading] = useState(false);

  useEffect(() => {
    setSwaggerPayload(selectedEndpoint.defaultBody);
    setSwaggerResponse(null);
    setSwaggerCurl("");
  }, [selectedEndpoint]);

  const handleExecuteSwagger = async () => {
    setSwaggerLoading(true);
    setSwaggerResponse(null);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (selectedEndpoint.requiresAuth && authToken) {
      headers["Authorization"] = `Bearer ${authToken}`;
    }

    // Generate curl command
    let curl = `curl -X ${selectedEndpoint.method} "${window.location.origin}${selectedEndpoint.path}" \\\n`;
    Object.entries(headers).forEach(([k, v]) => {
      curl += `  -H "${k}: ${v}" \\\n`;
    });
    if (selectedEndpoint.method !== "GET" && swaggerPayload) {
      curl += `  -d '${swaggerPayload.replace(/'/g, "'\\''")}'`;
    } else {
      curl = curl.slice(0, -3); // remove trailing backslash
    }
    setSwaggerCurl(curl);

    try {
      const options: RequestInit = {
        method: selectedEndpoint.method,
        headers,
      };

      if (selectedEndpoint.method !== "GET" && swaggerPayload) {
        options.body = swaggerPayload;
      }

      const res = await fetch(selectedEndpoint.path, options);
      const statusCode = res.status;
      const statusText = res.statusText;
      let data;
      try {
        data = await res.json();
      } catch (e) {
        data = await res.text();
      }

      setSwaggerResponse({
        status: `${statusCode} ${statusText}`,
        headers: Object.fromEntries(res.headers.entries()),
        body: data,
      });

      // Update state if we registered, logged in, or created things
      if (res.ok) {
        if (selectedEndpoint.path.includes("/auth")) {
          if (data.accessToken) {
            setAuthToken(data.accessToken);
            setAdminUser({ email: data.email, name: data.name });
            localStorage.setItem("en2h_auth_token", data.accessToken);
            localStorage.setItem("en2h_admin_user", JSON.stringify({ email: data.email, name: data.name }));
            fetchBookings();
          }
        }
        fetchServices();
        if (authToken) fetchBookings();
      }
    } catch (err: any) {
      setSwaggerResponse({
        error: err.message || "API Connection Error",
      });
    } finally {
      setSwaggerLoading(false);
    }
  };


  /* ==========================================
     CODE EXPLORER STATES
     ========================================== */



  return (
    <div className={`h-screen font-sans flex flex-col overflow-hidden select-none border-4 antialiased transition-colors duration-200 ${
      theme === "dark" 
        ? "dark bg-slate-950 border-slate-900 text-slate-100" 
        : "bg-slate-50 border-slate-200 text-slate-900"
    }`}>
      {/* HEADER BAR */}
      <header className="print:hidden h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-8 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-sm flex items-center justify-center text-white font-bold text-lg">E</div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">EN2H <span className="text-slate-400 dark:text-slate-500 font-medium">/ Booking Engine v1.0</span></h1>
        </div>
        <div className="flex items-center gap-6">
          {/* Theme Toggle */}
          <button
            id="theme-toggle"
            onClick={() => setTheme(t => t === "light" ? "dark" : "light")}
            className="p-1.5 rounded-lg border transition-all duration-200 cursor-pointer flex items-center justify-center shadow-sm bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:hover:bg-slate-700 dark:text-slate-200"
            title={theme === "light" ? "Switch to Geometric Dark" : "Switch to Geometric Light"}
          >
            {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          <div className="flex items-center gap-2 px-3 py-1 bg-green-50 dark:bg-emerald-950/40 text-green-700 dark:text-emerald-400 rounded-full border border-green-200 dark:border-emerald-900/50 text-xs font-semibold">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span> API ONLINE
          </div>
          <div className="flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 rounded-full border border-indigo-100 dark:border-indigo-900/50 text-xs font-semibold">
            <Database className="w-3.5 h-3.5 text-indigo-500 shrink-0" /> SQLITE ENGINE
          </div>
          {adminUser && (
            <div className="flex items-center gap-4 border-l border-slate-200 dark:border-slate-800 pl-6">
              <div className="text-right">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{adminUser.name}</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-widest">Admin Session</p>
              </div>
              <button 
                onClick={handleLogout}
                className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 rounded-lg border border-slate-200 dark:border-slate-700 transition"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* CORE WORKSPACE */}
      <main className="flex-1 flex overflow-hidden">
        {/* Sidebar Navigation */}
        <aside className="print:hidden w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col p-6 gap-8 shrink-0 justify-between">
          <nav className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4">Core Systems</p>
            <button
              onClick={() => setActiveTab("customer")}
              className={`w-full flex items-center gap-3 px-4 py-2 rounded-md font-semibold text-sm transition text-left cursor-pointer ${
                activeTab === "customer"
                  ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/50"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 border border-transparent"
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              Customer Portal
            </button>
            <button
              onClick={() => setActiveTab("admin")}
              className={`w-full flex items-center justify-between px-4 py-2 rounded-md font-semibold text-sm transition text-left cursor-pointer ${
                activeTab === "admin"
                  ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/50"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 border border-transparent"
              }`}
            >
              <div className="flex items-center gap-3">
                <Lock className="w-4 h-4 shrink-0" />
                <span>Admin Dashboard</span>
              </div>
              {allBookings.filter(b => b.status === "PENDING" && !acknowledgedBookingIds.includes(b.id)).length > 0 && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-black text-white animate-pulse">
                  {allBookings.filter(b => b.status === "PENDING" && !acknowledgedBookingIds.includes(b.id)).length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("swagger")}
              className={`w-full flex items-center gap-3 px-4 py-2 rounded-md font-semibold text-sm transition text-left cursor-pointer ${
                activeTab === "swagger"
                  ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/50"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 border border-transparent"
              }`}
            >
              <Server className="w-4 h-4 shrink-0" />
              API Swagger Sandbox
            </button>
            <button
              onClick={() => setActiveTab("code")}
              className={`w-full flex items-center gap-3 px-4 py-2 rounded-md font-semibold text-sm transition text-left cursor-pointer ${
                activeTab === "code"
                  ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/50"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 border border-transparent"
              }`}
            >
              <Code className="w-4 h-4 shrink-0" />
              NestJS Codebase
            </button>
          </nav>

          <div className="p-4 bg-slate-900 dark:bg-slate-950 rounded-xl text-white border dark:border-slate-800">
            <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-bold mb-2">Environment</p>
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400 dark:text-slate-500">Framework</span>
                <span className="text-indigo-400 font-mono">NestJS</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400 dark:text-slate-500">Database</span>
                <span className="text-indigo-400 font-mono">PostgreSQL</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400 dark:text-slate-500">Auth</span>
                <span className="text-indigo-400 font-mono">JWT / Bearer</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Workspace Content */}
        <section className="print:hidden flex-1 p-8 overflow-y-auto flex flex-col gap-8 min-w-0">
          {/* Stats Overview Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 shrink-0">
            <div className="relative overflow-hidden bg-gradient-to-br from-white dark:from-slate-900 to-indigo-50/20 dark:to-indigo-950/10 p-5 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none">
              <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-gradient-to-br from-indigo-500/5 to-emerald-500/5 transform skew-x-12 rotate-45 pointer-events-none"></div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1 relative z-10">Active Services</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white relative z-10">{services.filter(s => s.isActive).length}</h3>
              <div className="h-1 bg-indigo-100 dark:bg-slate-800 rounded-full mt-3 overflow-hidden relative z-10">
                <div className="h-full bg-indigo-500 transition-all duration-500" style={{ width: `${Math.min(100, (services.filter(s => s.isActive).length / Math.max(1, services.length)) * 100)}%` }}></div>
              </div>
            </div>
            <div className="relative overflow-hidden bg-gradient-to-br from-white dark:from-slate-900 to-emerald-50/20 dark:to-emerald-950/10 p-5 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none">
              <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-gradient-to-br from-emerald-500/5 to-teal-500/5 transform skew-x-12 rotate-45 pointer-events-none"></div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1 relative z-10">Total Bookings</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white relative z-10">{bookings.length}</h3>
              <div className="h-1 bg-green-100 dark:bg-slate-800 rounded-full mt-3 overflow-hidden relative z-10">
                <div className="h-full bg-green-500 transition-all duration-500" style={{ width: `${Math.min(100, (bookings.length / 50) * 100)}%` }}></div>
              </div>
            </div>
            <div className="relative overflow-hidden bg-gradient-to-br from-white dark:from-slate-900 to-amber-50/20 dark:to-amber-950/10 p-5 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none">
              <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-gradient-to-br from-amber-500/5 to-orange-500/5 transform skew-x-12 rotate-45 pointer-events-none"></div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1 relative z-10">Pending Approval</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white relative z-10">{bookings.filter(b => b.status === "PENDING").length}</h3>
              <div className="h-1 bg-amber-100 dark:bg-slate-800 rounded-full mt-3 overflow-hidden relative z-10">
                <div className="h-full bg-amber-500 transition-all duration-500" style={{ width: `${Math.min(100, (bookings.filter(b => b.status === "PENDING").length / Math.max(1, bookings.length)) * 100)}%` }}></div>
              </div>
            </div>
            <div className="relative overflow-hidden bg-gradient-to-br from-white dark:from-slate-900 to-blue-50/20 dark:to-blue-950/10 p-5 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none">
              <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-gradient-to-br from-blue-500/5 to-cyan-500/5 transform skew-x-12 rotate-45 pointer-events-none"></div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1 relative z-10">API Logs / Events</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white relative z-10">{logs.length}</h3>
              <div className="h-1 bg-blue-100 dark:bg-slate-800 rounded-full mt-3 overflow-hidden relative z-10">
                <div className="h-full bg-blue-500 transition-all duration-500" style={{ width: `${Math.min(100, (logs.length / 100) * 100)}%` }}></div>
              </div>
            </div>
          </div>
 
           {/* TAB CONTENTS */}
           <div className="flex-1">
             <AnimatePresence mode="wait">
               {activeTab === "customer" && (
                 <motion.div
                   key="customer"
                   initial={{ opacity: 0, y: 15 }}
                   animate={{ opacity: 1, y: 0 }}
                   exit={{ opacity: 0, y: -15 }}
                   transition={{ duration: 0.15 }}
                   className="grid grid-cols-1 lg:grid-cols-[1.618fr_1fr] gap-6"
                 >
                  {/* Service offerings card */}
                  <div className="flex flex-col gap-6">
                    <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-slate-50/70 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 p-6 shadow-sm">
                      <div className="absolute -right-4 -top-4 w-32 h-32 bg-indigo-500/5 rounded-full transform rotate-12 pointer-events-none"></div>
                      <div className="absolute -bottom-8 -left-8 w-24 h-24 bg-emerald-500/5 rounded-tl-full transform -skew-x-12 pointer-events-none"></div>
                      
                      <div className="flex items-center justify-between mb-4 relative z-10">
                        <div>
                          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Choose a Service Offering</h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400">Select any active system service below to configure your appointment booking.</p>
                        </div>
                        <span className="text-xs bg-indigo-50 text-indigo-700 font-mono font-bold px-2.5 py-1 rounded-full border border-indigo-100">
                          Public API Access
                        </span>
                      </div>
 
                       <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 relative z-10">
                        {services.length === 0 ? (
                          <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-200 col-span-1 sm:col-span-2">
                            <Info className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                            <p className="text-sm font-medium text-slate-600">No services available</p>
                            <p className="text-xs text-slate-400">There are currently no active service offerings.</p>
                          </div>
                        ) : (
                          services.map((srv) => (
                            <div
                              key={srv.id}
                              onClick={() => {
                                if (srv.isActive) {
                                  setSelectedService(srv);
                                  setBookingResult(null);
                                }
                              }}
                              className={`group relative border rounded-tl-2xl rounded-br-2xl rounded-tr-sm rounded-bl-sm p-5 cursor-pointer transition flex flex-col justify-between overflow-hidden ${
                                !srv.isActive
                                  ? "bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed"
                                  : selectedService?.id === srv.id
                                  ? "border-indigo-600 ring-2 ring-indigo-100 bg-indigo-50/20"
                                  : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
                              }`}
                            >
                              <div className="absolute top-0 right-0 w-16 h-16 bg-slate-500/5 rounded-bl-full pointer-events-none"></div>
                              <div className="relative z-10">
                                <div className="flex items-center justify-between mb-2">
                                  <h3 className="font-medium text-slate-900 group-hover:text-indigo-700 transition">
                                    {srv.title}
                                  </h3>
                                  {!srv.isActive && (
                                    <span className="text-[10px] bg-red-50 text-red-600 border border-red-100 font-medium px-2 py-0.5 rounded-full">
                                      Inactive
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-600 line-clamp-2 mb-4 leading-relaxed">
                                  {srv.description || "No description provided."}
                                </p>
                              </div>

                              <div className="flex items-center justify-between text-xs pt-3 border-t border-slate-100 relative z-10">
                                <span className="flex items-center gap-1 text-slate-500">
                                  <Clock className="w-3.5 h-3.5" />
                                  {srv.duration} mins
                                </span>
                                <span className="font-semibold text-slate-900">
                                  {srv.price === 0 ? "FREE" : `$${srv.price}`}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Pagination Controls */}
                      <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-200 relative z-10 text-xs text-slate-500">
                        <span>Showing Page <strong>{servicesPage}</strong> of <strong>{servicesTotalPages}</strong> ({servicesTotal} services)</span>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => setServicesPage(p => Math.max(1, p - 1))}
                            disabled={servicesPage <= 1}
                            className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-md disabled:opacity-40 transition font-medium text-slate-700 cursor-pointer disabled:cursor-not-allowed shadow-sm"
                          >
                            Prev
                          </button>
                          <button
                            onClick={() => setServicesPage(p => Math.min(servicesTotalPages, p + 1))}
                            disabled={servicesPage >= servicesTotalPages}
                            className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-md disabled:opacity-40 transition font-medium text-slate-700 cursor-pointer disabled:cursor-not-allowed shadow-sm"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    </div>
 
                    {/* Customer appointment tracking container */}
                    <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-slate-50/70 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 p-6 shadow-sm">
                      <div className="absolute -left-6 -bottom-6 w-24 h-24 bg-amber-500/5 rounded-full pointer-events-none"></div>
                      <div className="absolute -right-4 -top-4 w-32 h-32 bg-indigo-500/5 rounded-full pointer-events-none"></div>
                      
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1 relative z-10">Track & Manage My Appointments</h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 relative z-10">Search bookings by your customer email to verify, complete, or cancel scheduled slots.</p>

                      <form onSubmit={handleTrackBookings} className="flex gap-2 max-w-lg mb-6 relative z-10">
                        <div className="relative flex-1">
                          <Search className="absolute left-3 top-2.5 w-4.5 h-4.5 text-slate-400" />
                          <input
                            type="email"
                            required
                            placeholder="Enter your customer email (e.g., jane.doe@example.com)"
                            value={trackEmail}
                            onChange={(e) => setTrackEmail(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-900 dark:text-white"
                          />
                        </div>
                        <button
                          type="submit"
                          className="bg-slate-900 dark:bg-indigo-600 dark:hover:bg-indigo-700 text-white hover:bg-slate-800 text-sm font-medium px-4 py-2 rounded-lg transition shrink-0"
                        >
                          Find Slots
                        </button>
                      </form>
 
                      {trackSubmitted && (
                        <div className="relative z-10">
                          <div className="flex justify-between items-center mb-4">
                            <span className="text-xs font-semibold text-slate-700">Appointments List</span>
                            <select
                              value={customerStatusFilter}
                              onChange={(e) => setCustomerStatusFilter(e.target.value)}
                              className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 w-40 font-medium text-slate-700 shadow-sm cursor-pointer"
                            >
                              <option value="ALL">All Statuses</option>
                              <option value="PENDING">Pending</option>
                              <option value="CONFIRMED">Confirmed</option>
                              <option value="COMPLETED">Completed</option>
                              <option value="CANCELLED">Cancelled</option>
                            </select>
                          </div>

                          {trackedBookings && trackedBookings.filter(b => customerStatusFilter === "ALL" || b.status === customerStatusFilter).length > 0 ? (
                            <div className="border border-slate-100 rounded-xl divide-y divide-slate-100 overflow-hidden bg-white shadow-sm">
                              {trackedBookings
                                .filter(b => customerStatusFilter === "ALL" || b.status === customerStatusFilter)
                                .map((bkg) => {
                                  const srv = allServices.find((s) => s.id === bkg.serviceId);
                                  return (
                                    <div key={bkg.id} className="p-4 flex flex-col sm:flex-row justify-between sm:items-center gap-4 hover:bg-slate-50/50 transition">
                                      <div>
                                        <div className="flex items-center gap-2 mb-1">
                                          <span className="text-xs font-mono font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                                            {bkg.id}
                                          </span>
                                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                            bkg.status === "CONFIRMED" ? "bg-emerald-50 text-emerald-700 border border-emerald-100" :
                                            bkg.status === "COMPLETED" ? "bg-blue-50 text-blue-700 border border-blue-100" :
                                            bkg.status === "CANCELLED" ? "bg-red-50 text-red-700 border border-red-100" :
                                            "bg-amber-50 text-amber-700 border border-amber-100"
                                          }`}>
                                            {bkg.status}
                                          </span>
                                        </div>
                                        <h4 className="text-sm font-semibold text-slate-800">
                                          {srv?.title || "Unknown Offering"}
                                        </h4>
                                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                                          <span className="flex items-center gap-1">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {bkg.bookingDate}
                                          </span>
                                          <span className="flex items-center gap-1">
                                            <Clock className="w-3.5 h-3.5" />
                                            {bkg.bookingTime}
                                          </span>
                                        </div>
                                      </div>
   
                                      <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                                        {(bkg.status === "CONFIRMED" || bkg.status === "COMPLETED") && (
                                          <button
                                            id={`print-btn-${bkg.id}`}
                                            onClick={() => setSelectedInvoice(bkg)}
                                            className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-900/50 px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 font-medium cursor-pointer shadow-sm"
                                            title="Print Invoice / Summary"
                                          >
                                            <Printer className="w-3.5 h-3.5" />
                                            Print Invoice
                                          </button>
                                        )}
                                        {bkg.status !== "CANCELLED" && bkg.status !== "COMPLETED" && (
                                          <button
                                            onClick={() => handleCancelBooking(bkg.id)}
                                            className="text-xs text-red-600 hover:text-white hover:bg-red-600 border border-red-200 hover:border-red-600 px-3 py-1.5 rounded-lg transition font-medium cursor-pointer"
                                          >
                                            Cancel Booking
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                            </div>
                          ) : (
                            <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                              <Info className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                              <p className="text-sm font-medium text-slate-600">No appointments found</p>
                              <p className="text-xs text-slate-400">We couldn't locate any reservations matching the filter under "{trackEmail}".</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
 
                  {/* Booking reservation form column */}
                  <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-slate-50/70 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 p-6 shadow-sm flex flex-col justify-between h-fit">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 mb-1">Configure Appointment</h2>
                      <p className="text-xs text-slate-500 mb-6">Input client information to secure the booking on the selected time slot.</p>

                      {selectedService ? (
                        <div className="mb-6 p-4 bg-indigo-50/30 border border-indigo-100 rounded-xl flex items-center justify-between">
                          <div>
                            <p className="text-[10px] text-indigo-600 font-mono font-bold uppercase tracking-wider">Selected Offering</p>
                            <h3 className="text-sm font-semibold text-slate-900">{selectedService.title}</h3>
                            <p className="text-xs text-slate-500">${selectedService.price} &bull; {selectedService.duration} minutes</p>
                          </div>
                          <button
                            onClick={() => {
                              setSelectedService(null);
                              setBookingResult(null);
                            }}
                            className="text-xs text-slate-500 hover:text-slate-800 underline font-medium"
                          >
                            Change
                          </button>
                        </div>
                      ) : (
                        <div className="mb-6 p-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center">
                          <p className="text-xs font-medium text-slate-600">No Service Selected</p>
                          <p className="text-[11px] text-slate-400 mt-1">Please pick a service offering from the list to enable booking scheduling.</p>
                        </div>
                      )}

                      <form onSubmit={handleCreateBooking} className="flex flex-col gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Your Full Name</label>
                          <input
                            type="text"
                            required
                            disabled={!selectedService}
                            placeholder="John Doe"
                            value={bookingForm.customerName}
                            onChange={(e) => setBookingForm({ ...bookingForm, customerName: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 focus:bg-white"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                          <input
                            type="email"
                            required
                            disabled={!selectedService}
                            placeholder="john.doe@example.com"
                            value={bookingForm.customerEmail}
                            onChange={(e) => setBookingForm({ ...bookingForm, customerEmail: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 focus:bg-white"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                          <input
                            type="tel"
                            required
                            disabled={!selectedService}
                            placeholder="+65 8888 8888"
                            value={bookingForm.customerPhone}
                            onChange={(e) => setBookingForm({ ...bookingForm, customerPhone: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 focus:bg-white"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Date</label>
                            <input
                              type="date"
                              required
                              disabled={!selectedService}
                              value={bookingForm.bookingDate}
                              onChange={(e) => setBookingForm({ ...bookingForm, bookingDate: e.target.value })}
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 focus:bg-white"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Time</label>
                            <select
                              required
                              disabled={!selectedService}
                              value={bookingForm.bookingTime}
                              onChange={(e) => setBookingForm({ ...bookingForm, bookingTime: e.target.value })}
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 focus:bg-white"
                            >
                              <option value="09:00">09:00 AM</option>
                              <option value="10:00">10:00 AM</option>
                              <option value="11:00">11:00 AM</option>
                              <option value="13:00">01:00 PM</option>
                              <option value="14:00">02:00 PM</option>
                              <option value="15:00">03:00 PM</option>
                              <option value="16:00">04:00 PM</option>
                            </select>
                          </div>
                        </div>

                        {selectedService && bookingForm.bookingDate && (
                          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center gap-2">
                            {checkingSlotAvailability ? (
                              <p className="text-[10px] text-slate-500 flex items-center gap-1.5 animate-pulse">
                                <span className="w-2 h-2 rounded-full bg-indigo-500"></span> Validating slot availability...
                              </p>
                            ) : isSlotAvailable === true ? (
                              <p className="text-[10px] text-emerald-600 flex items-center gap-1.5 font-semibold">
                                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> This appointment slot is available!
                              </p>
                            ) : isSlotAvailable === false ? (
                              <p className="text-[10px] text-red-600 flex items-center gap-1.5 font-semibold">
                                <XCircle className="w-4 h-4 text-red-500" /> Slot already booked! Double-booking prevented.
                              </p>
                            ) : (
                              <p className="text-[10px] text-slate-400">
                                Enter a date to check availability.
                              </p>
                            )}
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Special Notes (Optional)</label>
                          <textarea
                            disabled={!selectedService}
                            placeholder="Add details about your goals..."
                            rows={2}
                            value={bookingForm.notes}
                            onChange={(e) => setBookingForm({ ...bookingForm, notes: e.target.value })}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 focus:bg-white"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={!selectedService || checkingSlotAvailability || isSlotAvailable === false}
                          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs py-2.5 rounded-lg transition disabled:opacity-50 shadow"
                        >
                          {checkingSlotAvailability ? "Verifying Availability..." : isSlotAvailable === false ? "Slot Unavailable" : "Confirm & Book Appointment"}
                        </button>
                      </form>
                    </div>

                    <div className="mt-6">
                      {bookingResult && (
                        <div className={`p-4 rounded-xl border flex items-start gap-2.5 ${
                          bookingResult.success 
                            ? "bg-emerald-50 border-emerald-100 text-emerald-800" 
                            : "bg-red-50 border-red-100 text-red-800"
                        }`}>
                          {bookingResult.success ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <p className="text-xs font-semibold">
                              {bookingResult.success ? "Booking Succeeded" : "Business Rule Error"}
                            </p>
                            <p className="text-[11px] leading-relaxed mt-0.5">{bookingResult.message}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === "admin" && (
                <motion.div
                  key="admin"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.15 }}
                  className="flex flex-col gap-6"
                >
                  {!authToken ? (
                    /* ADMIN LOGIN VIEW */
                    <div className="max-w-md mx-auto relative overflow-hidden bg-gradient-to-br from-white via-white to-slate-50/70 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 p-8 shadow-sm w-full my-12">
                      <div className="absolute -right-4 -top-4 w-32 h-32 bg-indigo-500/5 rounded-full pointer-events-none"></div>
                      <div className="absolute -left-6 -bottom-6 w-24 h-24 bg-emerald-500/5 rounded-full pointer-events-none"></div>
                      <div className="relative z-10">
                        <div className="text-center mb-6">
                          <Lock className="w-10 h-10 text-indigo-600 mx-auto mb-2" />
                          <h2 className="text-lg font-semibold text-slate-900">Admin Control Panel</h2>
                          <p className="text-xs text-slate-500 mt-1">Please sign in with administrative staff credentials to manage bookings.</p>
                        </div>

                        {adminError && (
                          <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-lg text-xs text-red-700 flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                            <span>{adminError}</span>
                          </div>
                        )}

                        <form onSubmit={handleAdminAuth} className="flex flex-col gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Admin Email Address</label>
                            <input
                              type="email"
                              required
                              placeholder="admin@entwoh.com"
                              value={adminLoginForm.email}
                              onChange={(e) => setAdminLoginForm({ ...adminLoginForm, email: e.target.value })}
                              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-900"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Security Password</label>
                            <input
                              type="password"
                              required
                              placeholder="••••••••"
                              value={adminLoginForm.password}
                              onChange={(e) => setAdminLoginForm({ ...adminLoginForm, password: e.target.value })}
                              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-900"
                            />
                          </div>

                          <button
                            type="submit"
                            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs py-2.5 rounded-lg transition mt-2 shadow"
                          >
                            Secure Sign In
                          </button>
                        </form>

                        <div className="relative my-6 flex items-center justify-center">
                          <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-slate-200 dark:border-slate-800"></div>
                          </div>
                          <span className="relative bg-white dark:bg-slate-900 px-3 text-[10px] text-slate-400 font-mono uppercase">Or test immediately</span>
                        </div>

                        <button
                          onClick={quickLogin}
                          className="w-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium text-xs py-2.5 rounded-lg transition flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700 shadow-sm"
                        >
                          <Play className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          Quick Auto-Login as Admin
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* ADMIN FULL-PANEL VIEW */
                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.618fr] gap-6">
                      
                      {/* Services offerings sidebar */}
                      <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-slate-50/70 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 p-6 shadow-sm flex flex-col justify-between h-fit">
                        <div className="absolute -left-6 -bottom-6 w-24 h-24 bg-indigo-500/5 rounded-full pointer-events-none"></div>
                        <div className="absolute -right-4 -top-4 w-32 h-32 bg-indigo-500/5 rounded-full pointer-events-none"></div>
                        <div className="relative z-10">
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Services List</h2>
                            <button
                              onClick={() => {
                                setEditingService(null);
                                setServiceForm({ title: "", description: "", duration: 60, price: 100, isActive: true });
                                setShowServiceForm(true);
                                scrollToServiceForm();
                              }}
                              className="p-1 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg transition"
                              title="Create Service Offering"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="flex flex-col gap-3">
                            {services.map((srv) => (
                              <div key={srv.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col justify-between hover:border-slate-300 transition">
                                <div className="flex justify-between items-start mb-2">
                                  <div className="max-w-[75%]">
                                    <h3 className="text-xs font-semibold text-slate-800 truncate" title={srv.title}>{srv.title}</h3>
                                    <p className="text-[10px] text-slate-500 mt-0.5">{srv.duration} mins &bull; ${srv.price}</p>
                                  </div>
                                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                    srv.isActive ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                                  }`}>
                                    {srv.isActive ? "ACTIVE" : "INACTIVE"}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-100 justify-end">
                                  <button
                                    onClick={() => handleEditServiceInit(srv)}
                                    className="p-1 hover:bg-slate-200 text-slate-600 hover:text-slate-900 rounded transition"
                                    title="Edit Service"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteService(srv.id)}
                                    className="p-1 hover:bg-red-50 text-red-600 hover:text-red-700 rounded transition"
                                    title="Delete Service"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Admin Services Pagination Controls */}
                          <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 text-[11px] text-slate-500">
                            <span>Page <strong>{servicesPage}</strong> of <strong>{servicesTotalPages}</strong></span>
                            <div className="flex gap-1">
                              <button
                                onClick={() => setServicesPage(p => Math.max(1, p - 1))}
                                disabled={servicesPage <= 1}
                                className="px-2 py-0.5 bg-white hover:bg-slate-50 border border-slate-200 rounded disabled:opacity-40 transition font-medium text-slate-700 cursor-pointer disabled:cursor-not-allowed shadow-sm"
                              >
                                Prev
                              </button>
                              <button
                                onClick={() => setServicesPage(p => Math.min(servicesTotalPages, p + 1))}
                                disabled={servicesPage >= servicesTotalPages}
                                className="px-2 py-0.5 bg-white hover:bg-slate-50 border border-slate-200 rounded disabled:opacity-40 transition font-medium text-slate-700 cursor-pointer disabled:cursor-not-allowed shadow-sm"
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        </div>

                        {showServiceForm && (
                          <div ref={serviceFormRef} className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-6">
                            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4">
                              {editingService ? "Edit Offering" : "Create Offering"}
                            </h3>
                            <form onSubmit={handleCreateOrUpdateService} className="flex flex-col gap-3 text-xs">
                              <div>
                                <label className="block text-[10px] font-bold text-slate-700 mb-1">Service Title</label>
                                <input
                                  type="text"
                                  required
                                  placeholder="E.g., High-Level Optimization"
                                  value={serviceForm.title}
                                  onChange={(e) => setServiceForm({ ...serviceForm, title: e.target.value })}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
                                />
                              </div>

                              <div>
                                <label className="block text-[10px] font-bold text-slate-700 mb-1">Description</label>
                                <textarea
                                  placeholder="E.g., Profile memory heaps, thread locks..."
                                  rows={2}
                                  value={serviceForm.description}
                                  onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Duration (min)</label>
                                  <input
                                    type="number"
                                    required
                                    min={1}
                                    value={serviceForm.duration}
                                    onChange={(e) => setServiceForm({ ...serviceForm, duration: Number(e.target.value) })}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Price ($)</label>
                                  <input
                                    type="number"
                                    required
                                    min={0}
                                    value={serviceForm.price}
                                    onChange={(e) => setServiceForm({ ...serviceForm, price: Number(e.target.value) })}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
                                  />
                                </div>
                              </div>

                              <div className="flex items-center gap-2 my-1">
                                <input
                                  type="checkbox"
                                  id="isActive"
                                  checked={serviceForm.isActive}
                                  onChange={(e) => setServiceForm({ ...serviceForm, isActive: e.target.checked })}
                                  className="rounded text-indigo-600 focus:ring-indigo-500"
                                />
                                <label htmlFor="isActive" className="text-[10px] font-bold text-slate-700">Set Active Offering</label>
                              </div>

                              <div className="flex gap-2 justify-end mt-2">
                                <button
                                  type="button"
                                  onClick={() => setShowServiceForm(false)}
                                  className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 font-medium transition"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium shadow-sm transition"
                                >
                                  Save Service
                                </button>
                              </div>
                            </form>
                          </div>
                        )}
                      </div>
                      </div>
 
                      {/* Bookings workflow controller */}
                      <div className="relative overflow-hidden bg-gradient-to-br from-white dark:from-slate-900 via-white dark:via-slate-900 to-slate-50/70 dark:to-slate-900/70 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
                        <div className="absolute -right-4 -top-4 w-32 h-32 bg-indigo-500/5 rounded-full pointer-events-none"></div>
                        <div className="absolute -left-6 -bottom-6 w-24 h-24 bg-emerald-500/5 rounded-full pointer-events-none"></div>
                        <div className="relative z-10">
                          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
                            <div>
                              <h2 className="text-base font-bold text-slate-900">Manage Customer Bookings</h2>
                              <p className="text-xs text-slate-500">Live tracker showing customer appointments, allowing confirmation, completion, or cancellations.</p>
                            </div>
                            <span className="text-[10px] bg-indigo-50 text-indigo-700 font-mono font-bold px-2.5 py-1 rounded-full w-fit self-start sm:self-auto border border-indigo-100">
                              Admin API Access
                            </span>
                          </div>

                          {/* IN-APP NOTIFICATIONS FOR NEW PENDING BOOKINGS */}
                          {(() => {
                            const newPendings = allBookings.filter(b => b.status === "PENDING" && !acknowledgedBookingIds.includes(b.id));
                            if (newPendings.length === 0) return null;
                            return (
                              <div className="mb-6 bg-amber-500/10 dark:bg-amber-500/5 border border-amber-500/30 rounded-2xl p-4 shadow-sm animate-fade-in">
                                <div className="flex items-center justify-between mb-3">
                                  <div className="flex items-center gap-2">
                                    <span className="relative flex h-2 w-2">
                                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-75"></span>
                                      <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-600"></span>
                                    </span>
                                    <h4 className="text-xs font-black text-amber-800 dark:text-amber-300 uppercase tracking-wider font-mono">
                                      New Pending Bookings ({newPendings.length})
                                    </h4>
                                  </div>
                                  <button
                                    onClick={() => {
                                      // Acknowledge all of them
                                      newPendings.forEach(p => acknowledgeBooking(p.id));
                                    }}
                                    className="text-[10px] text-amber-700 dark:text-amber-400 hover:text-amber-950 font-bold bg-amber-500/20 px-2 py-0.5 rounded-md hover:bg-amber-500/30 transition cursor-pointer"
                                  >
                                    Dismiss All Notifications
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {newPendings.map(bkg => {
                                    const srv = allServices.find(s => s.id === bkg.serviceId);
                                    return (
                                      <div key={bkg.id} className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-950/50 p-3 rounded-xl flex flex-col justify-between shadow-xs relative">
                                        <div>
                                          <div className="flex items-start justify-between gap-1 mb-1">
                                            <span className="text-[9px] font-bold text-slate-400 font-mono">#{bkg.id.slice(-6)}</span>
                                            <span className="text-[9px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-400 px-1.5 py-0.5 rounded">NEW PENDING</span>
                                          </div>
                                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{bkg.customerName}</p>
                                          <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">{srv ? srv.title : "Custom Service"}</p>
                                          <p className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 mt-1 flex items-center gap-1">
                                            <Calendar className="w-3.5 h-3.5 shrink-0" /> {bkg.bookingDate} @ {bkg.bookingTime}
                                          </p>
                                        </div>
                                        <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 mt-2 pt-2">
                                          <button
                                            onClick={() => {
                                              setSelectedAdminBooking(bkg);
                                            }}
                                            className="text-[10px] text-slate-600 dark:text-slate-300 hover:underline"
                                          >
                                            View Details
                                          </button>
                                          <div className="flex items-center gap-1">
                                            <button
                                              onClick={() => {
                                                handleUpdateBookingStatus(bkg.id, "CONFIRMED");
                                                acknowledgeBooking(bkg.id);
                                              }}
                                              className="text-[9px] bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-2 py-0.5 rounded cursor-pointer transition shadow-xs"
                                            >
                                              Confirm
                                            </button>
                                            <button
                                              onClick={() => acknowledgeBooking(bkg.id)}
                                              className="text-[9px] text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 font-bold px-1.5 py-0.5 cursor-pointer"
                                              title="Dismiss notification"
                                            >
                                              Dismiss
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}

                          {/* RECHARTS CHARTS GRID */}
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                            {/* RECHARTS DAILY BOOKINGS BAR CHART */}
                            <div className="bg-slate-50/50 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-800 p-4 rounded-xl shadow-sm">
                              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-1.5 uppercase tracking-wider">
                                <Calendar className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" /> Bookings Per Day (Last 7 Days)
                              </h3>
                              <div className="h-48 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart data={getDailyBookingsChartData()} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" className="dark:stroke-slate-800" />
                                    <XAxis 
                                      dataKey="label" 
                                      tickLine={false} 
                                      axisLine={false} 
                                      tick={{ fontSize: 9, fill: "#64748b", fontWeight: 500 }} 
                                    />
                                    <YAxis 
                                      tickLine={false} 
                                      axisLine={false} 
                                      tick={{ fontSize: 9, fill: "#64748b", fontWeight: 500 }} 
                                      allowDecimals={false}
                                    />
                                    <Tooltip 
                                      contentStyle={{ 
                                        backgroundColor: "#0f172a", 
                                        border: "none", 
                                        borderRadius: "6px", 
                                        fontSize: "10px", 
                                        color: "#fff" 
                                      }}
                                      itemStyle={{ color: "#a5b4fc" }}
                                      cursor={{ fill: "rgba(99, 102, 241, 0.05)" }}
                                    />
                                    <Bar 
                                      dataKey="count" 
                                      name="Bookings" 
                                      fill="url(#indigoGradient)" 
                                      radius={[4, 4, 0, 0]} 
                                      maxBarSize={28}
                                    />
                                    <defs>
                                      <linearGradient id="indigoGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#6366f1" stopOpacity={0.9} />
                                        <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.9} />
                                      </linearGradient>
                                    </defs>
                                  </BarChart>
                                </ResponsiveContainer>
                              </div>
                            </div>

                            {/* RECHARTS SERVICE POPULARITY BAR CHART */}
                            <div className="bg-slate-50/50 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-800 p-4 rounded-xl shadow-sm">
                              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-1.5 uppercase tracking-wider">
                                <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> Booking Distribution by Service
                              </h3>
                              <div className="h-48 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart 
                                    data={getServicePopularityData()} 
                                    layout="vertical"
                                    margin={{ top: 5, right: 10, left: -10, bottom: 5 }}
                                  >
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" className="dark:stroke-slate-800" />
                                    <XAxis 
                                      type="number"
                                      tickLine={false} 
                                      axisLine={false} 
                                      tick={{ fontSize: 9, fill: "#64748b", fontWeight: 500 }} 
                                      allowDecimals={false}
                                    />
                                    <YAxis 
                                      type="category"
                                      dataKey="name" 
                                      tickLine={false} 
                                      axisLine={false} 
                                      tick={{ fontSize: 8, fill: "#64748b", fontWeight: 500 }} 
                                      width={80}
                                    />
                                    <Tooltip 
                                      contentStyle={{ 
                                        backgroundColor: "#0f172a", 
                                        border: "none", 
                                        borderRadius: "6px", 
                                        fontSize: "10px", 
                                        color: "#fff" 
                                      }}
                                      itemStyle={{ color: "#34d399" }}
                                      cursor={{ fill: "rgba(16, 185, 129, 0.05)" }}
                                    />
                                    <Bar 
                                      dataKey="count" 
                                      name="Bookings" 
                                      fill="url(#emeraldGradient)" 
                                      radius={[0, 4, 4, 0]} 
                                      maxBarSize={16}
                                    />
                                    <defs>
                                      <linearGradient id="emeraldGradient" x1="0" y1="0" x2="1" y2="0">
                                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.9} />
                                        <stop offset="100%" stopColor="#059669" stopOpacity={0.9} />
                                      </linearGradient>
                                    </defs>
                                  </BarChart>
                                </ResponsiveContainer>
                              </div>
                            </div>
                          </div>

                          {/* STATUS DISTRIBUTION WIDGET */}
                          <div className="mb-6 bg-slate-50/50 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-800 p-4 rounded-xl shadow-sm">
                            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-1.5 uppercase tracking-wider">
                              <Database className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" /> Bookings Status Distribution
                            </h3>
                            {(() => {
                              const totalAllBookings = allBookings.length;
                              const divTotal = totalAllBookings || 1;
                              const pending = allBookings.filter(b => b.status === "PENDING").length;
                              const confirmed = allBookings.filter(b => b.status === "CONFIRMED").length;
                              const completed = allBookings.filter(b => b.status === "COMPLETED").length;
                              const cancelled = allBookings.filter(b => b.status === "CANCELLED").length;

                              const pendingPct = (pending / divTotal) * 100;
                              const confirmedPct = (confirmed / divTotal) * 100;
                              const completedPct = (completed / divTotal) * 100;
                              const cancelledPct = (cancelled / divTotal) * 100;

                              return (
                                <div className="space-y-4">
                                  {/* Segmented Progress Bar */}
                                  <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex shadow-inner">
                                    {totalAllBookings === 0 ? (
                                      <div className="w-full h-full bg-slate-200 dark:bg-slate-700 text-[10px] text-slate-400 flex items-center justify-center font-semibold">No bookings found</div>
                                    ) : (
                                      <>
                                        {pending > 0 && (
                                          <div 
                                            className="bg-amber-500 h-full transition-all duration-500" 
                                            style={{ width: `${pendingPct}%` }}
                                            title={`Pending: ${pending} (${Math.round(pendingPct)}%)`}
                                          />
                                        )}
                                        {confirmed > 0 && (
                                          <div 
                                            className="bg-indigo-500 h-full transition-all duration-500" 
                                            style={{ width: `${confirmedPct}%` }}
                                            title={`Confirmed: ${confirmed} (${Math.round(confirmedPct)}%)`}
                                          />
                                        )}
                                        {completed > 0 && (
                                          <div 
                                            className="bg-emerald-500 h-full transition-all duration-500" 
                                            style={{ width: `${completedPct}%` }}
                                            title={`Completed: ${completed} (${Math.round(completedPct)}%)`}
                                          />
                                        )}
                                        {cancelled > 0 && (
                                          <div 
                                            className="bg-rose-500 h-full transition-all duration-500" 
                                            style={{ width: `${cancelledPct}%` }}
                                            title={`Cancelled: ${cancelled} (${Math.round(cancelledPct)}%)`}
                                          />
                                        )}
                                      </>
                                    )}
                                  </div>

                                  {/* Status Metrics Legend Grid */}
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    {/* Pending */}
                                    <div className="flex items-center gap-2 bg-white dark:bg-slate-900/60 p-2 rounded-xl border border-slate-100 dark:border-slate-800/80 shadow-xs">
                                      <div className="w-2.5 h-2.5 bg-amber-500 rounded-full shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider font-mono">Pending</p>
                                        <p className="text-xs font-black text-slate-800 dark:text-slate-200 mt-0.5">
                                          {pending} <span className="text-[9px] font-normal text-slate-400 font-mono">({totalAllBookings > 0 ? Math.round(pendingPct) : 0}%)</span>
                                        </p>
                                      </div>
                                    </div>
                                    
                                    {/* Confirmed */}
                                    <div className="flex items-center gap-2 bg-white dark:bg-slate-900/60 p-2 rounded-xl border border-slate-100 dark:border-slate-800/80 shadow-xs">
                                      <div className="w-2.5 h-2.5 bg-indigo-500 rounded-full shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider font-mono">Confirmed</p>
                                        <p className="text-xs font-black text-slate-800 dark:text-slate-200 mt-0.5">
                                          {confirmed} <span className="text-[9px] font-normal text-slate-400 font-mono">({totalAllBookings > 0 ? Math.round(confirmedPct) : 0}%)</span>
                                        </p>
                                      </div>
                                    </div>

                                    {/* Completed */}
                                    <div className="flex items-center gap-2 bg-white dark:bg-slate-900/60 p-2 rounded-xl border border-slate-100 dark:border-slate-800/80 shadow-xs">
                                      <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider font-mono">Completed</p>
                                        <p className="text-xs font-black text-slate-800 dark:text-slate-200 mt-0.5">
                                          {completed} <span className="text-[9px] font-normal text-slate-400 font-mono">({totalAllBookings > 0 ? Math.round(completedPct) : 0}%)</span>
                                        </p>
                                      </div>
                                    </div>

                                    {/* Cancelled */}
                                    <div className="flex items-center gap-2 bg-white dark:bg-slate-900/60 p-2 rounded-xl border border-slate-100 dark:border-slate-800/80 shadow-xs">
                                      <div className="w-2.5 h-2.5 bg-rose-500 rounded-full shrink-0" />
                                      <div className="min-w-0">
                                        <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-bold tracking-wider font-mono">Cancelled</p>
                                        <p className="text-xs font-black text-slate-800 dark:text-slate-200 mt-0.5">
                                          {cancelled} <span className="text-[9px] font-normal text-slate-400 font-mono">({totalAllBookings > 0 ? Math.round(cancelledPct) : 0}%)</span>
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>

                        {/* Search & Filters */}
                        <div className="flex flex-col lg:flex-row gap-4 mb-6 bg-slate-50/50 dark:bg-slate-900/10 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                          <div className="flex flex-col sm:flex-row flex-1 gap-3">
                            <div className="relative flex-1">
                              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                              <input
                                type="text"
                                placeholder="Search bookings by customer name or email..."
                                value={bookingSearch}
                                onChange={(e) => setBookingSearch(e.target.value)}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg pl-9 pr-4 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
                              />
                            </div>

                            <select
                              value={bookingStatusFilter}
                              onChange={(e) => setBookingStatusFilter(e.target.value)}
                              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white w-full sm:w-44"
                            >
                              <option value="ALL">All Statuses</option>
                              <option value="PENDING">Pending Only</option>
                              <option value="CONFIRMED">Confirmed Only</option>
                              <option value="COMPLETED">Completed Only</option>
                              <option value="CANCELLED">Cancelled Only</option>
                            </select>
                          </div>

                          {/* Date Range Selection */}
                          <div className="flex flex-col sm:flex-row gap-3 items-center">
                            <div className="flex items-center gap-2 w-full sm:w-auto">
                              <span className="text-[10px] uppercase tracking-wider font-mono text-slate-400">From</span>
                              <input
                                type="date"
                                value={bookingStartDate}
                                onChange={(e) => setBookingStartDate(e.target.value)}
                                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-600 dark:text-slate-300 w-full sm:w-auto"
                              />
                            </div>
                            <div className="flex items-center gap-2 w-full sm:w-auto">
                              <span className="text-[10px] uppercase tracking-wider font-mono text-slate-400">To</span>
                              <input
                                type="date"
                                value={bookingEndDate}
                                onChange={(e) => setBookingEndDate(e.target.value)}
                                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-600 dark:text-slate-300 w-full sm:w-auto"
                              />
                            </div>
                            {(bookingStartDate || bookingEndDate) && (
                              <button
                                onClick={() => {
                                  setBookingStartDate("");
                                  setBookingEndDate("");
                                }}
                                className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline shrink-0 font-bold"
                              >
                                Clear Dates
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Bookings table */}
                        <div className="overflow-x-auto border border-slate-200 rounded-xl">
                          <table className="w-full border-collapse text-left text-xs text-slate-600">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 font-medium text-slate-700 text-[10px] uppercase tracking-wider">
                                <th className="px-4 py-3 font-semibold">ID / Customer</th>
                                <th className="px-4 py-3 font-semibold">Service Offer</th>
                                <th className="px-4 py-3 font-semibold">Schedule</th>
                                <th className="px-4 py-3 font-semibold">Status</th>
                                <th className="px-4 py-3 font-semibold text-right">Actions Workflow</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {bookings
                                .filter((b) => {
                                  const searchMatch =
                                    b.customerName.toLowerCase().includes(bookingSearch.toLowerCase()) ||
                                    b.customerEmail.toLowerCase().includes(bookingSearch.toLowerCase());
                                  const statusMatch =
                                    bookingStatusFilter === "ALL" || b.status === bookingStatusFilter;
                                  return searchMatch && statusMatch;
                                })
                                .map((bkg) => {
                                  const srv = allServices.find((s) => s.id === bkg.serviceId);
                                  return (
                                    <tr key={bkg.id} className="hover:bg-slate-50/50 transition">
                                      <td className="px-4 py-3">
                                        <div className="flex flex-col">
                                          <span className="font-mono text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded w-fit mb-1">{bkg.id}</span>
                                          <span className="font-medium text-slate-900">{bkg.customerName}</span>
                                          <span className="text-[10px] text-slate-500">{bkg.customerEmail} &bull; {bkg.customerPhone}</span>
                                        </div>
                                      </td>
                                      <td className="px-4 py-3">
                                        <div className="flex flex-col">
                                          <span className="font-medium text-slate-800">{srv?.title || "Unknown Offering"}</span>
                                          {bkg.notes && <span className="text-[10px] text-slate-500 italic mt-0.5 max-w-[200px] truncate" title={bkg.notes}>"{bkg.notes}"</span>}
                                        </div>
                                      </td>
                                      <td className="px-4 py-3">
                                        <div className="flex flex-col gap-1">
                                          <span className="flex items-center gap-1 text-slate-800">
                                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                            {bkg.bookingDate}
                                            {isUpcoming24Hours(bkg.bookingDate, bkg.bookingTime, bkg.status) && (
                                              <span className="inline-flex items-center text-[9px] font-bold bg-amber-500/10 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-200/50 dark:border-amber-500/30 px-1.5 py-0.5 rounded-md animate-pulse ml-1 shrink-0 select-none">
                                                Upcoming (24h)
                                              </span>
                                            )}
                                          </span>
                                          <span className="flex items-center gap-1 text-slate-500">
                                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                                            {bkg.bookingTime}
                                          </span>
                                        </div>
                                      </td>
                                      <td className="px-4 py-3">
                                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                          bkg.status === "CONFIRMED" ? "bg-emerald-50 text-emerald-700 border border-emerald-100" :
                                          bkg.status === "COMPLETED" ? "bg-blue-50 text-blue-700 border border-blue-100" :
                                          bkg.status === "CANCELLED" ? "bg-red-50 text-red-700 border border-red-100" :
                                          "bg-amber-50 text-amber-700 border border-amber-100"
                                        }`}>
                                          {bkg.status}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 text-right">
                                        <div className="flex gap-1.5 justify-end items-center">
                                          <button
                                            id={`expand-btn-${bkg.id}`}
                                            onClick={() => setSelectedAdminBooking(bkg)}
                                            className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 rounded transition cursor-pointer"
                                            title="Expand Booking Details"
                                          >
                                            <Eye className="w-4 h-4" />
                                          </button>
                                          {bkg.status === "PENDING" && (
                                            <>
                                              <button
                                                onClick={() => handleUpdateBookingStatus(bkg.id, "CONFIRMED")}
                                                className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2 py-1 rounded border border-emerald-100 text-[10px] font-bold transition"
                                              >
                                                Confirm
                                              </button>
                                              <button
                                                onClick={() => handleUpdateBookingStatus(bkg.id, "CANCELLED")}
                                                className="bg-red-50 text-red-700 hover:bg-red-100 px-2 py-1 rounded border border-red-100 text-[10px] font-bold transition"
                                              >
                                                Cancel
                                              </button>
                                            </>
                                          )}

                                          {bkg.status === "CONFIRMED" && (
                                            <>
                                              <button
                                                onClick={() => handleUpdateBookingStatus(bkg.id, "COMPLETED")}
                                                className="bg-blue-50 text-blue-700 hover:bg-blue-100 px-2 py-1 rounded border border-blue-100 text-[10px] font-bold transition"
                                              >
                                                Complete
                                              </button>
                                              <button
                                                onClick={() => handleUpdateBookingStatus(bkg.id, "CANCELLED")}
                                                className="bg-red-50 text-red-700 hover:bg-red-100 px-2 py-1 rounded border border-red-100 text-[10px] font-bold transition"
                                              >
                                                Cancel
                                              </button>
                                            </>
                                          )}

                                          {bkg.status === "CANCELLED" && (
                                            <span className="text-[10px] text-slate-400 font-mono italic">No actions allowed</span>
                                          )}

                                          {bkg.status === "COMPLETED" && (
                                            <span className="text-[10px] text-slate-400 font-mono italic">Archived (Archived)</span>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}

                              {bookings.length === 0 && (
                                <tr>
                                  <td colSpan={5} className="text-center py-12 text-slate-400">
                                    No appointments scheduled. Add a booking on the Customer page.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>

                        {/* Bookings Pagination Controls */}
                        <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-200 relative z-10 text-xs text-slate-500">
                          <span>Showing Page <strong>{bookingsPage}</strong> of <strong>{bookingsTotalPages}</strong> ({bookingsTotal} bookings)</span>
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => setBookingsPage(p => Math.max(1, p - 1))}
                              disabled={bookingsPage <= 1}
                              className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-md disabled:opacity-40 transition font-medium text-slate-700 cursor-pointer disabled:cursor-not-allowed shadow-sm"
                            >
                              Prev
                            </button>
                            <button
                              onClick={() => setBookingsPage(p => Math.min(bookingsTotalPages, p + 1))}
                              disabled={bookingsPage >= bookingsTotalPages}
                              className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-md disabled:opacity-40 transition font-medium text-slate-700 cursor-pointer disabled:cursor-not-allowed shadow-sm"
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {activeTab === "swagger" && (
                <motion.div
                  key="swagger"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.15 }}
                  className="grid grid-cols-1 lg:grid-cols-[1fr_1.618fr] gap-6"
                >
                  {/* Endpoints specification side */}
                  <div className="flex flex-col gap-4">
                    <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-slate-50/70 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 p-6 shadow-sm">
                      <div className="absolute -left-6 -bottom-6 w-24 h-24 bg-indigo-500/5 rounded-full pointer-events-none"></div>
                      <div className="absolute -right-4 -top-4 w-32 h-32 bg-indigo-500/5 rounded-full pointer-events-none"></div>
                      <div className="relative z-10">
                        <div className="mb-4">
                          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">REST Specifications</h2>
                          <p className="text-xs text-slate-500 mt-1">Simulated Swagger documentation. Select an endpoint to interactively test it.</p>
                        </div>

                      <div className="flex flex-col gap-2">
                        {swaggerEndpoints.map((ep, idx) => (
                          <div
                            key={idx}
                            onClick={() => setSelectedEndpoint(ep)}
                            className={`p-3 rounded-xl border cursor-pointer transition text-left flex items-start gap-3 ${
                              selectedEndpoint.path === ep.path && selectedEndpoint.method === ep.method
                                ? "bg-indigo-50/30 border-indigo-500 shadow-sm"
                                : "bg-slate-50/50 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                            }`}
                          >
                            <span className={`text-[9px] font-mono font-bold px-2 py-1 rounded text-white shrink-0 ${
                              ep.method === "POST" ? "bg-emerald-600" :
                              ep.method === "PUT" ? "bg-amber-600" :
                              ep.method === "DELETE" ? "bg-red-600" :
                              "bg-indigo-600"
                            }`}>
                              {ep.method}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-mono font-bold text-slate-800 truncate">{ep.path}</p>
                              <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{ep.description}</p>
                              {ep.requiresAuth && (
                                <span className="inline-flex items-center gap-1 text-[9px] text-indigo-600 font-bold mt-1 uppercase">
                                  <Lock className="w-2.5 h-2.5" /> Bearer Token Required
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    </div>
                  </div>

                  {/* Sandbox playground console */}
                  <div className="flex flex-col gap-6">
                    <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-slate-50/70 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 p-6 shadow-sm flex-1 flex flex-col justify-between">
                      <div className="absolute -right-4 -top-4 w-32 h-32 bg-indigo-500/5 rounded-full pointer-events-none"></div>
                      <div className="absolute -left-6 -bottom-6 w-24 h-24 bg-emerald-500/5 rounded-full pointer-events-none"></div>
                      <div className="relative z-10 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
                          <div className="flex items-center gap-3">
                            <span className={`text-xs font-mono font-bold px-2.5 py-1 rounded text-white ${
                              selectedEndpoint.method === "POST" ? "bg-emerald-600" :
                              selectedEndpoint.method === "PUT" ? "bg-amber-600" :
                              selectedEndpoint.method === "DELETE" ? "bg-red-600" :
                              "bg-indigo-600"
                            }`}>
                              {selectedEndpoint.method}
                            </span>
                            <h3 className="font-mono font-bold text-slate-900 text-sm">{selectedEndpoint.path}</h3>
                          </div>
                          <button
                            onClick={handleExecuteSwagger}
                            disabled={swaggerLoading}
                            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-medium px-4 py-1.5 rounded-lg transition flex items-center gap-1.5 shadow"
                          >
                            {swaggerLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                            Execute
                          </button>
                        </div>

                        {selectedEndpoint.requiresAuth && !authToken && (
                          <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl text-amber-800 text-[11px] mb-4 flex items-start gap-2">
                            <AlertCircle className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
                            <div>
                              <p className="font-semibold">Authorization Token Missing</p>
                              <p className="mt-0.5">This API requires a JWT authentication header. Go to the Admin Dashboard and log in first or perform a POST /api/auth/login to fetch a token.</p>
                            </div>
                          </div>
                        )}

                        {selectedEndpoint.method !== "GET" && (
                          <div className="mb-4">
                            <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-2">Request Body (JSON Payload)</label>
                            <textarea
                              rows={6}
                              value={swaggerPayload}
                              onChange={(e) => setSwaggerPayload(e.target.value)}
                              className="w-full bg-slate-950 text-slate-200 font-mono text-[11px] p-4 rounded-xl border border-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            />
                          </div>
                        )}
                      </div>

                      {/* Execution Output */}
                      <div className="mt-6 border-t border-slate-200 pt-6">
                        <h4 className="text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-2">REST Execution Console</h4>
                        
                        {swaggerCurl && (
                          <div className="mb-4">
                            <p className="text-[10px] text-slate-400 font-bold mb-1 uppercase">Equivalent CURL Request</p>
                            <pre className="bg-slate-900 text-slate-300 font-mono text-[10px] p-3 rounded-lg overflow-x-auto border border-slate-800">
                              {swaggerCurl}
                            </pre>
                          </div>
                        )}

                        {swaggerResponse ? (
                          <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                              <p className="text-[10px] text-slate-500 font-bold uppercase">HTTP Response Output</p>
                              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                                swaggerResponse.status.startsWith("2") ? "bg-emerald-50 text-emerald-700 border border-emerald-100" : "bg-red-50 text-red-700 border border-red-100"
                              }`}>
                                STATUS: {swaggerResponse.status}
                              </span>
                            </div>

                            <pre className="bg-slate-950 text-emerald-400 font-mono text-[11px] p-4 rounded-xl overflow-x-auto max-h-[300px] border border-slate-900">
                              {JSON.stringify(swaggerResponse.body, null, 2)}
                            </pre>
                          </div>
                        ) : (
                          <div className="py-12 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center flex flex-col items-center justify-center">
                            <Terminal className="w-8 h-8 text-slate-400 mb-2" />
                            <p className="text-xs font-semibold text-slate-600">Response output is empty</p>
                            <p className="text-[11px] text-slate-400 mt-1">Configure your request payload and click Execute to trigger the live API call.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  </div>
                </motion.div>
              )}

              {activeTab === "code" && (
                <motion.div
                  key="code"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.15 }}
                  className="grid grid-cols-1 lg:grid-cols-[1fr_1.618fr] gap-6"
                >
                  {/* File tree sidebar */}
                  <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-slate-50/70 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 p-6 shadow-sm flex flex-col h-fit">
                    <div className="absolute -left-6 -bottom-6 w-24 h-24 bg-indigo-500/5 rounded-full pointer-events-none"></div>
                    <div className="absolute -right-4 -top-4 w-32 h-32 bg-indigo-500/5 rounded-full pointer-events-none"></div>
                    <div className="relative z-10">
                      <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4">NestJS Modules</h2>
                      <div className="flex flex-col gap-1.5">
                        {simulatedFiles.map((file, idx) => (
                          <button
                            key={idx}
                            onClick={() => setSelectedFile(file)}
                            className={`flex items-center gap-2 text-left px-3 py-2 rounded-lg text-xs font-mono font-medium transition truncate ${
                              selectedFile.path === file.path
                                ? "bg-indigo-50 text-indigo-700 border border-indigo-100"
                                : "text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                            <span className="truncate">{file.path}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Code editor pane */}
                  <div className="relative overflow-hidden bg-gradient-to-br from-white via-white to-slate-50/70 rounded-tl-3xl rounded-br-3xl rounded-tr-md rounded-bl-md border border-slate-200 p-6 shadow-sm flex flex-col min-w-0">
                    <div className="absolute -right-4 -top-4 w-32 h-32 bg-indigo-500/5 rounded-full pointer-events-none"></div>
                    <div className="absolute -left-6 -bottom-6 w-24 h-24 bg-emerald-500/5 rounded-full pointer-events-none"></div>
                    <div className="relative z-10 flex flex-col flex-1">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-slate-500" />
                        <h3 className="font-mono text-xs font-semibold text-slate-800">{selectedFile.path}</h3>
                        <span className="text-[9px] bg-slate-100 text-slate-500 font-mono px-1.5 py-0.5 rounded uppercase">
                          {selectedFile.language}
                        </span>
                      </div>
                    </div>

                    <pre className="bg-slate-950 text-slate-300 font-mono text-[11px] p-5 rounded-xl overflow-x-auto leading-relaxed border border-slate-900 whitespace-pre">
                      <code>{selectedFile.content}</code>
                    </pre>
                  </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
 
        {/* RIGHT SYSTEM COLUMN: REAL-TIME LOG TERMINAL */}
        <div className={`print:hidden bg-slate-900 border-l border-slate-800 transition-all flex flex-col shrink-0 ${
          isConsoleExpanded ? "w-96" : "w-12"
        }`}>
          {/* Header */}
          <div className="bg-slate-950 border-b border-slate-800 px-4 py-3 flex items-center justify-between text-white select-none shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Terminal className="w-4.5 h-4.5 text-indigo-400 shrink-0" />
              {isConsoleExpanded && (
                <span className="text-xs font-semibold tracking-tight truncate">System Logs & SQL Statements</span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isConsoleExpanded && (
                <button
                  onClick={clearLogs}
                  className="text-[10px] text-slate-400 hover:text-white font-mono bg-slate-900 border border-slate-800 px-2 py-0.5 rounded hover:bg-slate-800 transition"
                >
                  Clear Console
                </button>
              )}
              <button
                onClick={() => setIsConsoleExpanded(!isConsoleExpanded)}
                className="p-1 hover:bg-slate-800 rounded transition text-slate-400 hover:text-white"
                title={isConsoleExpanded ? "Collapse Output Console" : "Expand Output Console"}
              >
                <ChevronRight className={`w-4 h-4 transition ${isConsoleExpanded ? "rotate-0" : "rotate-180"}`} />
              </button>
            </div>
          </div>

          {/* Console Stream */}
          {isConsoleExpanded && (
            <div className="flex-1 p-4 overflow-y-auto font-mono text-[10.5px] leading-relaxed flex flex-col gap-3 bg-slate-950 scrollbar-thin">
              {logs.length > 0 ? (
                logs.map((log) => (
                  <div key={log.id} className="border-b border-slate-900/60 pb-2.5">
                    <div className="flex items-center gap-2 mb-1 text-[9px]">
                      <span className="text-slate-500">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                      <span className={`font-bold px-1 rounded uppercase ${
                        log.type === "SQL" ? "bg-indigo-900/40 text-indigo-300 border border-indigo-800/40" : "bg-emerald-900/40 text-emerald-300 border border-emerald-800/40"
                      }`}>
                        {log.type}
                      </span>
                      {log.method && (
                        <span className="text-slate-300 font-bold">{log.method}</span>
                      )}
                      {log.status && (
                        <span className={`font-semibold ${
                          log.status >= 400 ? "text-red-400" : "text-emerald-400"
                        }`}>
                          {log.status}
                        </span>
                      )}
                    </div>
                    
                    <p className="text-slate-300 break-words font-medium">{log.details}</p>
                    
                    {log.query && (
                      <pre className="bg-slate-900 text-indigo-200 p-2 rounded mt-1.5 overflow-x-auto border border-indigo-950 font-mono text-[10px] whitespace-pre">
                        {log.query}
                      </pre>
                    )}
                  </div>
                ))
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500 py-12">
                  <Terminal className="w-8 h-8 text-slate-700 animate-pulse mb-2" />
                  <p className="text-center font-mono">Terminal stream initialized.</p>
                  <p className="text-center text-[9px] text-slate-600 mt-1">Ready for REST requests & SQLite operations...</p>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Footer Bar */}
      <footer className="print:hidden h-8 bg-slate-100 border-t border-slate-200 px-8 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4 text-[9px] font-bold text-slate-400 uppercase">
          <span>Backend Challenge</span>
          <span className="text-slate-300">|</span>
          <span>NestJS Framework</span>
          <span className="text-slate-300">|</span>
          <span>JWT Validation Engine</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-bold text-slate-400">DB SYNC:</span>
          <span className="text-[9px] font-bold text-green-600">POSTGRESQL CONNECTED</span>
        </div>
      </footer>

      {/* PRINT INVOICE MODAL (Customer Portal) */}
      <AnimatePresence>
        {selectedInvoice && (() => {
          const srv = allServices.find(s => s.id === selectedInvoice.serviceId);
          const invoiceDate = selectedInvoice.createdAt ? new Date(selectedInvoice.createdAt).toLocaleDateString("en-US", {
            year: "numeric", month: "long", day: "numeric"
          }) : new Date().toLocaleDateString("en-US", {
            year: "numeric", month: "long", day: "numeric"
          });
          
          return (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs print:bg-white print:p-0 print:block print:static"
            >
              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl shadow-xl overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col print:border-0 print:shadow-none print:w-full print:max-w-none print:h-auto print:static print:bg-white print:dark:bg-white"
              >
                {/* Modal Header Actions (Hidden in Print) */}
                <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 print:hidden shrink-0">
                  <div className="flex items-center gap-2">
                    <Printer className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-sm font-bold text-slate-900 dark:text-white">Appointment Invoice</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => downloadInvoiceHtml(selectedInvoice, srv, invoiceDate)}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                      title="Download clean offline HTML copy"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download HTML
                    </button>
                    <button
                      onClick={() => {
                        try {
                          window.print();
                        } catch (e) {
                          console.warn("Iframe sandbox print blocked: ", e);
                        }
                      }}
                      className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print
                    </button>
                    <button
                      onClick={() => setSelectedInvoice(null)}
                      className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-lg transition cursor-pointer"
                      title="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Print Content Area */}
                <div className="p-8 overflow-y-auto max-h-[80vh] bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 print:max-h-none print:p-0 print:overflow-visible print:bg-white print:text-slate-900 print:dark:bg-white print:dark:text-slate-900">
                  {/* Warning message for iframe printing limitations */}
                  <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-900/30 rounded-xl flex gap-3 text-xs text-amber-800 dark:text-amber-300 print:hidden shadow-xs">
                    <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold mb-0.5">Printing inside sandboxed preview</p>
                      <p className="leading-relaxed text-slate-500 dark:text-slate-400">
                        Browser security sandbox may block print triggers inside editor iframes. If the <strong>Print</strong> button does not open the printer dialog:
                      </p>
                      <ul className="list-disc list-inside mt-1.5 space-y-1 text-slate-600 dark:text-slate-300 font-medium">
                        <li>Click <strong>Download HTML</strong> to save and open a clean offline print copy.</li>
                        <li>Or click the <strong>"Open App in New Tab"</strong> button at the top of your workspace screen to print directly.</li>
                      </ul>
                    </div>
                  </div>
                  {/* Invoice Header */}
                  <div className="flex justify-between items-start border-b border-slate-200 dark:border-slate-800 pb-6 mb-6 print:border-slate-300">
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-6 h-6 bg-indigo-600 rounded flex items-center justify-center text-white font-bold text-sm print:bg-indigo-600">E</div>
                        <h2 className="text-base font-bold text-slate-900 dark:text-white print:text-slate-900">EN2H Booking Engine</h2>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 print:text-slate-500">Professional Appointment Scheduling Services</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 print:text-slate-500">128 Innovation Way, Suite 400</p>
                    </div>
                    <div className="text-right">
                      <h3 className="text-lg font-bold text-indigo-600 dark:text-indigo-400 print:text-indigo-600">INVOICE</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 print:text-slate-500">Invoice Ref: <span className="font-mono font-bold text-slate-800 dark:text-slate-200 print:text-slate-800">{selectedInvoice.id}</span></p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 print:text-slate-500">Date Issued: {invoiceDate}</p>
                    </div>
                  </div>

                  {/* Customer & Bill To Section */}
                  <div className="grid grid-cols-2 gap-6 mb-8">
                    <div>
                      <h4 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2 print:text-slate-400">Bill To (Customer)</h4>
                      <p className="text-sm font-bold text-slate-800 dark:text-white print:text-slate-800">{selectedInvoice.customerName}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 print:text-slate-600">{selectedInvoice.customerEmail}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 print:text-slate-600">{selectedInvoice.customerPhone}</p>
                    </div>
                    <div className="text-right">
                      <h4 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2 print:text-slate-400">Booking Schedule</h4>
                      <p className="text-sm font-bold text-slate-800 dark:text-white print:text-slate-800">{selectedInvoice.bookingDate}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 print:text-slate-600">Time: {selectedInvoice.bookingTime}</p>
                      <div className="mt-2">
                        <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100 px-2.5 py-0.5 rounded-full print:bg-white print:border-slate-300 print:text-emerald-700 uppercase">
                          {selectedInvoice.status}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Booking Itemized Details Table */}
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden mb-6 print:border-slate-300 print:rounded-none">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 print:bg-slate-100 print:border-slate-300 print:text-slate-600">
                          <th className="px-4 py-2.5">Item / Service Details</th>
                          <th className="px-4 py-2.5 text-center">Duration</th>
                          <th className="px-4 py-2.5 text-right">Unit Price</th>
                          <th className="px-4 py-2.5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 print:divide-slate-200">
                        <tr>
                          <td className="px-4 py-4">
                            <p className="font-bold text-slate-800 dark:text-white print:text-slate-800">{srv?.title || "Unknown Service Offering"}</p>
                            <p className="text-xs text-slate-500 mt-1 leading-relaxed max-w-sm print:text-slate-500">{srv?.description || "Confirmed online appointment session reservation."}</p>
                          </td>
                          <td className="px-4 py-4 text-center text-slate-700 dark:text-slate-300 print:text-slate-700">
                            {srv?.duration || 60} mins
                          </td>
                          <td className="px-4 py-4 text-right text-slate-700 dark:text-slate-300 print:text-slate-700">
                            ${srv?.price || 0}.00
                          </td>
                          <td className="px-4 py-4 text-right font-bold text-slate-800 dark:text-white print:text-slate-800">
                            ${srv?.price || 0}.00
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Total summary calculations */}
                  <div className="flex justify-end mb-8">
                    <div className="w-64 space-y-2 text-xs">
                      <div className="flex justify-between text-slate-600 dark:text-slate-400 print:text-slate-600">
                        <span>Subtotal:</span>
                        <span>${srv?.price || 0}.00</span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-400 print:text-slate-600">
                        <span>VAT / Taxes (0%):</span>
                        <span>$0.00</span>
                      </div>
                      <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-2 font-bold text-slate-900 dark:text-white text-sm print:border-slate-300 print:text-slate-900">
                        <span>Total Paid:</span>
                        <span>${srv?.price || 0}.00</span>
                      </div>
                    </div>
                  </div>

                  {/* Customer Notes */}
                  {selectedInvoice.notes && (
                    <div className="bg-slate-50 dark:bg-slate-800/20 border border-slate-200/60 dark:border-slate-800/60 p-4 rounded-xl text-xs mb-8 print:bg-white print:border-slate-300">
                      <h5 className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 print:text-slate-700">Customer Reservation Notes:</h5>
                      <p className="text-slate-600 dark:text-slate-400 italic print:text-slate-600">"{selectedInvoice.notes}"</p>
                    </div>
                  )}

                  {/* Terms & Footer note */}
                  <div className="border-t border-slate-200 dark:border-slate-800 pt-6 text-center text-[10px] text-slate-400 dark:text-slate-500 leading-relaxed print:border-slate-300 print:text-slate-400">
                    <p className="font-bold text-slate-600 dark:text-slate-400 mb-1 print:text-slate-500">Thank you for scheduling your session with EN2H!</p>
                    <p>This document serves as an official proof of payment and appointment reservation. Please arrive 10 minutes prior to your scheduled time.</p>
                    <p className="mt-2 font-mono text-[9px]">EN2H SECURE DIGITAL RECEIPT &bull; ID: {selectedInvoice.id} &bull; TIMESTAMP: {selectedInvoice.createdAt || new Date().toISOString()}</p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ADMIN EXPAND BOOKING DETAILS MODAL */}
      <AnimatePresence>
        {selectedAdminBooking && (() => {
          const srv = allServices.find(s => s.id === selectedAdminBooking.serviceId);
          return (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
            >
              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-xl overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col"
              >
                {/* Header */}
                <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 shrink-0">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-sm font-bold text-slate-900 dark:text-white">Detailed Booking Information</span>
                  </div>
                  <button
                    onClick={() => setSelectedAdminBooking(null)}
                    className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-lg transition cursor-pointer"
                    title="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Body Content */}
                <div className="p-6 overflow-y-auto max-h-[80vh] space-y-6 text-xs text-slate-600 dark:text-slate-300">
                  
                  {/* Priority Alert Banner if within 24 hours */}
                  {isUpcoming24Hours(selectedAdminBooking.bookingDate, selectedAdminBooking.bookingTime, selectedAdminBooking.status) && (
                    <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-2.5 text-amber-800 dark:text-amber-300">
                      <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 animate-pulse" />
                      <div>
                        <p className="font-bold text-[10px] uppercase tracking-wider text-amber-900 dark:text-amber-200">Priority Flag: Upcoming Session</p>
                        <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400 mt-0.5">
                          This session starts within the next 24 hours on <strong>{selectedAdminBooking.bookingDate}</strong> at <strong>{selectedAdminBooking.bookingTime}</strong>. Immediate priority management recommended.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Status & ID */}
                  <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-800/30 p-3 rounded-xl border border-slate-100 dark:border-slate-800/80">
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Booking ID</p>
                      <span className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400">{selectedAdminBooking.id}</span>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mb-0.5">Current Status</p>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                        selectedAdminBooking.status === "CONFIRMED" ? "bg-emerald-50 text-emerald-700 border border-emerald-100" :
                        selectedAdminBooking.status === "COMPLETED" ? "bg-blue-50 text-blue-700 border border-blue-100" :
                        selectedAdminBooking.status === "CANCELLED" ? "bg-red-50 text-red-700 border border-red-100" :
                        "bg-amber-50 text-amber-700 border border-amber-100"
                      }`}>
                        {selectedAdminBooking.status}
                      </span>
                    </div>
                  </div>

                  {/* Customer Information Section */}
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">Customer Contact details</h4>
                    <div className="bg-slate-50 dark:bg-slate-800/10 rounded-xl p-4 border border-slate-100 dark:border-slate-800 space-y-2.5">
                      <div className="grid grid-cols-3">
                        <span className="text-slate-400">Full Name</span>
                        <span className="col-span-2 font-semibold text-slate-900 dark:text-white">{selectedAdminBooking.customerName}</span>
                      </div>
                      <div className="grid grid-cols-3">
                        <span className="text-slate-400">Email Address</span>
                        <span className="col-span-2 font-mono text-slate-900 dark:text-white select-all">{selectedAdminBooking.customerEmail}</span>
                      </div>
                      <div className="grid grid-cols-3">
                        <span className="text-slate-400">Phone Number</span>
                        <span className="col-span-2 text-slate-900 dark:text-white">{selectedAdminBooking.customerPhone || "Not Provided"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Service & Schedule Section */}
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">Appointment Schedule & Service</h4>
                    <div className="bg-slate-50 dark:bg-slate-800/10 rounded-xl p-4 border border-slate-100 dark:border-slate-800 space-y-2.5">
                      <div className="grid grid-cols-3">
                        <span className="text-slate-400">Service Offering</span>
                        <span className="col-span-2 font-semibold text-slate-900 dark:text-white">{srv?.title || "Unknown Offering"}</span>
                      </div>
                      <div className="grid grid-cols-3">
                        <span className="text-slate-400">Price / Duration</span>
                        <span className="col-span-2 text-slate-900 dark:text-white">${srv?.price || 0} &bull; {srv?.duration || 60} minutes</span>
                      </div>
                      <div className="grid grid-cols-3">
                        <span className="text-slate-400">Date</span>
                        <span className="col-span-2 text-slate-900 dark:text-white font-medium">{selectedAdminBooking.bookingDate}</span>
                      </div>
                      <div className="grid grid-cols-3">
                        <span className="text-slate-400">Time Slot</span>
                        <span className="col-span-2 text-slate-900 dark:text-white font-medium">{selectedAdminBooking.bookingTime}</span>
                      </div>
                    </div>
                  </div>

                  {/* Customer Notes */}
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">Client Notes & Instructions</h4>
                    <div className="bg-slate-50 dark:bg-slate-800/10 rounded-xl p-4 border border-slate-100 dark:border-slate-800">
                      {selectedAdminBooking.notes ? (
                        <p className="text-slate-800 dark:text-slate-200 italic leading-relaxed">"{selectedAdminBooking.notes}"</p>
                      ) : (
                        <p className="text-slate-400 italic">No notes or special instructions provided by customer.</p>
                      )}
                    </div>
                  </div>

                  {/* Admin Internal Notes (Private comments) */}
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">Admin Internal Notes (Private)</h4>
                    <div className="bg-slate-50 dark:bg-slate-800/10 rounded-xl p-4 border border-slate-100 dark:border-slate-800 space-y-3">
                      <textarea
                        value={adminNotesInput}
                        onChange={(e) => setAdminNotesInput(e.target.value)}
                        placeholder="Add private administrative notes, customer preferences, or staff observations here..."
                        rows={3}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                      <div className="flex justify-end">
                        <button
                          onClick={handleSaveAdminNotes}
                          disabled={savingAdminNotes || adminNotesInput === (selectedAdminBooking.adminNotes || "")}
                          className={`px-3 py-1.5 rounded text-[10px] font-extrabold font-mono uppercase tracking-wider transition ${
                            savingAdminNotes 
                              ? "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed" 
                              : adminNotesInput === (selectedAdminBooking.adminNotes || "")
                                ? "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed"
                                : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer"
                          }`}
                        >
                          {savingAdminNotes ? "Saving Notes..." : "Save Internal Notes"}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Status Timeline History */}
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">Status Lifecycle History & Timeline</h4>
                    <div className="bg-slate-50 dark:bg-slate-800/10 rounded-xl p-4 border border-slate-100 dark:border-slate-800">
                      {selectedAdminBooking.statusHistory && selectedAdminBooking.statusHistory.length > 0 ? (
                        <div className="relative border-l border-indigo-100 dark:border-indigo-950/80 ml-2.5 pl-4 space-y-4 py-1">
                          {selectedAdminBooking.statusHistory.map((item, idx) => {
                            const dateObj = new Date(item.timestamp);
                            const formattedTime = isNaN(dateObj.getTime()) ? "N/A" : dateObj.toLocaleString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit"
                            });
                            
                            return (
                              <div key={idx} className="relative">
                                {/* Dot */}
                                <span className={`absolute -left-[21px] mt-1.5 flex h-2 w-2 items-center justify-center rounded-full ring-4 ${
                                  item.status === "CONFIRMED" ? "bg-emerald-500 ring-emerald-50 dark:ring-emerald-950/40" :
                                  item.status === "COMPLETED" ? "bg-blue-500 ring-blue-50 dark:ring-blue-950/40" :
                                  item.status === "CANCELLED" ? "bg-red-500 ring-red-50 dark:ring-red-950/40" :
                                  "bg-amber-500 ring-amber-50 dark:ring-amber-950/40"
                                }`} />
                                
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded font-mono ${
                                      item.status === "CONFIRMED" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400" :
                                      item.status === "COMPLETED" ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-400" :
                                      item.status === "CANCELLED" ? "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400" :
                                      "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-400"
                                    }`}>
                                      {item.status}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      by {item.updatedBy || "system"}
                                    </span>
                                  </div>
                                  <span className="text-[10px] font-mono text-slate-400">
                                    {formattedTime}
                                  </span>
                                </div>
                                {item.note && (
                                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1 pl-1 italic">
                                    &ldquo;{item.note}&rdquo;
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-center py-4">
                          <p className="text-slate-400 italic">No status history available for this booking.</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* System Audit Timestamps */}
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">System Audit & Timestamps</h4>
                    <div className="bg-slate-50 dark:bg-slate-800/10 rounded-xl p-4 border border-slate-100 dark:border-slate-800 space-y-2 text-[11px] font-mono">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Created At (Timestamp)</span>
                        <span className="text-slate-900 dark:text-slate-200">
                          {selectedAdminBooking.createdAt ? new Date(selectedAdminBooking.createdAt).toLocaleString("en-US", {
                            dateStyle: "medium",
                            timeStyle: "medium"
                          }) : "N/A"}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-100 dark:border-slate-800/80 pt-2 mt-2">
                        <span className="text-slate-400">Full Raw ISO String</span>
                        <span className="text-slate-900 dark:text-slate-200 select-all truncate max-w-[240px]" title={selectedAdminBooking.createdAt}>
                          {selectedAdminBooking.createdAt || "N/A"}
                        </span>
                      </div>
                    </div>
                  </div>

                </div>

                {/* Footer close button */}
                <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800 flex justify-end shrink-0">
                  <button
                    onClick={() => setSelectedAdminBooking(null)}
                    className="px-4 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                  >
                    Dismiss Details
                  </button>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
