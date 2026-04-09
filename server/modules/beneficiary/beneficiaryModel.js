import db from '../../config/connection.js';
import * as BudgetModel from '../budget/budgetModel.js';
import * as orgUnitQueries from '../shared/budget/orgUnitQueries.js';
import * as userResolvers from '../shared/budget/userResolvers.js';
import {
  normalizeText,
  normalizeBeneficiaryType,
  beneficiaryTypeToEntityTypeCode,
  VALID_BENEFICIARY_TYPES,
  ENTITY_TYPE_BY_BENEFICIARY,
} from '../shared/budget/budgetUtils.js';

const toPositiveInt = (value) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const normalizeBeneficiaryPayload = (payload = {}) => {
  return {
    beneficiary_type: normalizeBeneficiaryType(payload.beneficiary_type || payload.type || ''),
    beneficiary_value: normalizeText(payload.beneficiary_value || payload.name || payload.beneficiary_value || ''),
    beneficiary_entity_id: toPositiveInt(payload.beneficiary_entity_id || payload.entity_id || payload.beneficiary_entity_id),
    organization_type: normalizeText(payload.organization_type || payload.org_type || ''),
    msme: normalizeText(payload.msme || ''),
    gstin: normalizeText(payload.gstin || ''),
    tds_details: normalizeText(payload.tds_details || payload.tds || ''),
    tds_section: normalizeText(payload.tds_section || ''),
    department_id: toPositiveInt(payload.department_id),
    is_active: payload.is_active === undefined ? 1 : payload.is_active ? 1 : 0,
  };
};

const formatBeneficiaryProfile = (row) => ({
  id: row.id,
  profile_ref: normalizeText(row.profile_ref),
  beneficiary_type: normalizeText(row.beneficiary_type),
  beneficiary_value: normalizeText(row.beneficiary_value),
  beneficiary_entity_id: toPositiveInt(row.beneficiary_entity_id),
  beneficiary_entity_name: normalizeText(row.beneficiary_entity_name),
  organization_type: normalizeText(row.organization_type),
  msme: normalizeText(row.msme),
  gstin: normalizeText(row.gstin),
  tds_details: normalizeText(row.tds_details),
  tds_section: normalizeText(row.tds_section),
  department_id: toPositiveInt(row.department_id),
  department_name: normalizeText(row.department_name),
  is_active: Number(row.is_active) === 1,
  sort_order: Number(row.sort_order) || 0,
  created_by: toPositiveInt(row.created_by),
  updated_by: toPositiveInt(row.updated_by),
  created_at: row.created_at || null,
  updated_at: row.updated_at || null,
});

export async function withTransaction(callback) {
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw new Error(`Transaction failed: ${error.message}`);
  } finally {
    conn.release();
  }
}

export async function getBeneficiaryTypes() {
  return VALID_BENEFICIARY_TYPES;
}

export async function getEntityBeneficiaryTypes() {
  return Object.entries(ENTITY_TYPE_BY_BENEFICIARY).map(([beneficiaryType, entityType]) => ({
    beneficiaryType,
    entityType,
  }));
}

export async function getAllOrgUnits() {
  return orgUnitQueries.getAllOrgUnits();
}

export async function getOrgUnitsByType(typeCode) {
  return orgUnitQueries.getOrgUnitsByType(typeCode);
}

export async function searchApplicant(query = '', type = null) {
  return BudgetModel.searchApplicant(query, type);
}

export async function getEmployeeByEmail(email) {
  return userResolvers.getUserDepartmentByEmail(email);
}

export async function getBeneficiaryProfileById(profileId) {
  const id = toPositiveInt(profileId);
  if (!id) {
    return null;
  }

  const [rows] = await db.execute(
    `SELECT bp.*, md.name AS department_name, me.name AS beneficiary_entity_name
       FROM beneficiary_profiles bp
       LEFT JOIN master_departments md ON bp.department_id = md.id
       LEFT JOIN master_entities me ON bp.beneficiary_entity_id = me.id
       WHERE bp.id = ?
       LIMIT 1`,
    [id]
  );

  return rows[0] ? formatBeneficiaryProfile(rows[0]) : null;
}

