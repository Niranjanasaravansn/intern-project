-- Fix expenditure_requests finance_request_id to be nullable
-- Since expenditure can be independent of finance requests

ALTER TABLE expenditure_requests
MODIFY COLUMN finance_request_id INT NULL;

-- Also remove the foreign key constraint if it exists
-- But since it's NOT NULL, we need to modify first