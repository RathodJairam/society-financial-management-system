# Database Setup (MySQL)

This directory contains the MySQL database schema and setup documentation for the **Society Financial Management System with AI-Based Future Expense Prediction**.

## Prerequisites

- MySQL Server (v8.0+ or compatible) installed and running locally on macOS.
- To check if MySQL is running:
  ```bash
  brew services list
  ```
- To start MySQL via Homebrew (if not already running):
  ```bash
  brew services start mysql
  ```

## Phase 1 Status

In **Phase 1 (Project Setup)**, only the placeholder `schema.sql` file is created.  
Business tables (users, societies, flats, maintenance bills, payments, expenses, AI predictions, etc.) will be designed and added in **Phase 2**.

## Applying the Schema (Phase 2+)

Once business tables are added in Phase 2, you will be able to initialize the database using:

```bash
mysql -u root -p < database/schema.sql
```
