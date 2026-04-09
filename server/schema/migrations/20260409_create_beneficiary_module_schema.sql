-- Migration: Create beneficiary profile module schema
-- Run Order: 20260409

CREATE TABLE IF NOT EXISTS beneficiary_profiles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  profile_ref VARCHAR(64) NOT NULL,
  beneficiary_type VARCHAR(64) NOT NULL,
  beneficiary_value VARCHAR(255) DEFAULT NULL,
  beneficiary_entity_id INT DEFAULT NULL,
  organization_type VARCHAR(64) DEFAULT NULL,
  msme VARCHAR(64) DEFAULT NULL,
  gstin VARCHAR(64) DEFAULT NULL,
  tds_details VARCHAR(128) DEFAULT NULL,
  tds_section VARCHAR(64) DEFAULT NULL,
  department_id INT DEFAULT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by INT NOT NULL,
  updated_by INT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_beneficiary_profiles_profile_ref (profile_ref),
  KEY idx_beneficiary_profiles_beneficiary_entity_id (beneficiary_entity_id),
  KEY idx_beneficiary_profiles_department_id (department_id),
  CONSTRAINT fk_beneficiary_profiles_department FOREIGN KEY (department_id) REFERENCES master_departments(id) ON DELETE SET NULL,
  CONSTRAINT fk_beneficiary_profiles_entity FOREIGN KEY (beneficiary_entity_id) REFERENCES master_entities(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS beneficiary_profile_refs (
  ref_year INT NOT NULL,
  ref_sequence INT NOT NULL,
  beneficiary_profile_id INT DEFAULT NULL,
  profile_ref VARCHAR(64) DEFAULT NULL,
  PRIMARY KEY (ref_year, ref_sequence),
  UNIQUE KEY uq_beneficiary_profile_refs (beneficiary_profile_id, ref_year),
  KEY idx_beneficiary_profile_refs_profile_ref (profile_ref),
  CONSTRAINT fk_beneficiary_profile_refs_profile FOREIGN KEY (beneficiary_profile_id) REFERENCES beneficiary_profiles(id) ON DELETE CASCADE
);
