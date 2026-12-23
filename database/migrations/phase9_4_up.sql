-- Phase 9.4 – Document and Invoice Management System (Additive Migration)
CREATE TABLE IF NOT EXISTS documents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  document_uuid CHAR(36) NOT NULL UNIQUE,
  title VARCHAR(150) NOT NULL,
  description VARCHAR(500) NULL,
  original_filename VARCHAR(255) NOT NULL,
  stored_filename VARCHAR(255) NOT NULL,
  storage_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size INT UNSIGNED NOT NULL,
  category ENUM(
    'MAINTENANCE_RECEIPT',
    'EXPENSE_INVOICE',
    'PAYMENT_PROOF',
    'VENDOR_QUOTATION',
    'FINANCIAL_STATEMENT',
    'BUDGET_DOCUMENT',
    'SOCIETY_DOCUMENT',
    'OTHER'
  ) NOT NULL DEFAULT 'OTHER',
  uploaded_by INT UNSIGNED NOT NULL,
  linked_entity_type ENUM(
    'NONE',
    'MAINTENANCE_PAYMENT',
    'EXPENSE',
    'EXPENSE_REQUEST',
    'BUDGET'
  ) NOT NULL DEFAULT 'NONE',
  linked_entity_id BIGINT UNSIGNED NULL,
  visibility ENUM(
    'PRIVATE_FINANCE',
    'COMMITTEE',
    'RESIDENT_OWN',
    'PUBLIC_SOCIETY'
  ) NOT NULL DEFAULT 'PRIVATE_FINANCE',
  status ENUM('ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  archived_at DATETIME NULL,
  INDEX idx_documents_category (category),
  INDEX idx_documents_status (status),
  INDEX idx_documents_uploader (uploaded_by),
  INDEX idx_documents_linked (linked_entity_type, linked_entity_id),
  INDEX idx_documents_created (created_at),
  CONSTRAINT fk_documents_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;