export async function searchBeneficiaryProfiles(query = '', type = '') {
  const normalizedQuery = normalizeText(query).toLowerCase();
  const normalizedType = normalizeText(type);
  const params = [];
  let whereClause = 'WHERE bp.is_active = 1';

  if (normalizedType) {
    whereClause += ' AND LOWER(TRIM(bp.beneficiary_type)) = LOWER(TRIM(?))';
    params.push(normalizedType);
  }

  if (normalizedQuery) {
    const like = `%${normalizedQuery}%`;
    whereClause += ` AND (
      LOWER(TRIM(bp.beneficiary_value)) LIKE ? OR
      LOWER(TRIM(bp.organization_type)) LIKE ? OR
      LOWER(TRIM(bp.gstin)) LIKE ? OR
      LOWER(TRIM(bp.tds_details)) LIKE ? OR
      LOWER(TRIM(bp.tds_section)) LIKE ? OR
      LOWER(TRIM(bp.profile_ref)) LIKE ?
    )`;
    params.push(like, like, like, like, like, like);
  }

  const [rows] = await db.execute(
    `SELECT bp.*, md.name AS department_name, me.name AS beneficiary_entity_name
       FROM beneficiary_profiles bp
       LEFT JOIN master_departments md ON bp.department_id = md.id
       LEFT JOIN master_entities me ON bp.beneficiary_entity_id = me.id
       ${whereClause}
       ORDER BY bp.created_at DESC
       LIMIT 100`,
    params
  );

  return rows.map(formatBeneficiaryProfile);
}

export async function listBeneficiaryProfiles({ q = '', beneficiary_type = '', page = 1, limit = 50 } = {}) {
  const normalizedQuery = normalizeText(q).toLowerCase();
  const normalizedType = normalizeText(beneficiary_type);
  const offset = (Number(page) - 1) * Number(limit);
  const params = [];
  let whereClause = 'WHERE bp.is_active = 1';

  if (normalizedType) {
    whereClause += ' AND LOWER(TRIM(bp.beneficiary_type)) = LOWER(TRIM(?))';
    params.push(normalizedType);
  }

  if (normalizedQuery) {
    const like = `%${normalizedQuery}%`;
    whereClause += ` AND (
      LOWER(TRIM(bp.beneficiary_value)) LIKE ? OR
      LOWER(TRIM(bp.organization_type)) LIKE ? OR
      LOWER(TRIM(bp.gstin)) LIKE ? OR
      LOWER(TRIM(bp.tds_details)) LIKE ? OR
      LOWER(TRIM(bp.tds_section)) LIKE ? OR
      LOWER(TRIM(bp.profile_ref)) LIKE ?
    )`;
    params.push(like, like, like, like, like, like);
  }

  const [countRows] = await db.execute(
    `SELECT COUNT(*) AS total
       FROM beneficiary_profiles bp
       ${whereClause}`,
    params
  );

  const total = Number(countRows[0]?.total || 0);
  const [rows] = await db.execute(
    `SELECT bp.*, md.name AS department_name, me.name AS beneficiary_entity_name
       FROM beneficiary_profiles bp
       LEFT JOIN master_departments md ON bp.department_id = md.id
       LEFT JOIN master_entities me ON bp.beneficiary_entity_id = me.id
       ${whereClause}
       ORDER BY bp.created_at DESC
       LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  return {
    items: rows.map(formatBeneficiaryProfile),
    total,
    page: Number(page),
    limit: Number(limit),
  };
}

async function generateBeneficiaryProfileRef(conn) {
  const now = new Date();
  const year = now.getFullYear();
  const lockName = `beneficiary_profile_ref_${year}`;

  const [lockRows] = await conn.execute('SELECT GET_LOCK(?, 15) AS acquired', [lockName]);
  const acquired = Number(lockRows?.[0]?.acquired) === 1;
  if (!acquired) {
    throw new Error('Could not acquire beneficiary profile reference lock');
  }

  try {
    await conn.execute(
      'INSERT IGNORE INTO beneficiary_profile_refs (ref_year, ref_sequence, beneficiary_profile_id, profile_ref) VALUES (?, 0, NULL, NULL)',
      [year]
    );

    await conn.execute(
      'DELETE FROM beneficiary_profile_refs WHERE beneficiary_profile_id IS NULL AND ref_sequence > 0 AND ref_year = ?',
      [year]
    );

    const [trackerRows] = await conn.execute(
      `SELECT ref_year FROM beneficiary_profile_refs WHERE ref_year = ? AND beneficiary_profile_id IS NULL LIMIT 1 FOR UPDATE`,
      [year]
    );

    if (!trackerRows.length) {
      throw new Error('Beneficiary profile reference tracker row is missing');
    }

    const [maxRows] = await conn.execute(
      `SELECT COALESCE(MAX(ref_sequence), 0) AS current_max
         FROM beneficiary_profile_refs
         WHERE ref_year = ?`,
      [year]
    );

    const sequence = Number(maxRows[0]?.current_max || 0) + 1;
    return `BEN-${year}-${String(sequence).padStart(4, '0')}`;
  } catch (error) {
    throw error;
  }
}

export async function createBeneficiaryProfile(payload, userId) {
  const normalized = normalizeBeneficiaryPayload(payload);
  if (!normalized.beneficiary_type) {
    throw new Error('beneficiary_type is required');
  }

  if (!normalized.beneficiary_value && !normalized.beneficiary_entity_id) {
    throw new Error('beneficiary_value or beneficiary_entity_id is required');
  }

  return withTransaction(async (conn) => {
    const profileRef = await generateBeneficiaryProfileRef(conn);

    const [result] = await conn.execute(
      `INSERT INTO beneficiary_profiles
         (profile_ref, beneficiary_type, beneficiary_value, beneficiary_entity_id, organization_type, msme, gstin, tds_details, tds_section, department_id, is_active, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        profileRef,
        normalized.beneficiary_type,
        normalized.beneficiary_value,
        normalized.beneficiary_entity_id,
        normalized.organization_type,
        normalized.msme,
        normalized.gstin,
        normalized.tds_details,
        normalized.tds_section,
        normalized.department_id,
        normalized.is_active,
        userId,
        userId,
      ]
    );

    const profileId = Number(result.insertId);
    await conn.execute(
      `INSERT INTO beneficiary_profile_refs (beneficiary_profile_id, ref_year, ref_sequence, profile_ref)
         VALUES (?, ?, ?, ?)`,
      [profileId, new Date().getFullYear(), parseInt(profileRef.split('-').pop(), 10), profileRef]
    );

    return profileId;
  });
}

