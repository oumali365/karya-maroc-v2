# Karya Engineering Technical Reference

> **Document Classification**: Engineering Technical Reference & Production Architecture Standard  
> **Target System**: Karya Platform (Car Rental & Fleet Management SaaS)  
> **Status**: Production-Grade Architecture & Hardening Specification

---

## 1. Introduction & Architecture Overview

Karya has evolved from a decentralized car booking interface into a **unified software platform** governed by rigorous operational logic, transactional safety, and independent security boundaries. 

The architecture is structured around distinct, decoupled layers ensuring maintainability, auditability, and scale:

```
┌─────────────────────────────────────────────────────────────┐
│                 Presentation Layer                          │
│        (Customer Portal · Agency Portal · Admin Console)      │
├─────────────────────────────────────────────────────────────┤
│               Unified Business Logic Layer                  │
│   (Booking Policies · State Machines · Financial Rules)     │
├─────────────────────────────────────────────────────────────┤
│             Execution & Security Middleware                 │
│      (API Handlers · HMAC Sessions · Rate Limiting)         │
├─────────────────────────────────────────────────────────────┤
│                Source of Truth (Persistence)                │
│       (PostgreSQL · Supabase RLS · Encrypted Storage)       │
└─────────────────────────────────────────────────────────────┘
```

### Architectural Pillars
- **Database-Centric Truth**: Client state and `LocalStorage` are treated solely as presentation caches; all critical invariants, pricing calculations, and availability checks are enforced at the database level.
- **Strict State Machines**: Booking transitions (`pending`, `payment_uploaded`, `confirmed`, `completed`, `cancelled`) follow strict unidirectional state paths.
- **Zero-Trust Client Boundary**: Client actions cannot bypass server-side validation or Row Level Security (RLS) policies.

---

## 2. Core Technical Implementation

### A. Concurrency Control & Double-Booking Prevention
To eliminate race conditions when multiple users attempt to reserve the same vehicle simultaneously:
1. **Atomic Locking**: PostgreSQL transaction locks (`FOR UPDATE` / advisory locks) isolate vehicle availability queries.
2. **Pre-flight & Final Validation**: The booking engine re-validates date ranges inside an atomic transaction before committing the reservation record.

### B. Payment Verification & Receipt Upload Workflow
- Transfer receipts uploaded by customers are stored in secure Supabase storage buckets with restricted access policies.
- Payment confirmation (`payment_uploaded`) **never** flags success on the client side optimistically; it requires successful execution of the backend RPC procedure (`upload_receipt` / `confirm_payment`).

### C. Realtime Sync & Resilience Engine
- **Hybrid Synchronization**: Combines Supabase Realtime WebSocket event listeners with a resilient 30-second fallback polling mechanism.
- **Multi-Portal Awareness**: Changes made in the Admin Console or Agency Portal instantly propagate to Customer views without manual page reloads.

---

## 3. Business Rules & Security Invariants

### A. Financial Policy Invariants
- **Deposit Rate**: Fixed 10% online deposit required upon booking initiation.
- **Agency Balance**: 90% direct agency remittance allocation.
- **Immutability**: Commission calculations and currency rules are hardcoded in the policy engine and cannot be overridden by client requests.

### B. Access Control & Row Level Security (RLS)
- **Role Isolation**: Explicit separation between `customer`, `agency`, and `admin` roles.
- **Data Minimization**: Customer sensitive documents (driver licenses, identity records) are shielded from agency visibility until booking confirmation thresholds are met.

### C. Critical Security Hardening Checklist
| Component / Risk Area | Vulnerability / Concern | Required Remediation |
|-----------------------|-------------------------|----------------------|
| **SQL RPC Functions** | Default `PUBLIC` execution permissions on `SECURITY DEFINER` functions (e.g., `transition_booking_status`). | Explicitly `REVOKE EXECUTE FROM PUBLIC, anon, authenticated` and grant solely to `service_role`. |
| **Session Management**| Fallback random HMAC secrets causing session invalidation across serverless restarts. | Enforce mandatory environment variable `ADMIN_SESSION_SECRET` with strict startup validation. |
| **Rate Limiting**     | In-memory `Map` storage failing across distributed Vercel serverless functions. | Migrate to Redis / Upstash or database-backed rate limiting for production traffic. |
| **Admin Authentication**| Mixed validation relying solely on email instead of verified database user IDs. | Standardize admin verification on UUID primary keys and cryptographically signed session tokens. |

---

## 4. Production Readiness & Operations

### A. System Events & Audit Logging (`system_events`)
To achieve full traceability across distributed operations, all critical actions log structured telemetry into a centralized `system_events` table:

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Primary event identifier |
| `event_type` | VARCHAR | Classification (e.g., `PAYMENT_FAILED`, `BOOKING_CONFLICT`) |
| `severity` | ENUM | `info`, `warning`, `critical` |
| `actor_id` | UUID | User or system process responsible |
| `entity_type` | VARCHAR | Target domain object (`booking`, `vehicle`, `agency`) |
| `entity_id` | UUID | Foreign key reference |
| `correlation_id` | UUID | Distributed trace ID linking multi-step workflows |
| `message` | TEXT | Human-readable event description |
| `metadata` | JSONB | Sanitized technical context (excluding PII / secrets) |
| `created_at` | TIMESTAMPTZ | Exact UTC timestamp |

### B. CI/CD & Automated Quality Gates
Production deployments follow a strict, automated 7-stage pipeline:
1. **Developer Push** -> Version control sync.
2. **Static Analysis** -> TypeScript strict checks & ESLint verification.
3. **Automated Testing** -> Vitest execution covering business policies, security invariants, and state machines.
4. **Build Verification** -> Zero-error production bundle compilation (`vite build`).
5. **Database Migration Checks** -> Automated Supabase schema validation.
6. **Staging Deployment** -> Isolated preview environment validation.
7. **Production Sign-Off** -> Automated acceptance sign-off and post-deployment telemetry monitoring.

### C. Operational Best Practices & KPS (Karya Production Standard)
- **Backup & Recovery**: Daily automated database backups paired with documented quarterly restore drills.
- **Environment Isolation**: Complete separation between Development, Staging, and Production databases and API keys.
- **Idempotency**: All payment and booking mutations are idempotent, preventing duplicate charges or reservations upon network retries.

---

## 5. Phased Implementation Roadmap

- **Phase 0 (Immediate P0)**: Close all critical RLS and RPC execution security gaps; enforce environment-driven secrets.
- **Phase 1 (Monitoring & Telemetry)**: Deploy `system_events` table, correlation ID tracking, and Admin Operations Center metrics.
- **Phase 2 (Automated Testing & CI/CD)**: Configure GitHub Actions for continuous integration, Vitest suites, and automated staging checks.
- **Phase 3 (Scale & Performance)**: Optimize database indexes, configure advanced rate limiting, and execute high-concurrency load tests.

---
*End of Technical Reference Document*
