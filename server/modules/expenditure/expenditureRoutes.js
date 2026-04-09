/**
 * expenditureRoutes.js
 *
 * Express router for the Expenditure (Advance) module.
 * All routes require authentication via authMiddleware.
 * Mirrors the structure of budgetRoutes.js and financeRoutes.js.
 */

import express from 'express';
import expenditureController from './expenditureController.js';
import * as expenditureModel from './expenditureModel.js';
import { authMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

// ─── Delete guard ─────────────────────────────────────────────────────────────
// Allow: record owner OR super-admin.
// Mirrors the financeRoutes canDeleteFinanceRequest pattern.

const canDelete = async (req, res, next) => {
  try {
    if (Boolean(req.user?.is_super_admin || req.user?.isSuperAdmin)) return next();

    const id     = Number.parseInt(req.params.id, 10);
    const userId = Number.parseInt(req.user?.id, 10);

    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(userId) || userId <= 0) {
      return next();
    }

    const owner = await expenditureModel.getExpenditureOwner(id);
    if (!owner) return next(); // 404 handled inside the controller

    if (Number.parseInt(owner.created_by, 10) === userId) return next();

    return res.status(403).json({ status: 'error', message: 'Insufficient permissions' });
  } catch {
    return res.status(500).json({ status: 'error', message: 'Failed to validate permissions' });
  }
};

// ─── Apply auth to every route ────────────────────────────────────────────────

router.use(authMiddleware);

// ─── Applicant auto-fill ──────────────────────────────────────────────────────

/**
 * GET /expenditure/me
 * Returns logged-in user's employee profile for auto-filling the form.
 * Response: { employee_id, erp_id, name, designation, department, email, mobile }
 */
router.get('/me', expenditureController.getCurrentEmployeeInfo);
router.get('/search-applicant', expenditureController.searchApplicant);
router.post('/', expenditureController.createExpenditureRequest);

// ─── Approved budgets ─────────────────────────────────────────────────────────

/**
 * GET /expenditure/budget/approved
 * Returns approved budget lines for the logged-in user with remaining balances.
 * Each item: { budgetLineId, head, subHead, totalAmount, usedAmount, remainingAmount }
 *
 * Query: head?, sub_head?
 */
router.get('/budget/approved', expenditureController.getApprovedBudgets);

// ─── Pre-advance summary ──────────────────────────────────────────────────────

/**
 * GET /expenditure/advance-summary
 * Returns how much the user has previously advanced.
 * First-time → preAdvance = 0. Subsequent → total of approved advances.
 *
 * Query: budget_line_id? (scope to a specific line)
 * Response: { preAdvance: number, count: number }
 */
router.get('/advance-summary', expenditureController.getAdvanceSummary);

// ─── Payee master ─────────────────────────────────────────────────────────────

/**
 * GET /expenditure/payees
 * List saved payees (for auto-suggest / select existing payee).
 * Query: search?, limit?, offset?
 */
router.get('/payees', expenditureController.listPayees);

/**
 * POST /expenditure/payees
 * Add a new payee to the master (or update if account_no+ifsc already exists).
 * Body: { payee_name*, account_no*, ifsc*, bank_name*, branch_name*,
 *         account_name?, account_type?, pan_number?, gstin?, tds_details? }
 */
router.post('/payees', expenditureController.createPayee);

/**
 * GET /expenditure/payees/:id
 * Fetch a single payee to auto-fill payment details in the form.
 */
router.get('/payees/:id', expenditureController.getPayee);

// ─── Advance submission ───────────────────────────────────────────────────────

/**
 * POST /expenditure/advance
 * Submit a new advance request.
 *
 * Body:
 *   budget_line_id*   – from GET /expenditure/budget/approved
 *   amount*           – requested advance (must ≤ remainingAmount)
 *   purpose*          – short description
 *   payee_id          – existing payee id          ┐ one of
 *   payment_details   – { account_no, ifsc, ... }  ┘ these is required
 *   request_date?, description?, employee_id?,
 *   beneficiary_type?, beneficiary_value?,
 *   payment_debit_account?, payment_mode?
 *
 * On success → budget.usedAmount is incremented atomically.
 */
router.post('/advance', expenditureController.createAdvance);

// ─── List & Detail ────────────────────────────────────────────────────────────

/**
 * GET /expenditure
 * Paginated list of expenditure requests.
 * Query: mine?, status?, budget_line_id?, request_type?, page?, limit?
 */
router.get('/', expenditureController.listExpenditures);

/**
 * GET /expenditure/:id
 * Single expenditure request with joined applicant and payee details.
 */
router.get('/:id', expenditureController.getExpenditure);

// ─── Update ───────────────────────────────────────────────────────────────────

/**
 * PUT /expenditure/:id
 * Update payment tracking or status fields.
 * Allowed: description, purpose, payment_debit_account, payment_mode,
 *          payment_ref_no, payment_date, payment_status, overall_status
 * Budget amounts are immutable after creation.
 */
router.put('/:id', expenditureController.updateExpenditure);

// ─── Delete ───────────────────────────────────────────────────────────────────

/**
 * DELETE /expenditure/:id
 * Delete a pending request and release the reserved budget balance.
 * Only the owner or a super-admin may delete.
 * Only 'pending' requests can be deleted.
 */
router.delete('/:id', canDelete, expenditureController.deleteExpenditure);

// ─── Timeline ─────────────────────────────────────────────────────────────────

/**
 * GET /expenditure/:id/timeline
 * Merged chronological list of workflow actions and edit events.
 */
router.get('/:id/timeline', expenditureController.getTimeline);

export default router;
