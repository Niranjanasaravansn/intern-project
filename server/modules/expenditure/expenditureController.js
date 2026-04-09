/**
 * expenditureController.js
 *
 * HTTP layer for the Expenditure (Advance) module.
 * Mirrors the style of budgetController.js and financeController.js.
 */

import * as expenditureModel from './expenditureModel.js';

// ─── Utilities ────────────────────────────────────────────────────────────────

const normalizeText = (v) => String(v || '').trim();

const toPositiveInt = (v) => {
  const n = Number.parseInt(v, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
};

/** Build a lean actor object from the authenticated request. */
const resolveActor = (req) => ({
  id:          req.user?.id,
  email:       req.user?.email,
  role:        Array.isArray(req.user?.roles) ? req.user.roles[0] : null,
  isSuperAdmin: Boolean(req.user?.is_super_admin || req.user?.isSuperAdmin),
});

/** Send a structured error. */
const sendError = (res, status, message) =>
  res.status(status).json({ status: 'error', message });

/** Catch-all error handler — mirrors the pattern in financeController. */
const handleError = (res, err, fallback) => {
  console.error(fallback, err);
  return res.status(500).json({ status: 'error', message: err.message || fallback });
};

// ─── Controller ───────────────────────────────────────────────────────────────

const expenditureController = {

  // ── Applicant auto-fill ─────────────────────────────────────────────────────

  /**
   * GET /expenditure/me
   *
   * Returns the logged-in user's employee profile (name, department, role).
   * The frontend uses this to auto-fill the Applicant Details section.
   *
   * Response:
   *   { status, data: { employee_id, erp_id, name, designation, department, email, mobile } }
   */
  async getCurrentEmployeeInfo(req, res) {
    try {
      const userId = toPositiveInt(req.user?.id);
      if (!userId) return sendError(res, 401, 'Invalid user context');

      const employee = await expenditureModel.getCurrentEmployee(userId);
      if (!employee) return sendError(res, 404, 'Employee record not found for this user');

      return res.json({ status: 'success', data: employee });
    } catch (err) {
      return handleError(res, err, 'Error fetching current employee info');
    }
  },

  // ── Approved budgets ────────────────────────────────────────────────────────

  /**
   * GET /expenditure/budget/approved
   *
   * Returns all approved budget lines available to the logged-in user,
   * each containing head, subHead, totalAmount, usedAmount, remainingAmount.
   *
   * Query params (optional):
   *   head     – filter by budget head
   *   sub_head – filter by sub head
   *
   * Response:
   *   { status, data: [ { budgetLineId, head, subHead, totalAmount, usedAmount, remainingAmount, ... } ] }
   */
  async getApprovedBudgets(req, res) {
    try {
      const userId    = toPositiveInt(req.user?.id);
      const userEmail = normalizeText(req.user?.email);

      let budgets = await expenditureModel.getApprovedBudgets({ userId, userEmail });

      // Optional client-side filters
      const head    = normalizeText(req.query.head).toLowerCase();
      const subHead = normalizeText(req.query.sub_head).toLowerCase();
      if (head)    budgets = budgets.filter((b) => b.head.toLowerCase().includes(head));
      if (subHead) budgets = budgets.filter((b) => b.subHead.toLowerCase().includes(subHead));

      return res.json({ status: 'success', data: budgets });
    } catch (err) {
      return handleError(res, err, 'Error fetching approved budgets');
    }
  },

  // ── Pre-advance summary ─────────────────────────────────────────────────────

  /**
   * GET /expenditure/advance-summary
   *
   * Returns pre-advance amounts for the logged-in user.
   *   - First time on a budget line → preAdvance = 0
   *   - Subsequent → sum of all previously approved advances on that line
   *
   * Query params (optional):
   *   budget_line_id – scope to a specific budget line
   *
   * Response:
   *   { status, data: { preAdvance: number, count: number } }
   */
  async getAdvanceSummary(req, res) {
    try {
      const userId       = toPositiveInt(req.user?.id);
      const budgetLineId = toPositiveInt(req.query.budget_line_id);

      const summary = await expenditureModel.getAdvanceSummary({ userId, budgetLineId });
      return res.json({ status: 'success', data: summary });
    } catch (err) {
      return handleError(res, err, 'Error fetching advance summary');
    }
  },

  // ── Payee master ────────────────────────────────────────────────────────────

  /**
   * GET /expenditure/payees
   *
   * List saved payees. Used by the UI to auto-suggest when user types a name.
   *
   * Query params:
   *   search – partial match on payee_name, account_no, bank_name, ifsc
   *   limit  – max results (default 20, max 100)
   *   offset – pagination offset
   */
  async listPayees(req, res) {
    try {
      const { search = '', limit = 20, offset = 0 } = req.query;
      const payees = await expenditureModel.listPayees({
        search,
        limit:  Number(limit)  || 20,
        offset: Number(offset) || 0,
      });
      return res.json({ status: 'success', data: payees });
    } catch (err) {
      return handleError(res, err, 'Error listing payees');
    }
  },

  /**
   * GET /expenditure/payees/:id
   *
   * Fetch a single payee by id (used to auto-fill payment details when
   * the user selects an existing payee).
   */
  async getPayee(req, res) {
    try {
      const id = toPositiveInt(req.params.id);
      if (!id) return sendError(res, 400, 'Invalid payee ID');

      const payee = await expenditureModel.getPayeeById(id);
      if (!payee) return sendError(res, 404, 'Payee not found');

      return res.json({ status: 'success', data: payee });
    } catch (err) {
      return handleError(res, err, 'Error fetching payee');
    }
  },

  /**
   * POST /expenditure/payees
   *
   * Add a new payee to the master. If a payee with the same
   * account_no + ifsc already exists, it is updated and returned.
   *
   * Required body: { payee_name, account_no, ifsc, bank_name, branch_name }
   * Optional:      { account_name, account_type, pan_number, gstin, tds_details,
   *                  beneficiary_type }
   */
  async createPayee(req, res) {
    try {
      const userId = toPositiveInt(req.user?.id);
      const { payee_name, account_no, ifsc, bank_name, branch_name } = req.body || {};

      if (!payee_name || !account_no || !ifsc || !bank_name || !branch_name) {
        return sendError(res, 400,
          'payee_name, account_no, ifsc, bank_name and branch_name are required');
      }

      const payeeId = await expenditureModel.upsertPayee(req.body, userId);
      const payee   = await expenditureModel.getPayeeById(payeeId);

      return res.status(201).json({
        status:  'success',
        message: 'Payee saved successfully',
        data:    payee,
      });
    } catch (err) {
      return handleError(res, err, 'Error creating payee');
    }
  },

  // ── Expenditure (Advance) submission ────────────────────────────────────────

  /**
   * POST /expenditure/advance
   *
   * Submit a new advance request.
   *
   * Required body:
   *   budget_line_id  – id from GET /expenditure/budget/approved
   *   amount          – requested advance amount
   *   purpose         – short description of purpose
   *
   * One of:
   *   payee_id        – id of an existing payee
   *   payment_details – { payee_name, account_no, ifsc, bank_name, branch_name, ... }
   *                     (auto-saved to payee master)
   *
   * Optional:
   *   request_date, description, employee_id, beneficiary_type,
   *   beneficiary_value, budget_tag, payment_debit_account, payment_mode
   *
   * Response:
   *   { status, message, data: { expenditureId, requestRef } }
   */
  async createAdvance(req, res) {
    try {
      const userId = toPositiveInt(req.user?.id);
      if (!userId) return sendError(res, 401, 'Invalid user context');

      const data = req.body || {};

      // Required field validation
      if (!data.budget_line_id) {
        return sendError(res, 400, 'budget_line_id is required');
      }
      if (!data.amount || Number(data.amount) <= 0) {
        return sendError(res, 400, 'amount must be a positive number');
      }
      if (!data.purpose) {
        return sendError(res, 400, 'purpose is required');
      }
      if (!data.payee_id && !data.payment_details) {
        return sendError(res, 400,
          'Either payee_id (existing payee) or payment_details (new payee) is required');
      }
      if (data.payment_details) {
        const pd = data.payment_details;
        if (!pd.account_no || !pd.ifsc || !pd.bank_name) {
          return sendError(res, 400,
            'payment_details must include account_no, ifsc and bank_name');
        }
      }

      const result = await expenditureModel.createExpenditure(data, userId);

      return res.status(201).json({
        status:  'success',
        message: 'Advance request submitted successfully',
        data:    result,
      });
    } catch (err) {
      // Surface domain errors (budget insufficient, not approved, etc.) as 400
      if (
        err.message.includes('not found') ||
        err.message.includes('not yet approved') ||
        err.message.includes('exceeds') ||
        err.message.includes('required')
      ) {
        return sendError(res, 400, err.message);
      }
      return handleError(res, err, 'Error submitting advance request');
    }
  },

  async createExpenditureRequest(req, res) {
    try {
      const userId = toPositiveInt(req.user?.id);
      if (!userId) return sendError(res, 401, 'Invalid user context');

      const result = await expenditureModel.createExpenditureRequest(req.body, userId);

      return res.status(201).json({
        status:  'success',
        message: 'Expenditure request submitted successfully',
        data:    result,
      });
    } catch (err) {
      if (
        err.message.includes('not found') ||
        err.message.includes('not yet approved') ||
        err.message.includes('exceeds') ||
        err.message.includes('required') ||
        err.message.includes('Invalid request type')
      ) {
        return sendError(res, 400, err.message);
      }
      return handleError(res, err, 'Error submitting expenditure request');
    }
  },

  async searchApplicant(req, res) {
    try {
      const query = normalizeText(req.query?.q);
      const type = normalizeText(req.query?.type);
      const results = await expenditureModel.searchApplicant(query, type || null);
      return res.json({ status: 'success', data: results });
    } catch (err) {
      return handleError(res, err, 'Error searching applicant');
    }
  },

  // ── List & Detail ───────────────────────────────────────────────────────────

  /**
   * GET /expenditure
   *
   * List expenditure requests with optional filters.
   *
   * Query params:
   *   mine           – 'true' to show only own requests
   *   status         – pending | approved | rejected | ...
   *   budget_line_id – filter by budget line
   *   request_type   – ADVANCE | SETTLEMENT | EXPENDITURE
   *   page, limit    – pagination
   */
  async listExpenditures(req, res) {
    try {
      const userId = toPositiveInt(req.user?.id);
      const { mine, status, budget_line_id, request_type, page, limit } = req.query;

      const result = await expenditureModel.listExpenditures({
        userId,
        mine:         mine === 'true' || mine === '1',
        status:       normalizeText(status)       || null,
        budgetLineId: toPositiveInt(budget_line_id),
        requestType:  normalizeText(request_type) || null,
        page,
        limit,
      });

      return res.json({ status: 'success', ...result });
    } catch (err) {
      return handleError(res, err, 'Error listing expenditure requests');
    }
  },

  /**
   * GET /expenditure/:id
   *
   * Fetch a single expenditure request with applicant and payee details joined.
   */
  async getExpenditure(req, res) {
    try {
      const id = toPositiveInt(req.params.id);
      if (!id) return sendError(res, 400, 'Invalid expenditure ID');

      const record = await expenditureModel.getExpenditureById(id);
      if (!record) return sendError(res, 404, 'Expenditure request not found');

      // Access guard: owner or super-admin
      const userId = toPositiveInt(req.user?.id);
      const isOwner = userId && userId === toPositiveInt(record.created_by);
      const isSuperAdmin = Boolean(req.user?.is_super_admin || req.user?.isSuperAdmin);

      if (!isOwner && !isSuperAdmin) {
        return sendError(res, 403, 'Access denied');
      }

      return res.json({ status: 'success', data: record });
    } catch (err) {
      return handleError(res, err, 'Error fetching expenditure request');
    }
  },

  // ── Update ──────────────────────────────────────────────────────────────────

  /**
   * PUT /expenditure/:id
   *
   * Update payment tracking or status fields on a request.
   * Budget amounts are immutable after creation.
   *
   * Allowed body keys:
   *   description, purpose, payment_debit_account, payment_mode,
   *   payment_ref_no, payment_date, payment_status, overall_status
   */
  async updateExpenditure(req, res) {
    try {
      const id     = toPositiveInt(req.params.id);
      const userId = toPositiveInt(req.user?.id);
      if (!id) return sendError(res, 400, 'Invalid expenditure ID');

      const record = await expenditureModel.getExpenditureById(id);
      if (!record) return sendError(res, 404, 'Expenditure request not found');

      const isOwner      = userId && userId === toPositiveInt(record.created_by);
      const isSuperAdmin = Boolean(req.user?.is_super_admin || req.user?.isSuperAdmin);
      if (!isOwner && !isSuperAdmin) return sendError(res, 403, 'Access denied');

      const result = await expenditureModel.updateExpenditure(
        id, req.body || {}, resolveActor(req),
      );

      return res.json({
        status:  'success',
        message: 'Expenditure request updated',
        data:    { affectedRows: result.affectedRows },
      });
    } catch (err) {
      return handleError(res, err, 'Error updating expenditure request');
    }
  },

  // ── Delete ──────────────────────────────────────────────────────────────────

  /**
   * DELETE /expenditure/:id
   *
   * Delete a pending expenditure request and release the reserved budget.
   * Only the owner or a super-admin may delete.
   * Only 'pending' requests can be deleted.
   */
  async deleteExpenditure(req, res) {
    try {
      const id = toPositiveInt(req.params.id);
      if (!id) return sendError(res, 400, 'Invalid expenditure ID');

      const record = await expenditureModel.getExpenditureById(id);
      if (!record) return sendError(res, 404, 'Expenditure request not found');

      await expenditureModel.deleteExpenditure(id);
      return res.json({ status: 'success', message: 'Expenditure request deleted' });
    } catch (err) {
      if (err.message.includes('Only pending')) return sendError(res, 400, err.message);
      return handleError(res, err, 'Error deleting expenditure request');
    }
  },

  // ── Timeline ────────────────────────────────────────────────────────────────

  /**
   * GET /expenditure/:id/timeline
   *
   * Returns a merged chronological list of workflow actions and edit events
   * for an expenditure request.
   */
  async getTimeline(req, res) {
    try {
      const id = toPositiveInt(req.params.id);
      if (!id) return sendError(res, 400, 'Invalid expenditure ID');

      const exists = await expenditureModel.getExpenditureOwner(id);
      if (!exists) return sendError(res, 404, 'Expenditure request not found');

      const updates = await expenditureModel.getStatusUpdates(id);
      return res.json({ status: 'success', data: updates });
    } catch (err) {
      return handleError(res, err, 'Error fetching expenditure timeline');
    }
  },
};

export default expenditureController;
