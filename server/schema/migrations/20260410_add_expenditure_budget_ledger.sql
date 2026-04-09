-- Add missing expenditure_budget_ledger table
-- Mirrors finance_budget_usage_ledger for expenditure module

CREATE TABLE IF NOT EXISTS expenditure_budget_ledger (
  id BIGINT NOT NULL AUTO_INCREMENT,
  expenditure_id INT NOT NULL,
  budget_line_id INT NOT NULL,
  operation ENUM('advance','settlement','release','adjust') NOT NULL DEFAULT 'advance',
  amount DECIMAL(15,2) NOT NULL,
  balance_after DECIMAL(15,2) NOT NULL,
  actor_user_id INT NULL,
  remarks VARCHAR(255) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_expenditure_budget_ledger_expenditure (expenditure_id),
  KEY idx_expenditure_budget_ledger_budget_line (budget_line_id),
  KEY idx_expenditure_budget_ledger_created (created_at),
  CONSTRAINT fk_expenditure_budget_ledger_expenditure
    FOREIGN KEY (expenditure_id) REFERENCES expenditure_requests(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_expenditure_budget_ledger_budget_line
    FOREIGN KEY (budget_line_id) REFERENCES budget_proposal_lines(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_expenditure_budget_ledger_actor
    FOREIGN KEY (actor_user_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;