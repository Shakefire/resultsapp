# 17. Architecture Review & Verified Flutter App Discovery

> **Phase:** 0.1 — Architecture Review & Gap Analysis  
> **Date:** November 2026  
> **Status:** Completed & Implementation-Ready  
> **Target:** Smart Electoral Results System V2  

---

## 1. Executive Summary

This document establishes the verified architectural foundation for the Smart Electoral Results System V2. It reconciles previous discrepancies, audits the actual Flutter source code on disk (`mobile/flutter_app/lib/`), standardises the user role taxonomy, refines the multi-contest election model, and specifies the complete integration map.

---

## 2. Verified Screen & Route Inventory

A line-by-line inspection of the Flutter mobile codebase at `mobile/flutter_app/lib/` resolved the previous discrepancy (which cited 20 screens but listed 21 entries).

### 2.1 Inventory Breakdown

| Category | Count | Details |
|---|:---:|---|
| **Unique Screen Classes (`*screen*.dart`)** | **22** | Top-level Dart classes extending `StatefulWidget` or `StatelessWidget` |
| **Named Routes in `AppRouter`** | **12** | Explicit route paths handled in `generateRoute()` |
| **Role-Specific Dashboard Variants** | **3** | Dynamic views dispatched under the single `/dashboard` route |
| **Bottom Navigation Tab Screens** | **3** | Tabs 1, 2, and 3 hosted inside `PollingUnitDashboardScreen` |
| **Submission Workflow Step Screens** | **4** | Steps 1–4 hosted inside `ResultSubmissionFlowScreen` |
| **Reused Administrative Screens** | **3** | Screens shared across multiple tiers with scoped permissions |
| **Orphaned / Unlinked Prototype Screens** | **2** | Defined in source but not wired to current router or tabs |
| **Internal Routing Helper Screens** | **3** | Internal error, fallback, and election selector widgets |

---

### 2.2 Comprehensive Screen Catalog

