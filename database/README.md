# Database Setup (MySQL)

This directory contains the MySQL database schema, sample seed data, and data dictionary for the **Society Financial Management System with AI-Based Future Expense Prediction**.

## Files in This Folder

- [`schema.sql`](./schema.sql) — Creates `society_financial_db`, all 16 normalized tables, indexes, constraints, and Maker-Checker integrity triggers.
- [`seed.sql`](./seed.sql) — Inserts fictional sample data (roles, users with placeholder hashes, flats, families, maintenance dues/payments, 6 years of expense history, budgets, predictions, and audit logs).
- [`data-dictionary.md`](./data-dictionary.md) — Detailed reference of every table, column, primary key, and foreign key.
- [`../docs/database-erd.md`](../docs/database-erd.md) — Mermaid Entity-Relationship Diagram and relationship explanations.

## Prerequisites

- MySQL Server (v8.0+ or compatible) installed and running locally on macOS:
  ```bash
  brew services list
  brew services start mysql   # if not already started
  ```

## Setup Instructions

### 1. Execute `schema.sql` (Creates & Selects Database + Tables)
```bash
mysql -u root -p < database/schema.sql
```
*(If your local MySQL root user has no password, omit `-p`.)*

### 2. Execute `seed.sql` (Loads Sample Data)
```bash
mysql -u root -p < database/seed.sql
```

### 3. Verify the Database
```bash
mysql -u root -p -e "USE society_financial_db; SHOW TABLES;"
```

## Security & Backup Best Practices

1. **Never commit real credentials:** Store `DB_USER`, `DB_PASSWORD`, and `DB_NAME` in `.env` (which is ignored by Git), never in SQL files.
2. **Least-privilege DB user:** In production, create a dedicated application user instead of using `root`.
3. **Regular backups:** Use `mysqldump` for scheduled backups:
   ```bash
   mysqldump -u root -p --single-transaction --routines --triggers society_financial_db > backup_$(date +%F).sql
   ```
