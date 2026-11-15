# Smart Electoral Results V2 — Phase 1 Reference Data Report

## 1. Official INEC Political Parties (18 Registered Parties)

In strict accordance with the Independent National Electoral Commission (INEC) registry, all 18 legally registered political parties in Nigeria are seeded into `parties`:

| ID | Party Code | Full Political Party Name | Display Order |
| :--- | :--- | :--- | :--- |
| `party-a` | **A** | Accord | 1 |
| `party-aa` | **AA** | Action Alliance | 2 |
| `party-aac` | **AAC** | African Action Congress | 3 |
| `party-adc` | **ADC** | African Democratic Congress | 4 |
| `party-adp` | **ADP** | Action Democratic Party | 5 |
| `party-apc` | **APC** | All Progressives Congress | 6 |
| `party-apga` | **APGA** | All Progressives Grand Alliance | 7 |
| `party-apm` | **APM** | Allied Peoples Movement | 8 |
| `party-app` | **APP** | Action Peoples Party | 9 |
| `party-bp` | **BP** | Boot Party | 10 |
| `party-lp` | **LP** | Labour Party | 11 |
| `party-nnpp` | **NNPP** | New Nigeria Peoples Party | 12 |
| `party-nrm` | **NRM** | National Rescue Movement | 13 |
| `party-pdp` | **PDP** | Peoples Democratic Party | 14 |
| `party-prp` | **PRP** | Peoples Redemption Party | 15 |
| `party-sdp` | **SDP** | Social Democratic Party | 16 |
| `party-ypp` | **YPP** | Young Progressives Party | 17 |
| `party-zlp` | **ZLP** | Zenith Labour Party | 18 |

---

## 2. Canonical User Roles

The system strictly enforces the canonical role identifiers defined in the Project Owner's instructions:

```typescript
export const CANONICAL_ROLES = [
  "SUPER_ADMIN",
  "STATE_ADMIN",
  "LGA_ADMIN",
  "WARD_SUPERVISOR",
  "ELECTION_OFFICER",
] as const;
```

### Reference Test Accounts Seeded:
1. `admin.super` (`user-super-admin-01`): `SUPER_ADMIN` (National Scope) — Exclusively authorized to correct submitted figures (Rule A).
2. `admin.state.lagos` (`user-state-admin-la`): `STATE_ADMIN` (State Scope: `LA`).
3. `admin.state.fct` (`user-state-admin-fc`): `STATE_ADMIN` (State Scope: `FC`).
4. `admin.lga.amac` (`user-lga-admin-amac`): `LGA_ADMIN` (LGA Scope: `FC/ABUJAMUNICIPAL02`).
5. `supervisor.ward.01` (`user-ward-supervisor-01`): `WARD_SUPERVISOR` (Ward Scope: `FC/ABUJAMUNICIPAL02/01`).
6. `po.amac.pu001` (`user-po-officer-01`): `ELECTION_OFFICER` (Polling Unit Scope: `FC/ABUJAMUNICIPAL02/01/001`).

---

## 3. Sample Election and Contests

Seeded in `elections` and `contests`:
- **Parent Election:** `ELEC-GEN-2027` — "2027 Nigeria General Elections" (Code: `GEN-2027`, Status: `open`).
- **Contest 1:** `CONT-PRES-2027` — "President of the Federal Republic of Nigeria" (Scope: `national`, Contest Type: `presidential`).
- **Contest 2:** `CONT-GOV-LA-2027` — "Governor of Lagos State" (Scope: `state`, State: `LA`, Contest Type: `gubernatorial`).
- **Contest 3:** `CONT-SEN-FC-2027` — "Senator for Federal Capital Territory" (Scope: `state`, State: `FC`, Contest Type: `senatorial`).
- **Contest Parties:** All 18 registered parties enrolled in each of the three contests (54 junction records in `contest_parties`).
