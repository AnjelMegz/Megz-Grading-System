# Megz Grading System (Philippine 1.00–5.00 Transmutation Scale)

A complete fullstack web application designed for university teachers and instructors in the Philippines, featuring **Complete Academic Freedom**, **Dynamic Term Mode Switching (4 Terms / 2 Terms)**, **OBE / CILO Grade Adjustment**, and **Real-Time CRP-Style Spreadsheet Grading Sheets**.

---

## 🌟 Key Features

### 1. Dynamic Term Mode Selection (Adaptive Architecture)
* **4-Term Mode (Standard)**: `Prelim | Midterm | Semi-Final | Final` (25% default contribution per term).
* **2-Term Mode (Condensed)**: `Midterm | Final` (50% default contribution per term).
* **Intelligent Switching Warning**: When switching from 4-Term to 2-Term mode on a class that already has scores recorded in Prelim or Semi-Final, the system alerts the instructor before applying the change.
* The entire UI, tab bar, CRP grade sheets, summary table, and final average engine adapt automatically based on the selected mode.

### 2. Complete Academic Freedom (Deliverable Percentage Distribution)
* Instructors are not constrained by hard-coded grading formulas.
* Set custom percentage distributions for **Quizzes**, **Laboratories / Projects**, **Attendance / Practical**, and **Period Exams** independently for every term (e.g. `25% Quiz / 35% Lab / 10% Attendance / 30% Exam` or any other combination).
* **Live 100% Total Checker**: Displays a dynamic badge that turns **Bright GREEN** (`✅ Total: 100% (Valid)`) only when the term weights sum to exactly 100.0%.

### 3. Customizable Transmutation Table (Percentage → 1.00 to 5.00)
* Pre-loaded with the standard Philippine Higher Education transmutation scale:
  * `97.00 - 100.00` → **1.00** *(Excellent / Flat One)*
  * `94.00 - 96.99` → **1.25** *(Excellent)*
  * `91.00 - 93.99` → **1.50** *(Very Good)*
  * `88.00 - 90.99` → **1.75** *(Very Good)*
  * `85.00 - 87.99` → **2.00** *(Good)*
  * `82.00 - 84.99` → **2.25** *(Good)*
  * `79.00 - 81.99` → **2.50** *(Satisfactory)*
  * `76.00 - 78.99` → **2.75** *(Satisfactory)*
  * `70.00 - 75.99` → **3.00** *(Passing)*
  * `0.00 - 69.99` → **5.00** *(Failed)*
* Instructors can edit any minimum/maximum score range, grade equivalent, or label, add custom ranges, or reset to the default scale at any time.

### 4. OBE / CILO Grade % Support
* Toggleable **CILO (Course Intended Learning Outcome) Assessment Adjustment** (default `70% Traditional + 30% CILO Assessment`).
* Displays both the Traditional Transmuted Grade and the CILO-Adjusted Period Grade side-by-side.

### 5. CRP-Style Real-Time Grade Sheets
* Separate spreadsheet tab for every active term.
* Add dynamic columns for Quizzes (`Q1, Q2, Q3...`), Labs (`L1, L2...`), Attendance/Practical (`A1...`), and Period Exam (`E1`) with custom maximum scores.
* **Real-Time Formula Engine**: As scores are typed, component totals, automatic equivalent lookup (`Eq.`), weighted period grade, and CILO grade update **instantly without page reload**.
* Supports **Removal / Adjustment Grade** column for overriding period grades after removal exams.
* Color-coded grade cells:
  * Bright Green (`<= 1.50`)
  * Blue / Teal (`<= 2.50`)
  * Amber / Yellow (`<= 3.00`)
  * Vibrant Bold Red (`> 3.00` / Failed)

### 6. Roster Management & Excel / PDF Upload
* Upload class student lists via **Excel (`.xlsx` / `.xls`)** or **PDF (`.pdf`)** with automatic header detection and OCR text extraction.
* Interactive preview table allows verification before importing into the database.
* Includes manual student management (add single student, inline edit, delete with confirmation).

### 7. Official Summary Table, Ranking & Report Cards
* **Statistics Dashboard**: Visual grade band distribution cards (`1.00–1.50`, `1.60–2.00`, `2.10–2.50`, `2.60–3.00`, `>3.00`), total students enrolled, passed count, failed count, and pass rate percentage.
* **Class Ranking**: Students sorted automatically by Final Average ascending (lowest numerical grade `1.00` is Rank #1).
* **Export Capabilities**:
  * **Excel (.xlsx)**: Download formatted, color-coded spreadsheet summary report.
  * **PDF Summary**: Download printable landscape A4 summary sheet.
  * **Official Student Report Card (PDF)**: Generate individual student report card PDFs with term-by-term component breakdowns and ranking.

---

## 🛠️ Technical Stack
* **Frontend**: React 18, Vite, TypeScript, Tailwind CSS, Lucide Icons.
* **Backend**: Node.js, Express, TypeScript, Multer, JSON Web Tokens (JWT), Bcrypt.js.
* **Database**: PostgreSQL 17 managed via Prisma ORM.
* **File Parsing & Exports**: `xlsx`, `exceljs`, `pdf-parse`, `jspdf`, `jspdf-autotable`.

---

## 🚀 Quick Setup Instructions

### 1. Database Initialization
Ensure PostgreSQL is running on port `5432` with a database named `grading_db`.
You can use the included automated database startup script:
```bash
/home/user/start-db.sh
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Setup Database Schema & Seed Sample Data
Run the all-in-one setup command to generate the Prisma client, synchronize the database schema, and seed sample classes:
```bash
npm run db:setup
```
*or manually:*
```bash
npx prisma generate
npx prisma db push --accept-data-loss
npm run seed
```

### 4. Start Development or Production Server
**Development Mode** (Express + Vite middleware with Hot Module Replacement on port `3000`):
```bash
npm run dev
```

**Production Mode** (build static frontend and serve on port `3000`):
```bash
npm run build
npm start
```

Access the application in your browser at:
**`http://localhost:3000`**

---

## 🔑 Pre-Loaded Demo Teacher Account

For quick evaluation, click the **"1-Click Demo Teacher Login"** button on the sign-in page, or use:
* **Email**: `teacher@university.edu.ph`
* **Password**: `password123`

### Pre-Seeded Demonstration Classes:
1. **`IT-301 - Web Systems and Technologies`** (`EDP-20419`, Section `BSIT 3-A`)
   * **4-Term Mode** (`Prelim`, `Midterm`, `Semi-Final`, `Final`)
   * 15 Filipino students with realistic scores across Quizzes, Labs, Attendance, and Exams.
   * Demonstrates Complete Academic Freedom custom percentage weights, CILO assessment toggle, and a sample removal grade override.
2. **`CS-102 - Data Structures and Algorithms`** (`EDP-19034`, Section `BSCS 2-B`)
   * **2-Term Mode** (`Midterm`, `Final`)
   * 5 students with sample deliverable scores.

---

## 📁 Sample Excel Student Roster for Upload Testing
A sample student roster file is available at:
`sample_student_roster.xlsx`
You can upload this file in any class under the **"Students & Excel/PDF Upload"** tab to test the Excel parser and import preview workflow!