| # | Screen Class | File Path | Route / Parent Container | Target Roles | Verification Status |
|---|---|---|---|---|---|
| **1** | `SplashScreen` | `features/authentication/presentation/screens/splash_screen.dart` | `/` (`RouteNames.splash`) | Public / All | **Verified:** Checks session, redirects to `/login` or `/dashboard` |
| **2** | `LoginScreen` | `features/authentication/presentation/screens/login_screen.dart` | `/login` (`RouteNames.login`) | Unauthenticated | **Verified:** Staff Login ID + password auth |
| **3** | `ForgotPasswordScreen` | `features/authentication/presentation/screens/forgot_password_screen.dart` | `/forgot-password` (`RouteNames.forgotPassword`) | Unauthenticated | **Verified:** Supervisor escalation guidance |
| **4** | `ResetPasswordScreen` | `features/authentication/presentation/screens/reset_password_screen.dart` | `/reset-password` (`RouteNames.resetPassword`) | Authenticated (`mustChangePassword: true`) | **Verified:** Mandatory initial password reset |
| **5** | `SuperAdminDashboardScreen` | `features/authentication/presentation/screens/super_admin_dashboard_screen.dart` | `/dashboard` (Role: `SUPER_ADMIN`) | `SUPER_ADMIN` | **Verified:** National hub, system stats, quick links |
| **6** | `AdminReviewDashboardScreen` | `features/authentication/presentation/screens/admin_review_dashboard_screen.dart` | `/dashboard` (Admin tiers) & via Super Admin | `SUPER_ADMIN`, `STATE_ADMIN`, `LGA_ADMIN`, `WARD_SUPERVISOR` | **Verified:** Real-time collation monitor, party totals, PU stream |
| **7** | `PollingUnitDashboardScreen` | `features/polling_unit/presentation/screens/polling_unit_dashboard_screen.dart` | `/dashboard` (Officer tier) | `ELECTION_OFFICER` | **Verified:** Operational home tab, checklist, action cards |
| **8** | `AdminAccountProvisionScreen` | `features/authentication/presentation/screens/admin_account_provision_screen.dart` | `/admin/users/create` (`RouteNames.adminProvisionUser`) | `SUPER_ADMIN`, delegated Admins | **Verified:** Scoped account creation form |
| **9** | `AdminManagementScreen` | `features/authentication/presentation/screens/admin_management_screen.dart` | `/admin/management` (`RouteNames.adminManagement`) | `SUPER_ADMIN`, delegated Admins | **Verified:** User list, lock/unlock, reset credentials |
| **10** | `AdminAccountAssignmentScreen` | `features/authentication/presentation/screens/admin_account_assignment_screen.dart` | `/admin/users/assignment` (`RouteNames.adminAccountAssignment`) | `SUPER_ADMIN` | **Verified:** Duty assignment & geographic scope editing |
| **11** | `AdminElectionScreen` | `features/authentication/presentation/screens/admin_election_screen.dart` | `/admin/elections` (`RouteNames.adminElections`) | `SUPER_ADMIN` | **Verified:** Election creation, status lifecycle management |
| **12** | `AdminPartiesScreen` | `features/parties/presentation/screens/admin_parties_screen.dart` | `/admin/parties` (`RouteNames.adminParties`) | `SUPER_ADMIN` | **Verified:** Master party registry, active status toggle |
| **13** | `ResultsTabScreen` | `features/polling_unit/presentation/screens/results_tab_screen.dart` | Standalone / Orphaned | `ELECTION_OFFICER` | **Verified (Orphaned):** Defined in code, not rendered in current tab bar |
| **14** | `SubmissionsHistoryScreen` | `features/polling_unit/presentation/screens/submissions_history_screen.dart` | Tab 2 of `PollingUnitDashboardScreen` | `ELECTION_OFFICER` | **Verified:** Contest filter, historical receipts, draft retry |
| **15** | `SubmissionDetailsScreen` | `features/polling_unit/presentation/screens/submission_details_screen.dart` | `/submission-details` (`RouteNames.submissionDetails`) | `ELECTION_OFFICER` | **Verified:** Official receipt, figure audit, photo/video preview |
| **16** | `ProfileTabScreen` | `features/polling_unit/presentation/screens/profile_tab_screen.dart` | Tab 3 of `PollingUnitDashboardScreen` | `ELECTION_OFFICER` | **Verified:** Officer details, delimitation, GPS health, logout |
| **17** | `ResultSubmissionFlowScreen` | `features/result_submission/presentation/screens/result_submission_flow_screen.dart` | `/submit-result` (`RouteNames.submitResult`) | `ELECTION_OFFICER` | **Verified:** 5-step workflow container, contest picker |
| **18** | `ResultFiguresScreen` | `features/result_submission/presentation/screens/result_figures_screen.dart` | Step 1 of `ResultSubmissionFlowScreen` | `ELECTION_OFFICER` | **Verified:** EC8A figures entry, dynamic parties, math checks |
| **19** | `CaptureResultFormScreen` | `features/result_submission/presentation/screens/capture_result_form_screen.dart` | Step 2 of `ResultSubmissionFlowScreen` | `ELECTION_OFFICER` | **Verified:** Document scanner, alignment guides, watermarking |
| **20** | `DeclarationVideoScreen` | `features/result_submission/presentation/screens/declaration_video_screen.dart` | Step 3 of `ResultSubmissionFlowScreen` | `ELECTION_OFFICER` | **Verified:** 10-minute video capture, countdown, GPS seal |
| **21** | `ReviewSubmissionScreen` | `features/result_submission/presentation/screens/review_submission_screen.dart` | Step 4 of `ResultSubmissionFlowScreen` | `ELECTION_OFFICER` | **Verified:** Figures & evidence summary, confirmation modal |
| **22** | `LocationVerificationScreen` | `features/result_submission/presentation/screens/location_verification_screen.dart` | Standalone / Orphaned | `ELECTION_OFFICER` | **Verified (Orphaned):** Replaced by background location service |

---

## 3. Standardised User Roles & Permission Model

### 3.1 Canonical Role Identifiers

To prevent schema mismatch and authorization bugs, the system strictly uses the following uppercase identifiers across the database, Cloudflare Workers, and API contracts:

1. `SUPER_ADMIN`: National scope; full system configuration, election management, party registry, global collation.
2. `STATE_ADMIN`: State-level scope; oversees LGAs, manages state-level user provisioning, monitors state collation.
3. `LGA_ADMIN`: Local Government Area scope; oversees wards, manages LGA-level officer provisioning, monitors LGA collation.
4. `WARD_SUPERVISOR`: Registration Area / Ward scope; oversees polling units, monitors ward collation, assists officers.
5. `ELECTION_OFFICER`: Polling Unit scope; transcribes Form EC8A figures, captures photographic and video evidence, transmits results.

### 3.2 Dynamic Context-Aware Permission Evaluation

A user's ability to perform an operation is determined dynamically by the tuple:
$$\text{Permission} = f(\text{Account Status}, \text{Role}, \text{Election Assignment}, \text{Geographic Scope}, \text{Delegated Flags}, \text{Requested Action})$$

```mermaid
flowchart TD
    Req[Incoming API Request] --> CheckAuth{Token Valid & Session Active?}
    CheckAuth -- No --> Deny401[401 Unauthorized]
    CheckAuth -- Yes --> CheckStatus{account_status == 'active'?}
    CheckStatus -- No --> Deny403[403 Forbidden: Account Inactive/Locked]
    CheckStatus -- Yes --> CheckPwd{must_change_password == 0?}
    CheckPwd -- No --> ForceReset[403 Forbidden: Password Reset Required]
    CheckPwd -- Yes --> CheckAssign{Active Assignment for Election?}
    CheckAssign -- No --> DenyScope[403 Forbidden: No Valid Assignment]
    CheckAssign -- Yes --> CheckGeo{Target Resource within Geographic Scope?}
    CheckGeo -- No --> DenyGeo[403 Forbidden: Geographic Scope Violation]
    CheckGeo -- Yes --> Allow[200 OK: Process Request]
```

