# Software Requirements Specification (SRS)

## 1. Introduction

### 1.1 Project Overview
This project is a booking platform for EN2H delivering a customer portal and an admin console.
It simulates a NestJS-style backend using Express and a local JSON file datastore.

### 1.2 Purpose
The SRS documents the functional and non-functional requirements for the booking platform.
It is intended for developers, reviewers, and stakeholders who need to understand the expected behavior of the system.

### 1.3 Scope
The system supports:
- Customer booking creation and tracking
- Admin authentication and dashboard access
- Service offering management
- Local data persistence via JSON file storage
- API logging and visibility

### 1.4 Definitions
- **Booking**: A customer reservation for a specific service and time slot.
- **Service**: A service offering with duration, price, and availability status.
- **Admin**: Authenticated user who manages bookings and services.
- **Customer portal**: UI for creating and tracking bookings.
- **Admin console**: UI for managing services and bookings.

## 2. Overall Description

### 2.1 Product Perspective
The product is a self-contained web application built with React, Vite, and Express.
It uses the local file `data/db.json` to persist application data and avoids external database dependencies.

### 2.2 Product Functions
- Register and login an admin user
- Create a customer booking
- Search and track bookings by email
- Cancel or update booking status
- Manage services (create, edit, delete)
- View API request logs
- Generate printable invoice summaries

### 2.3 User Classes and Characteristics
- **Customer**: Uses the public portal to book services and track bookings.
- **Admin**: Logs in via the admin panel to manage services and bookings.

### 2.4 Operating Environment
- Browser-based UI served by Vite during development
- Express backend serving `/api` endpoints and static files in production
- Node.js runtime for server execution

### 2.5 Design and Implementation Constraints
- Local file storage using `data/db.json`
- JWT-based auth using `GEMINI_API_KEY` as secret
- Single-server deployment on port 3000 by default

### 2.6 Assumptions and Dependencies
- Node.js and npm are installed for running the app
- Environment variable `GEMINI_API_KEY` is configured for token signing
- No external database is required for initial deployment

## 3. Functional Requirements

### 3.1 Authentication
- FR1: Admin can register with email, password, and name.
- FR2: Admin can log in with valid credentials.
- FR3: System returns access and refresh tokens for authenticated sessions.
- FR4: Protected admin endpoints require a valid JWT.

### 3.2 Booking Management
- FR5: Customers can select a service, pick a date/time, and submit a booking.
- FR6: The system validates slot availability and prevents double-booking.
- FR7: Customer can search bookings using an email address.
- FR8: Customers can cancel an active booking.

### 3.3 Service Management
- FR9: Admin can create new service offerings.
- FR10: Admin can edit existing service details.
- FR11: Admin can delete a service offering.
- FR12: Bookings can only be created for active services.

### 3.4 Logging and Monitoring
- FR13: The system logs API requests and stores them in the JSON datastore.
- FR14: Admin can view and clear logged requests.

### 3.5 Invoice / Print Summary
- FR15: Admins or customers can generate a printable booking summary.

## 4. Non-Functional Requirements

### 4.1 Performance
- NFR1: User-facing pages should render within 2 seconds under normal conditions.
- NFR2: API responses should complete within 500ms for read operations.

### 4.2 Reliability
- NFR3: The system should preserve data in `data/db.json` across server restarts.
- NFR4: Error conditions should return meaningful messages to clients.

### 4.3 Security
- NFR5: Passwords are hashed before storage.
- NFR6: Tokens must expire and be verified before granting access.

### 4.4 Usability
- NFR7: Forms should clearly prevent submission when required data is missing.
- NFR8: UI actions should show success and error messages.

### 4.5 Maintainability
- NFR9: Code should separate frontend UI from backend API logic.
- NFR10: Documentation should exist for key features and setup.

## 5. System Architecture

### 5.1 Components
- `src/` - React frontend components and state
- `server.ts` - Express server bootstrap and middleware
- `server/routes.ts` - API endpoints and request handlers
- `server/db.ts` - Local JSON datastore and data access utilities
- `server/authHelper.ts` - JWT and password hashing utilities

### 5.2 Data Storage
The application stores data in `data/db.json`, including:
- users
- services
- bookings
- logs

## 6. File Creation and Project Additions

### 6.1 New file added
- `SRS.md` - This Software Requirements Specification document describing system requirements.

### 6.2 Git status
This file should be added to the repository and committed so the documentation is versioned with the project.

## 7. Future Improvements
- Add a real database backend such as SQLite or PostgreSQL
- Implement user registration and customer login flows
- Add automated testing for APIs and UI components
- Add OpenAPI / Swagger documentation for the API

---

### Generating PDF
To create a PDF from this document:
- Open `SRS.md` in VS Code and use a Markdown PDF extension
- Or use a command-line tool like `pandoc SRS.md -o SRS.pdf`
