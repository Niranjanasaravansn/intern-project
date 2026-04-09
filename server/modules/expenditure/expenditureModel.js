/**
 * expenditureModel.js
 *
 * Data-access layer for Expenditure (Advance) requests.
 * Follows the same MySQL / mysql2 pool patterns as budgetModel.js and financeModel.js.
 * All writes that touch more than one table run inside a transaction.
 */

import db from '../../config/connection.js';
import { searchApplicant as searchEmployeeApplicants } from '../shared/budget/userResolvers.js';

// ─── Utilities ────────────────────────────────────────────────────────────────

const normalizeText = (v) => String(v || '').trim();

const toPositiveInt = (v) => {
  const n = Number.parseInt(v, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
};

const toMoney = (v) => {
  const n = Number(String(v || '').replace(/,/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

const VALID_REQUEST_TYPES = new Set(['Advance', 'Settlement', 'Expenditure']);

const normalizeRequestType = (value) => {
  const type = normalizeText(value);
  if (!type) return null;
  const formatted = `${type.charAt(0).toUpperCase()}${type.slice(1).toLowerCase()}`;
  return VALID_REQUEST_TYPES.has(formatted) ? formatted : null;
};

const normalizePaymentStatus = (value) => {
  const status = normalizeText(value);
  const allowed = new Set(['Paid', 'Pending', 'Processing', 'Cancelled']);
  return allowed.has(status) ? status : null;
};

const parseBoolean = (value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  return ['1', 'true', 'yes', 'on'].includes(String(value || '').trim().toLowerCase());
};

const inferRequestType = (payload) => {
  const explicitType = normalizeRequestType(payload.request_type || payload.activeTab);
  if (explicitType) return explicitType;

  if (Array.isArray(payload.advance_rows) && payload.advance_rows.some((row) => String(row?.advance || '').trim() !== '')) {
    return 'Advance';
  }
  if (Array.isArray(payload.settlement_rows) && payload.settlement_rows.some((row) => String(row?.settlement || '').trim() !== '')) {
    return 'Settlement';
  }
  if (Array.isArray(payload.expenditure_rows) && payload.expenditure_rows.some((row) => String(row?.expenditure || row?.autoSum || row?.auto_sum_amount || '').trim() !== '')) {
    return 'Expenditure';
  }
  return null;
};

// ─── Transaction helper (same signature as budgetModel.withTransaction) ────────

export async function withTransaction(callback) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw new Error(`Transaction failed: ${err.message}`);
  } finally {
    conn.release();
  }
}

// ─── Reference-number generation (mirrors budget_proposal_refs pattern) ────────

async function insertExpenditureRef(conn, expenditureId, requestDate) {
  try {
    const year = requestDate
      ? new Date(requestDate).getFullYear()
      : new Date().getFullYear();

    const lockName = `expenditure_ref_fy_${year}`;
    const [[{ acquired }]] = await conn.execute(
      'SELECT GET_LOCK(?, 15) AS acquired', [lockName],
    );
    if (Number(acquired) !== 1) {
      throw new Error(`Could not acquire expenditure reference lock for ${year}`);
    }

    try {
      await conn.execute(
        `INSERT IGNORE INTO expenditure_request_refs
           (ref_year, ref_sequence, expenditure_request_id, request_ref)
         VALUES (?, 0, NULL, NULL)`,
        [year],
      );

      const [[{ cur }]] = await conn.execute(
        `SELECT COALESCE(MAX(ref_sequence), 0) AS cur
           FROM expenditure_request_refs
          WHERE ref_year = ?
            AND (expenditure_request_id IS NOT NULL OR ref_sequence > 0)`,
        [year],
      );

      const sequence = Number(cur) + 1;
      const ref = `#EX-${year}-${String(sequence).padStart(4, '0')}`;

      await conn.execute(
        `REPLACE INTO expenditure_request_refs
           (expenditure_request_id, ref_year, ref_sequence, request_ref)
         VALUES (?, ?, ?, ?)`,
        [expenditureId, year, sequence, ref],
      );

      return ref;
    } finally {
      await conn.execute('SELECT RELEASE_LOCK(?)', [lockName]);
    }
  } catch (err) {
    if (err?.code === 'ER_NO_SUCH_TABLE') return null;
    throw err;
  }
}

// ─── Approved-budget helpers ──────────────────────────────────────────────────

/**
 * Return all approved budget lines visible to the given user,
 * enriched with consumed amount and remaining balance.
 * "Approved" means the parent proposal status is 'completed'.
 */
export async function getApprovedBudgets({ userId, userEmail } = {}) {
  const uid   = toPositiveInt(userId);
  const email = normalizeText(userEmail).toLowerCase();
  if (!uid && !email) return [];

  const [rows] = await db.execute(
    `SELECT
       bpl.id                                                              AS budget_line_id,
       bpl.budget_proposal_id,
       bp.proposal_ref,
       bp.fiscal_year,
       bpl.budget_head                                                     AS head,
       bpl.sub_head,
       COALESCE(bpl.approved_line_total, bpl.line_total, 0)               AS total_amount,
       COALESCE(fblu.consumed_amount, 0)                                   AS used_amount,
       GREATEST(
         0,
         COALESCE(bpl.approved_line_total, bpl.line_total, 0)
         - COALESCE(fblu.consumed_amount, 0)
       )                                                                    AS remaining_amount,
       bp.beneficiary_type,
       bp.beneficiary_value
     FROM budget_proposal_lines bpl
     JOIN budget_proposals bp ON bp.id = bpl.budget_proposal_id
     LEFT JOIN finance_budget_line_usage fblu ON fblu.budget_line_id = bpl.id
     WHERE (
       LOWER(TRIM(bp.status)) IN ('completed','approved','principal_approved')
       OR LOWER(TRIM(bp.current_stage)) = 'completed'
     )
     AND (
       (? IS NOT NULL AND bp.user_id = ?)
       OR (? <> '' AND LOWER(TRIM(bp.user_email)) = ?)
       OR EXISTS (
         SELECT 1 FROM master_employees me
          WHERE me.status = 'Active'
            AND me.id = bp.employee_id
            AND (
              (? IS NOT NULL AND me.user_id = ?)
              OR (? <> '' AND LOWER(TRIM(me.email)) = ?)
            )
       )
     )
     ORDER BY bp.fiscal_year DESC, bpl.budget_head, bpl.sub_head`,
    [uid, uid, email, email, uid, uid, email, email],
  );

  return rows.map((r) => ({
    budgetLineId:     toPositiveInt(r.budget_line_id),
    budgetProposalId: toPositiveInt(r.budget_proposal_id),
    proposalRef:      normalizeText(r.proposal_ref),
    fiscalYear:       Number(r.fiscal_year),
    head:             normalizeText(r.head),
    subHead:          normalizeText(r.sub_head),
    totalAmount:      toMoney(r.total_amount),
    usedAmount:       toMoney(r.used_amount),
    remainingAmount:  toMoney(r.remaining_amount),
    beneficiaryType:  normalizeText(r.beneficiary_type),
    beneficiaryValue: normalizeText(r.beneficiary_value),
  }));
}

// ─── Pre-advance summary ──────────────────────────────────────────────────────

/**
 * Total amount already advanced by this user on a given budget line.
 * First-time → preAdvance = 0.
 */
export async function getAdvanceSummary({ userId, budgetLineId } = {}) {
  const uid = toPositiveInt(userId);
  if (!uid) return { preAdvance: 0, count: 0 };

  let sql = `
    SELECT COALESCE(SUM(amount), 0) AS total_advanced,
           COUNT(*)                  AS cnt
      FROM expenditure_requests
     WHERE created_by   = ?
       AND request_type  = 'Advance'
       AND LOWER(TRIM(overall_status)) = 'approved'`;
  const params = [uid];

  if (budgetLineId) {
    sql += ' AND budget_line_id = ?';
    params.push(toPositiveInt(budgetLineId));
  }

  const [[row]] = await db.execute(sql, params);
  return {
    preAdvance: toMoney(row?.total_advanced),
    count:      Number(row?.cnt || 0),
  };
}

// ─── Payee master ─────────────────────────────────────────────────────────────

export async function listPayees({ search = '', limit = 20, offset = 0 } = {}) {
  const q = normalizeText(search);
  if (!q) {
    const [rows] = await db.execute(
      `SELECT * FROM expenditure_payees
        WHERE is_active = 1 ORDER BY payee_name ASC
        LIMIT ? OFFSET ?`,
      [Math.min(Number(limit) || 20, 100), Number(offset) || 0],
    );
    return rows;
  }
  const [rows] = await db.execute(
    `SELECT * FROM expenditure_payees
      WHERE is_active = 1
        AND (payee_name LIKE ? OR account_no LIKE ? OR bank_name LIKE ? OR ifsc LIKE ?)
      ORDER BY payee_name ASC LIMIT ? OFFSET ?`,
    [`%${q}%`, `%${q}%`, `%${q}%`, `${q}%`,
     Math.min(Number(limit) || 20, 100), Number(offset) || 0],
  );
  return rows;
}

export async function getPayeeById(id) {
  const [rows] = await db.execute(
    'SELECT * FROM expenditure_payees WHERE id = ? LIMIT 1', [id],
  );
  return rows[0] || null;
}

/**
 * Upsert a payee. Unique key: (account_no, ifsc).
 * Returns the payee id (existing or new).
 */
export async function upsertPayee(payeeData, userId, conn = db) {
  const accountNo = normalizeText(payeeData.account_no);
  const ifsc      = normalizeText(payeeData.ifsc).toUpperCase();
  if (!accountNo || !ifsc) throw new Error('account_no and ifsc are required');

  const [existing] = await conn.execute(
    'SELECT id FROM expenditure_payees WHERE account_no = ? AND ifsc = ? LIMIT 1',
    [accountNo, ifsc],
  );

  if (existing.length) {
    await conn.execute(
      `UPDATE expenditure_payees
          SET payee_name   = COALESCE(?, payee_name),
              bank_name    = COALESCE(?, bank_name),
              branch_name  = COALESCE(?, branch_name),
              account_name = COALESCE(?, account_name),
              updated_at   = CURRENT_TIMESTAMP
        WHERE id = ?`,
      [
        payeeData.payee_name   || null,
        payeeData.bank_name    || null,
        payeeData.branch_name  || null,
        payeeData.account_name || null,
        existing[0].id,
      ],
    );
    return toPositiveInt(existing[0].id);
  }

  const [result] = await conn.execute(
    `INSERT INTO expenditure_payees
       (payee_name, account_name, account_no, account_type,
        bank_name, branch_name, ifsc, beneficiary_type,
        pan_number, gstin, tds_details, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      normalizeText(payeeData.payee_name),
      payeeData.account_name  || null,
      accountNo,
      payeeData.account_type  || null,
      normalizeText(payeeData.bank_name),
      normalizeText(payeeData.branch_name || ''),
      ifsc,
      payeeData.beneficiary_type || 'individual',
      payeeData.pan_number  || null,
      payeeData.gstin       || null,
      payeeData.tds_details || null,
      userId || null,
    ],
  );
  return result.insertId;
}

// ─── Core SELECT for expenditure_requests ────────────────────────────────────

const EXPENDITURE_SELECT = `
  SELECT
    er.id,
    er.request_ref,
    er.budget_line_id,
    er.budget_proposal_id,
    er.employee_id,
    er.created_by,
    er.request_type,
    er.request_date,
    er.description,
    er.purpose,
    er.head,
    er.sub_head,
    er.amount,
    er.pre_advance_amount,
    er.advance_total_amount,
    er.payment_debit_account,
    er.payment_mode,
    er.payment_ref_no,
    er.payment_date,
    er.payment_status,
    er.overall_status,
    er.created_at,
    er.updated_at,
    er.payee_id,
    ep.payee_name,
    ep.account_no,
    ep.ifsc,
    ep.bank_name,
    ep.branch_name,
    ep.account_name,
    ep.account_type,
    TRIM(CONCAT(
      COALESCE(e.title,''),' ',
      COALESCE(e.first_name,''),' ',
      COALESCE(e.last_name,'')
    ))                          AS applicant_name,
    COALESCE(e.designation,'') AS designation,
    COALESCE(d.name,'')        AS department,
    COALESCE(e.email,'')       AS email,
    COALESCE(e.mobile,'')      AS mobile,
    e.erp_id
  FROM expenditure_requests er
  LEFT JOIN expenditure_payees  ep ON ep.id = er.payee_id
  LEFT JOIN master_employees    e  ON e.id  = er.employee_id
  LEFT JOIN master_departments  d  ON d.id  = e.department_id
`;

// ─── Expenditure CRUD ─────────────────────────────────────────────────────────

/**
 * Create a new expenditure (advance) request.
 *
 * Steps inside the transaction:
 *   1. Validate budget line is approved with sufficient remaining balance.
 *   2. Upsert payee if inline payment_details provided instead of payee_id.
 *   3. Calculate pre-advance (sum of prior approved advances on same budget line).
 *   4. Insert expenditure_requests row.
 *   5. Allocate a sequential reference number.
 *   6. Deduct amount from finance_budget_line_usage (consumed_amount).
 *   7. Write to audit ledger.
 */
export async function createExpenditure(data, userId) {
  return withTransaction(async (conn) => {

    // ── 1. Budget validation ────────────────────────────────────────────────
    const budgetLineId = toPositiveInt(data.budget_line_id);
    if (!budgetLineId) throw new Error('budget_line_id is required');

    const [[lineRow]] = await conn.execute(
      `SELECT
         bpl.id,
         bpl.budget_proposal_id,
         bpl.budget_head  AS head,
         bpl.sub_head,
         COALESCE(bpl.approved_line_total, bpl.line_total, 0)  AS total_amount,
         COALESCE(fblu.consumed_amount, 0)                      AS used_amount,
         GREATEST(
           0,
           COALESCE(bpl.approved_line_total, bpl.line_total, 0)
           - COALESCE(fblu.consumed_amount, 0)
         )                                                       AS remaining_amount,
         bp.status
       FROM budget_proposal_lines bpl
       JOIN budget_proposals bp ON bp.id = bpl.budget_proposal_id
       LEFT JOIN finance_budget_line_usage fblu ON fblu.budget_line_id = bpl.id
       WHERE bpl.id = ?
         AND (
           LOWER(TRIM(bp.status)) IN ('completed','approved','principal_approved')
           OR LOWER(TRIM(bp.current_stage)) = 'completed'
         )
       LIMIT 1 FOR UPDATE`,
      [budgetLineId],
    );

    if (!lineRow) throw new Error('Budget line not found or not yet approved');

    const requestedAmount = toMoney(data.amount);
    if (requestedAmount <= 0) throw new Error('amount must be greater than 0');

    const remaining = toMoney(lineRow.remaining_amount);
    if (requestedAmount > remaining) {
      throw new Error(
        `Requested ₹${requestedAmount.toFixed(2)} exceeds remaining budget ₹${remaining.toFixed(2)}`,
      );
    }

    // ── 2. Resolve payee ────────────────────────────────────────────────────
    let payeeId = toPositiveInt(data.payee_id);
    if (!payeeId && data.payment_details) {
      payeeId = await upsertPayee(
        {
          payee_name:   data.payment_details.payee_name   || data.purpose || 'Unknown',
          account_no:   data.payment_details.account_no,
          ifsc:         data.payment_details.ifsc,
          bank_name:    data.payment_details.bank_name,
          branch_name:  data.payment_details.branch_name  || '',
          account_name: data.payment_details.account_name || null,
          account_type: data.payment_details.account_type || null,
          pan_number:   data.payment_details.pan_number   || null,
        },
        userId,
        conn,
      );
    }

    // ── 3. Pre-advance (first time = 0, subsequent = prior total) ──────────
    const [[advRow]] = await conn.execute(
      `SELECT COALESCE(SUM(amount), 0) AS total_advanced
         FROM expenditure_requests
        WHERE created_by     = ?
          AND budget_line_id  = ?
          AND request_type    = 'Advance'
          AND LOWER(TRIM(overall_status)) = 'approved'`,
      [toPositiveInt(userId), budgetLineId],
    );
    const preAdvance = toMoney(advRow?.total_advanced);

    // ── 4. Resolve department from employee ─────────────────────────────────
    let departmentId = null;
    const employeeId = toPositiveInt(data.employee_id);
    if (employeeId) {
      const [[empRow]] = await conn.execute(
        "SELECT department_id FROM master_employees WHERE id = ? AND status = 'Active' LIMIT 1",
        [employeeId],
      );
      departmentId = toPositiveInt(empRow?.department_id);
    }

    // ── 5. Insert expenditure row ───────────────────────────────────────────
    const entry = {
      budget_line_id:       budgetLineId,
      budget_proposal_id:   toPositiveInt(lineRow.budget_proposal_id),
      employee_id:          employeeId    || null,
      payee_id:             payeeId       || null,
      created_by:           toPositiveInt(userId),
      request_date:         data.request_date || new Date().toISOString().slice(0, 10),
      request_type:         'Advance',
      description:          normalizeText(data.description)       || null,
      purpose:              normalizeText(data.purpose)           || null,
      beneficiary_type:     normalizeText(data.beneficiary_type)  || null,
      beneficiary_value:    normalizeText(data.beneficiary_value) || null,
      budget_tag:           normalizeText(data.budget_tag)        || null,
      department_id:        departmentId,
      head:                 normalizeText(lineRow.head),
      sub_head:             normalizeText(lineRow.sub_head),
      amount:               requestedAmount,
      pre_advance_amount:   preAdvance,
      advance_total_amount: requestedAmount,
      payment_debit_account: normalizeText(data.payment_debit_account) || null,
      payment_mode:          normalizeText(data.payment_mode)  || null,
      payment_status:       'Pending',
      overall_status:       'pending',
    };

    const [result] = await conn.execute(
      'INSERT INTO expenditure_requests SET ?', [entry],
    );
    const expenditureId = result.insertId;

    // ── 6. Sequential reference number ─────────────────────────────────────
    const ref = await insertExpenditureRef(conn, expenditureId, data.request_date);
    if (ref) {
      await conn.execute(
        'UPDATE expenditure_requests SET request_ref = ? WHERE id = ?',
        [ref, expenditureId],
      );
    }

    // ── 7. Consume budget balance ───────────────────────────────────────────
    await conn.execute(
      `INSERT INTO finance_budget_line_usage (budget_line_id, consumed_amount)
       VALUES (?, 0.00)
       ON DUPLICATE KEY UPDATE budget_line_id = budget_line_id`,
      [budgetLineId],
    );
    await conn.execute(
      `UPDATE finance_budget_line_usage
          SET consumed_amount = consumed_amount + ?,
              updated_at      = CURRENT_TIMESTAMP
        WHERE budget_line_id  = ?`,
      [requestedAmount, budgetLineId],
    );

    // ── 8. Audit ledger ────────────────────────────────────────────────────
    try {
      await conn.execute(
        `INSERT INTO expenditure_budget_ledger
           (expenditure_id, budget_line_id, operation, amount,
            balance_after, actor_user_id, remarks)
         VALUES (?, ?, 'advance', ?, ?, ?, 'Advance requested')`,
        [
          expenditureId,
          budgetLineId,
          requestedAmount,
          toMoney(lineRow.used_amount) + requestedAmount,
          toPositiveInt(userId),
        ],
      );
    } catch (auditErr) {
      if (auditErr?.code !== 'ER_NO_SUCH_TABLE') throw auditErr;
    }

    return { expenditureId, requestRef: ref };
  });
}

function sanitizeRowValue(value) {
  return normalizeText(value) || null;
}

function moneyOrNull(value) {
  const amount = toMoney(value);
  return amount !== 0 ? amount : null;
}

async function insertIncomeRows(conn, expenditureId, rows = []) {
  const validRows = Array.isArray(rows) ? rows : [];
  let sortOrder = 0;
  for (const row of validRows) {
    const incomeSource = sanitizeRowValue(row.incomeSource || row.income_source);
    const contribution = sanitizeRowValue(row.contribution);
    const amount = toMoney(row.amount);
    const status = sanitizeRowValue(row.status);
    const creditAccount = sanitizeRowValue(row.creditAccount || row.credit_account);
    if (!incomeSource && !contribution && amount === 0 && !status && !creditAccount) continue;

    await conn.execute(
      `INSERT INTO expenditure_income_rows
         (expenditure_id, income_source, contribution, amount, status, remarks, credit_account, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [expenditureId, incomeSource, contribution, amount, status, null, creditAccount, sortOrder],
    );
    sortOrder += 1;
  }
}

async function insertPayeeRows(conn, expenditureId, rows = []) {
  const validRows = Array.isArray(rows) ? rows : [];
  let sortOrder = 0;
  for (const row of validRows) {
    const payeeName = sanitizeRowValue(row.payeeName || row.payee_name);
    const bankName = sanitizeRowValue(row.bankName || row.bank_name);
    const accountNo = sanitizeRowValue(row.accountNo || row.account_no);
    const ifsc = sanitizeRowValue(row.ifsc);
    const branchName = sanitizeRowValue(row.branchName || row.branch_name);
    const url = sanitizeRowValue(row.url);
    const amount = toMoney(row.amount);
    const mode = sanitizeRowValue(row.mode);
    const accountName = sanitizeRowValue(row.accountName || row.account_name);
    const panNumber = sanitizeRowValue(row.panNumber || row.pan_number);
    const accountType = sanitizeRowValue(row.accountType || row.account_type);
    const beneficiaryType = sanitizeRowValue(row.beneficiaryType || row.beneficiary_type) || 'individual';
    const beneficiaryOrg = sanitizeRowValue(row.beneficiaryOrg || row.beneficiary_org);
    const organizationType = sanitizeRowValue(row.organizationType || row.organization_type);
    const msme = sanitizeRowValue(row.msme);
    const gstin = sanitizeRowValue(row.gstin);
    const tdsDetails = sanitizeRowValue(row.tdsDetails || row.tds_details);
    const tdsSection = sanitizeRowValue(row.tdsSection || row.tds_section);
    if (!payeeName && !accountNo && !bankName && amount === 0 && !mode) continue;

    await conn.execute(
      `INSERT INTO expenditure_payee_rows
         (expenditure_id, payee_id, payee_name, bank_name, account_no, ifsc, branch_name, url,
          amount, mode, account_name, pan_number, account_type,
          beneficiary_type, beneficiary_org, organization_type, msme, gstin, tds_details, tds_section, sort_order)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [expenditureId, payeeName, bankName, accountNo, ifsc, branchName, url, amount, mode,
       accountName, panNumber, accountType, beneficiaryType, beneficiaryOrg,
       organizationType, msme, gstin, tdsDetails, tdsSection, sortOrder],
    );
    sortOrder += 1;
  }
}

async function insertAdvanceRows(conn, expenditureId, rows = []) {
  const validRows = Array.isArray(rows) ? rows : [];
  let sortOrder = 0;
  for (const row of validRows) {
    const budgetHead = sanitizeRowValue(row.budgetHead || row.budget_head);
    const subHead = sanitizeRowValue(row.subHead || row.sub_head);
    const budgetAmount = moneyOrNull(row.budget);
    const preAdvanceAmount = moneyOrNull(row.preAdvance || row.pre_advance_amount);
    const advanceAmount = toMoney(row.advance || row.advance_amount);
    if (!budgetHead && !subHead && advanceAmount === 0) continue;

    await conn.execute(
      `INSERT INTO expenditure_advance_rows
         (expenditure_id, finance_budget_breakup_id, budget_proposal_id, budget_line_id,
          amount_source, budget_head, sub_head, budget_amount, pre_advance_amount,
          advance_amount, available_amount_snapshot, remaining_amount_snapshot,
          unplanned_available_snapshot, sort_order)
       VALUES (?, NULL, NULL, NULL, 'planned', ?, ?, ?, ?, ?, NULL, NULL, NULL, ?)`,
      [expenditureId, budgetHead, subHead, budgetAmount, preAdvanceAmount, advanceAmount, sortOrder],
    );
    sortOrder += 1;
  }
}

async function insertSettlementRows(conn, expenditureId, rows = []) {
  const validRows = Array.isArray(rows) ? rows : [];
  let sortOrder = 0;
  for (const row of validRows) {
    const budgetHead = sanitizeRowValue(row.budgetHead || row.budget_head);
    const subHead = sanitizeRowValue(row.subHead || row.sub_head);
    const budgetAmount = moneyOrNull(row.budget);
    const advanceAmount = moneyOrNull(row.advance);
    const settlementAmount = toMoney(row.settlement || row.settlement_amount);
    if (!budgetHead && !subHead && settlementAmount === 0) continue;

    await conn.execute(
      `INSERT INTO expenditure_settlement_rows
         (expenditure_id, finance_budget_breakup_id, budget_proposal_id, budget_line_id,
          amount_source, budget_head, sub_head, budget_amount, advance_amount,
          settlement_amount, available_amount_snapshot, remaining_amount_snapshot,
          unplanned_available_snapshot, sort_order)
       VALUES (?, NULL, NULL, NULL, 'planned', ?, ?, ?, ?, ?, NULL, NULL, NULL, ?)`,
      [expenditureId, budgetHead, subHead, budgetAmount, advanceAmount, settlementAmount, sortOrder],
    );
    sortOrder += 1;
  }
}

async function insertExpenditureRows(conn, expenditureId, rows = []) {
  const validRows = Array.isArray(rows) ? rows : [];
  let sortOrder = 0;
  for (const row of validRows) {
    const budgetHead = sanitizeRowValue(row.budgetHead || row.budget_head);
    const subHead = sanitizeRowValue(row.subHead || row.sub_head);
    const budgetAmount = moneyOrNull(row.budget);
    const expenditureInput = sanitizeRowValue(row.expenditure || row.expenditure_input || row.autoSum || row.auto_sum_amount);
    const autoSumAmount = toMoney(row.autoSum || row.auto_sum_amount || row.expenditure);
    if (!budgetHead && !subHead && autoSumAmount === 0 && !expenditureInput) continue;

    await conn.execute(
      `INSERT INTO expenditure_line_rows
         (expenditure_id, finance_budget_breakup_id, budget_proposal_id, budget_line_id,
          amount_source, budget_head, sub_head, budget_amount, expenditure_input,
          auto_sum_amount, available_amount_snapshot, remaining_amount_snapshot,
          unplanned_available_snapshot, sort_order)
       VALUES (?, NULL, NULL, NULL, 'planned', ?, ?, ?, ?, ?, NULL, NULL, NULL, ?)`,
      [expenditureId, budgetHead, subHead, budgetAmount, expenditureInput, autoSumAmount, sortOrder],
    );
    sortOrder += 1;
  }
}

export async function createExpenditureRequest(data, userId) {
  return withTransaction(async (conn) => {
    const requestType = inferRequestType(data);
    if (!requestType) {
      throw new Error('Invalid request type. Expected Advance, Settlement, or Expenditure.');
    }

    const employeeId = toPositiveInt(data.employee_id);
    let departmentId = null;
    let employee = null;
    if (employeeId) {
      const [rows] = await conn.execute(
        `SELECT id, department_id, email, mobile, title, first_name, last_name,
                designation
           FROM master_employees
          WHERE id = ?
            AND status = 'Active'
          LIMIT 1`,
        [employeeId],
      );
      employee = rows[0] || null;
      departmentId = toPositiveInt(employee?.department_id);
    }

    const requestDate = data.request_date ? new Date(data.request_date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
    const paymentDetails = data.payment_details || {};
    const advanceRows = Array.isArray(data.advance_rows) ? data.advance_rows : [];
    const settlementRows = Array.isArray(data.settlement_rows) ? data.settlement_rows : [];
    const expenditureRows = Array.isArray(data.expenditure_rows) ? data.expenditure_rows : [];

    const advanceTotal = advanceRows.reduce((sum, row) => sum + toMoney(row.advance || row.advance_amount), 0);
    const settlementTotal = settlementRows.reduce((sum, row) => sum + toMoney(row.settlement || row.settlement_amount), 0);
    const expenditureTotal = expenditureRows.reduce((sum, row) => sum + toMoney(row.autoSum || row.expenditure || row.auto_sum_amount), 0);
    const totalAmount = toMoney(advanceTotal + settlementTotal + expenditureTotal);

    const entry = {
      finance_request_id: null,
      employee_id: employeeId || null,
      applicant_name: normalizeText(data.applicant_name) || (employee ? `${normalizeText(employee.title)} ${normalizeText(employee.first_name)} ${normalizeText(employee.last_name)}`.trim() : null),
      designation: normalizeText(data.designation) || normalizeText(employee?.designation) || null,
      department: normalizeText(data.department) || normalizeText(employee?.department) || null,
      email: normalizeText(data.email) || normalizeText(employee?.email) || null,
      mobile: normalizeText(data.mobile) || normalizeText(employee?.mobile) || null,
      request_date: requestDate,
      description: normalizeText(data.description) || null,
      beneficiary_type: normalizeText(data.beneficiary_type) || null,
      beneficiary_value: normalizeText(data.beneficiary_value) || null,
      budget_tag: normalizeText(data.budget_tag) || null,
      department_id: departmentId,
      beneficiary_entity_id: toPositiveInt(data.beneficiary_entity_id),
      primary_head: normalizeText(data.primary_head) || null,
      event_sub_head: normalizeText(data.event_sub_head) || null,
      request_type: requestType,
      is_budget_proposed: normalizeText(data.is_budget_proposed) === 'Yes' ? 'Yes' : 'No',
      proposed_amount: moneyOrNull(data.proposed_amount),
      balance_amount: moneyOrNull(data.balance_amount),
      income_type: normalizeText(data.income_type) || null,
      income_status: normalizeText(data.income_status) || null,
      income_amount_type: normalizeText(data.income_amount_type) || null,
      credit_status: normalizeText(data.credit_status) || null,
      debit_status: normalizePaymentStatus(data.debit_status) || null,
      partial_amount: moneyOrNull(data.partial_amount),
      show_bulk_neft: parseBoolean(data.show_bulk_neft) ? 1 : 0,
      payment_mode: normalizeText(paymentDetails.mode || data.payment_mode) || null,
      payment_ref_no: normalizeText(paymentDetails.refNo || data.payment_ref_no) || null,
      payment_date: paymentDetails.date || data.payment_date || null,
      payment_status: normalizePaymentStatus(paymentDetails.status || data.payment_status),
      payment_debit_account: normalizeText(paymentDetails.debitAccount || data.payment_debit_account) || null,
      advance_total_amount: toMoney(advanceTotal),
      settlement_total_amount: toMoney(settlementTotal),
      expenditure_total_amount: toMoney(expenditureTotal),
      total_amount: totalAmount,
      approved_total_amount: 0.00,
      created_by: toPositiveInt(userId),
      overall_status: 'pending',
    };

    const [result] = await conn.execute('INSERT INTO expenditure_requests SET ?', [entry]);
    const expenditureId = result.insertId;

    const ref = await insertExpenditureRef(conn, expenditureId, requestDate);
    if (ref) {
      await conn.execute(
        'UPDATE expenditure_requests SET request_ref = ? WHERE id = ?',
        [ref, expenditureId],
      );
    }

    await insertIncomeRows(conn, expenditureId, data.income_rows);
    await insertPayeeRows(conn, expenditureId, data.payee_rows);
    await insertAdvanceRows(conn, expenditureId, data.advance_rows);
    await insertSettlementRows(conn, expenditureId, data.settlement_rows);
    await insertExpenditureRows(conn, expenditureId, data.expenditure_rows);

    return { expenditureId, requestRef: ref };
  });
}

export async function searchApplicant(query = '', employeeType = null) {
  return searchEmployeeApplicants(query, employeeType);
}

/**
 * Fetch a single expenditure request with joined applicant and payee details.
 */
export async function getExpenditureById(id) {
  const [rows] = await db.execute(
    `${EXPENDITURE_SELECT} WHERE er.id = ? LIMIT 1`, [id],
  );
  return rows[0] || null;
}

/**
 * Paginated list of expenditure requests.
 * Supports filters: mine, status, budgetLineId, requestType.
 */
export async function listExpenditures({
  userId,
  mine = false,
  status,
  budgetLineId,
  requestType,
  page  = 1,
  limit = 20,
} = {}) {
  const conditions = [];
  const params     = [];

  if (mine && userId) {
    conditions.push('er.created_by = ?');
    params.push(toPositiveInt(userId));
  }
  if (status) {
    conditions.push('LOWER(TRIM(er.overall_status)) = ?');
    params.push(normalizeText(status).toLowerCase());
  }
  if (budgetLineId) {
    conditions.push('er.budget_line_id = ?');
    params.push(toPositiveInt(budgetLineId));
  }
  if (requestType) {
    conditions.push('UPPER(TRIM(er.request_type)) = ?');
    params.push(normalizeText(requestType).toUpperCase());
  }

  const where    = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const pageNum  = Math.max(Number(page) || 1, 1);
  const limitNum = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const offset   = (pageNum - 1) * limitNum;

  const [[{ total }]] = await db.execute(
    `SELECT COUNT(*) AS total FROM expenditure_requests er ${where}`, params,
  );

  const [rows] = await db.execute(
    `${EXPENDITURE_SELECT} ${where} ORDER BY er.created_at DESC LIMIT ? OFFSET ?`,
    [...params, limitNum, offset],
  );

  return { items: rows, total: Number(total), page: pageNum, limit: limitNum };
}

/**
 * Update scalar fields on an expenditure request (payment tracking, status, etc.).
 * Does NOT re-run budget deduction.
 */
export async function updateExpenditure(id, data, actor = null) {
  const ALLOWED = [
    'description', 'purpose', 'payment_debit_account', 'payment_mode',
    'payment_ref_no', 'payment_date', 'payment_status', 'overall_status',
  ];

  const update = Object.fromEntries(
    Object.entries(data)
      .filter(([k, v]) => ALLOWED.includes(k) && v !== undefined)
      .map(([k, v]) => [k, v === '' ? null : v]),
  );

  if (!Object.keys(update).length) return { affectedRows: 0 };

  const [result] = await db.execute(
    'UPDATE expenditure_requests SET ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [update, id],
  );

  try {
    await db.execute(
      `INSERT INTO expenditure_request_edits
         (expenditure_request_id, edited_by_user_id, edited_by_email,
          edited_by_role, is_admin, summary, details)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        toPositiveInt(actor?.id)                     || null,
        normalizeText(actor?.email)                  || null,
        normalizeText(actor?.role).toLowerCase()     || null,
        Boolean(actor?.isSuperAdmin) ? 1 : 0,
        'Expenditure request updated',
        JSON.stringify({ updatedKeys: Object.keys(update) }),
      ],
    );
  } catch (auditErr) {
    if (auditErr?.code !== 'ER_NO_SUCH_TABLE') throw auditErr;
  }

  return result;
}

/**
 * Delete an expenditure request and release the reserved budget.
 * Only allowed when overall_status = 'pending'.
 */
export async function deleteExpenditure(id) {
  return withTransaction(async (conn) => {
    const [[row]] = await conn.execute(
      `SELECT id, budget_line_id, amount, overall_status
         FROM expenditure_requests WHERE id = ? LIMIT 1 FOR UPDATE`,
      [id],
    );
    if (!row) throw new Error('Expenditure request not found');
    if (normalizeText(row.overall_status).toLowerCase() !== 'pending') {
      throw new Error('Only pending requests can be deleted');
    }

    if (row.budget_line_id && row.amount) {
      await conn.execute(
        `UPDATE finance_budget_line_usage
            SET consumed_amount = GREATEST(0, consumed_amount - ?),
                updated_at      = CURRENT_TIMESTAMP
          WHERE budget_line_id  = ?`,
        [toMoney(row.amount), row.budget_line_id],
      );
    }

    await conn.execute('DELETE FROM expenditure_requests WHERE id = ?', [id]);
    return true;
  });
}

// ─── Ownership lookup (used by route-level delete guard) ──────────────────────

export async function getExpenditureOwner(id) {
  const n = toPositiveInt(id);
  if (!n) return null;
  const [rows] = await db.execute(
    'SELECT id, created_by FROM expenditure_requests WHERE id = ? LIMIT 1', [n],
  );
  return rows[0] || null;
}

// ─── Applicant auto-fill ──────────────────────────────────────────────────────

/**
 * Return the logged-in user's employee profile for auto-filling the form.
 */
export async function getCurrentEmployee(userId) {
  const [rows] = await db.execute(
    `SELECT
       e.id AS employee_id,
       e.erp_id,
       TRIM(CONCAT(
         COALESCE(e.title,''),' ',e.first_name,' ',COALESCE(e.last_name,'')
       ))             AS name,
       e.designation,
       d.name         AS department,
       e.email,
       e.mobile
     FROM master_employees e
     LEFT JOIN master_departments d ON d.id = e.department_id
     WHERE e.user_id = ? AND e.status = 'Active'
     LIMIT 1`,
    [userId],
  );
  return rows[0] || null;
}

// ─── Timeline / status history ────────────────────────────────────────────────

export async function getStatusUpdates(expenditureId) {
  const [workflowRows] = await db.execute(
    `SELECT
       wa.id,
       wa.record_id  AS expenditure_id,
       wa.stage,
       wa.decision   AS status,
       wa.feedback   AS comment,
       wa.decided_at AS created_at,
       wa.actor_email,
       wa.actor_role,
       COALESCE(
         NULLIF(TRIM(CONCAT(
           COALESCE(emp.title,''),' ',
           COALESCE(emp.first_name,''),' ',
           COALESCE(emp.last_name,'')
         )),''),
         u.name
       ) AS actor_name
     FROM workflow_actions wa
     LEFT JOIN users u ON u.id = wa.actor_user_id
     LEFT JOIN master_employees emp
       ON emp.email COLLATE utf8mb4_unicode_ci = wa.actor_email COLLATE utf8mb4_unicode_ci
     WHERE wa.module_key = 'expenditure' AND wa.record_id = ?
     ORDER BY wa.decided_at ASC, wa.id ASC`,
    [expenditureId],
  );

  let editRows = [];
  try {
    const [rows] = await db.execute(
      `SELECT id, expenditure_request_id AS expenditure_id,
              'updated' AS status, summary AS comment,
              created_at, edited_by_email AS actor_email, edited_by_role AS actor_role
         FROM expenditure_request_edits
        WHERE expenditure_request_id = ?
        ORDER BY created_at ASC, id ASC`,
      [expenditureId],
    );
    editRows = rows;
  } catch (err) {
    if (err?.code !== 'ER_NO_SUCH_TABLE') throw err;
  }

  return [...workflowRows, ...editRows].sort((a, b) => {
    const ta = new Date(a.decided_at || a.created_at || 0).getTime();
    const tb = new Date(b.decided_at || b.created_at || 0).getTime();
    return ta !== tb ? ta - tb : (Number(a.id) || 0) - (Number(b.id) || 0);
  });
}