export async function updateBeneficiaryProfile(profileId, payload, userId) {
  const id = toPositiveInt(profileId);
  if (!id) {
    throw new Error('Invalid beneficiary profile ID');
  }

  const normalized = normalizeBeneficiaryPayload(payload);
  const fields = [];
  const params = [];

  if (normalized.beneficiary_type) {
    fields.push('beneficiary_type = ?');
    params.push(normalized.beneficiary_type);
  }

  if (payload.beneficiary_value !== undefined) {
    fields.push('beneficiary_value = ?');
    params.push(normalized.beneficiary_value);
  }

  if (payload.beneficiary_entity_id !== undefined) {
    fields.push('beneficiary_entity_id = ?');
    params.push(normalized.beneficiary_entity_id);
  }

  if (payload.organization_type !== undefined) {
    fields.push('organization_type = ?');
    params.push(normalized.organization_type);
  }

  if (payload.msme !== undefined) {
    fields.push('msme = ?');
    params.push(normalized.msme);
  }

  if (payload.gstin !== undefined) {
    fields.push('gstin = ?');
    params.push(normalized.gstin);
  }

  if (payload.tds_details !== undefined) {
    fields.push('tds_details = ?');
    params.push(normalized.tds_details);
  }

  if (payload.tds_section !== undefined) {
    fields.push('tds_section = ?');
    params.push(normalized.tds_section);
  }

  if (payload.department_id !== undefined) {
    fields.push('department_id = ?');
    params.push(normalized.department_id);
  }

  if (payload.is_active !== undefined) {
    fields.push('is_active = ?');
    params.push(normalized.is_active);
  }

  if (fields.length === 0) {
    return { affectedRows: 0 };
  }

  fields.push('updated_by = ?');
  params.push(userId);
  params.push(id);

  const [result] = await db.execute(
    `UPDATE beneficiary_profiles SET ${fields.join(', ')} WHERE id = ?`,
    params
  );

  return result;
}

export async function deleteBeneficiaryProfile(profileId, userId) {
  const id = toPositiveInt(profileId);
  if (!id) {
    return { affectedRows: 0 };
  }

  const [result] = await db.execute(
    'UPDATE beneficiary_profiles SET is_active = 0, updated_by = ? WHERE id = ?',
    [userId, id]
  );

  return result;
}

export default {
  getBeneficiaryTypes,
  getEntityBeneficiaryTypes,
  getAllOrgUnits,
  getOrgUnitsByType,
  searchApplicant,
  getEmployeeByEmail,
  getBeneficiaryProfileById,
  searchBeneficiaryProfiles,
  listBeneficiaryProfiles,
  createBeneficiaryProfile,
  updateBeneficiaryProfile,
  deleteBeneficiaryProfile,
};