### 3.3 Geographic Scope Invariant Enforcement

| Role | `state_code` | `lga_code` | `ward_code` | `polling_unit_code` | Geographic Constraint Enforcement |
|---|:---:|:---:|:---:|:---:|---|
| `SUPER_ADMIN` | `NULL` | `NULL` | `NULL` | `NULL` | Full nationwide access; all geo codes must be NULL |
| `STATE_ADMIN` | Present | `NULL` | `NULL` | `NULL` | Restricted to assigned State |
| `LGA_ADMIN` | Present | Present | `NULL` | `NULL` | Restricted to assigned LGA within State |
| `WARD_SUPERVISOR` | Present | Present | Present | `NULL` | Restricted to assigned Ward within LGA |
| `ELECTION_OFFICER` | Present | Present | Present | Present | Restricted to exact physical Polling Unit station |

---

## 4. Refined Election & Contest Data Model

A primary architectural flaw of the legacy implementation was conflating a **Parent Election** with an **Election Contest**.

### 4.1 Hierarchical Relationship

A general election (e.g., *Nigeria General Election 2027*) contains multiple simultaneous or staggered contests, each with distinct geographic boundaries, eligible political parties, and nominated candidates.

```mermaid
erDiagram
    elections ||--o{ contests : "contains"
    constituencies ||--o{ contests : "defines_boundary_for"
    constituencies ||--o{ constituency_wards : "composed_of"
    wards ||--o{ constituency_wards : "belongs_to"
    
    contests ||--o{ contest_parties : "participating_parties"
    parties ||--o{ contest_parties : "participates_in"
    
    contests ||--o{ candidates : "fields"
    parties ||--o{ candidates : "sponsors"

    contests ||--o{ result_submissions : "records"
    polling_units ||--o{ result_submissions : "originates"
    result_submissions ||--o{ submission_party_votes : "contains"
    parties ||--o{ submission_party_votes : "scored_for"
```

### 4.2 Contest Classification & Geographic Scoping

| Contest Type | Geographic Scope | Determining Hierarchy | Examples |
|---|---|---|---|
| `PRESIDENTIAL` | National | All 36 States + FCT (all 176,846 PUs) | Presidential Election 2027 |
| `GUBERNATORIAL` | State | All LGAs, Wards, and PUs within 1 State | Lagos State Governorship Contest |
| `SENATORIAL` | Senatorial District | Defined group of LGAs within a State (109 districts) | Lagos West Senatorial District |
| `HOUSE_OF_REPS` | Federal Constituency | Defined group of LGAs / Wards (360 constituencies) | Agege Federal Constituency |
| `STATE_ASSEMBLY` | State Constituency | Defined Ward group within an LGA (993 constituencies) | Agege Constituency I |
| `CHAIRMANSHIP` | LGA | All Wards and PUs in 1 LGA / Area Council | AMAC Area Council Chairmanship |
| `COUNCILLORSHIP` | Ward | All PUs in 1 Ward | Garki Ward Councillorship |

---

## 5. Security & Legal Affirmation Review

### 5.1 Legal Review: Submission Affirmation
- **Current Observation:** The previous Phase 0 report stated that officers tap a checkbox stating *"I declare under penalty of perjury..."*.
- **Code Audit Finding:** Actual inspection of [`review_submission_screen.dart`](file:///C:/Users/user/Desktop/election/mobile/flutter_app/lib/features/result_submission/presentation/screens/review_submission_screen.dart#L70-L92) reveals **no such phrase exists** in the Flutter code. The app presents an `AlertDialog` titled *"Submit Election Results?"* with the instruction *"Please confirm all figures match the official result sheet (Form EC8A)."*
- **Legal Flag:** The phrase *"under penalty of perjury"* derives from United States jurisprudence and is inappropriate under the Nigerian Electoral Act 2022 and the Oaths Act.
- **Approved Neutral Legal Wording for V2:**
  > *"I hereby certify that the figures transcribed above are a true, accurate, and faithful record of the results officially announced and recorded on Form EC8A at this Polling Unit."*

### 5.2 Device & Data Security Measures
1. **Password Security:** Hashes computed via `Argon2id` (or Cloudflare-compatible PBKDF2/Scrypt with high work factor). Plaintext passwords are never logged or stored.
2. **Session Security:** Token family rotation with immediate revocation upon token replay detection.
3. **Sensitive Metadata:** GPS coordinates and device timestamps captured for audit are stored securely and never exposed on unauthenticated public results views.
