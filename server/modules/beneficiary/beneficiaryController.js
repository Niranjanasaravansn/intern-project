import beneficiaryModel from './beneficiaryModel.js';
import { normalizeText } from '../shared/budget/budgetUtils.js';

const toPositiveInt = (value) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const handleError = (res, error, fallbackMessage) => {
  console.error(fallbackMessage, error);
  return res.status(500).json({
    status: 'error',
    message: error.message || fallbackMessage,
  });
};

const beneficiaryController = {
  async getBeneficiaryTypes(req, res) {
    try {
      const types = await beneficiaryModel.getBeneficiaryTypes();
      return res.status(200).json({
        status: 'success',
        data: types,
      });
    } catch (error) {
      return handleError(res, error, 'Error in getBeneficiaryTypes');
    }
  },

  async getEntityTypes(req, res) {
    try {
      const types = await beneficiaryModel.getEntityBeneficiaryTypes();
      return res.status(200).json({
        status: 'success',
        data: types,
      });
    } catch (error) {
      return handleError(res, error, 'Error in getEntityTypes');
    }
  },

  async getOrgUnits(req, res) {
    try {
      const units = await beneficiaryModel.getAllOrgUnits();
      const grouped = units.reduce((acc, unit) => {
        const key = unit.type_code;
        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(unit);
        return acc;
      }, {});

      return res.status(200).json({
        status: 'success',
        data: {
          all: units,
          grouped,
        },
        count: units.length,
      });
    } catch (error) {
      return handleError(res, error, 'Error in getAllOrgUnits');
    }
  },

  async getOrgUnitsByType(req, res) {
    try {
      const type = req.params.type;
      const units = await beneficiaryModel.getOrgUnitsByType(type);
      return res.status(200).json({
        status: 'success',
        data: units,
        count: units.length,
      });
    } catch (error) {
      return handleError(res, error, 'Error in getOrgUnitsByType');
    }
  },

  async searchApplicant(req, res) {
    try {
      const query = normalizeText(req.query?.q || '');
      const type = normalizeText(req.query?.type || '');
      const rows = await beneficiaryModel.searchApplicant(query, type);

      return res.status(200).json({
        status: 'success',
        data: rows,
      });
    } catch (error) {
      return handleError(res, error, 'Error in searchApplicant');
    }
  },

  async searchBeneficiaries(req, res) {
    try {
      const query = normalizeText(req.query?.q || '');
      const type = normalizeText(req.query?.type || '');
      const rows = await beneficiaryModel.searchBeneficiaryProfiles(query, type);
      return res.status(200).json({
        status: 'success',
        data: rows,
      });
    } catch (error) {
      return handleError(res, error, 'Error in searchBeneficiaries');
    }
  },

  async getCurrentEmployeeInfo(req, res) {
    try {
      const userEmail = normalizeText(req.user?.email || '');

      if (!userEmail) {
        return res.status(400).json({
          status: 'error',
          message: 'User email not found',
        });
      }

      const employee = await beneficiaryModel.getEmployeeByEmail(userEmail);

      if (!employee) {
        return res.status(200).json({
          status: 'success',
          data: {
            name: req.user?.name || '',
            email: userEmail,
            employee_id: null,
          },
        });
      }

      return res.status(200).json({
        status: 'success',
        data: employee,
      });
    } catch (error) {
      return handleError(res, error, 'Error in getCurrentEmployeeInfo');
    }
  },

  async listBeneficiaries(req, res) {
    try {
      const page = toPositiveInt(req.query?.page) || 1;
      const limit = toPositiveInt(req.query?.limit) || 50;
      const type = normalizeText(req.query?.beneficiary_type || req.query?.type || '');
      const query = normalizeText(req.query?.q || '');
      const filters = {
        q: query,
        beneficiary_type: type,
        page,
        limit,
      };

      const result = await beneficiaryModel.listBeneficiaryProfiles(filters);

      return res.status(200).json({
        status: 'success',
        data: result.items,
        pagination: {
          total: result.total,
          page: result.page,
          limit: result.limit,
        },
      });
    } catch (error) {
      return handleError(res, error, 'Error in listBeneficiaries');
    }
  },

  async getBeneficiaryProfile(req, res) {
    try {
      const profileId = toPositiveInt(req.params.id);
      if (!profileId) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid beneficiary profile ID',
        });
      }

      const profile = await beneficiaryModel.getBeneficiaryProfileById(profileId);
      if (!profile) {
        return res.status(404).json({
          status: 'error',
          message: 'Beneficiary profile not found',
        });
      }

      return res.status(200).json({
        status: 'success',
        data: profile,
      });
    } catch (error) {
      return handleError(res, error, 'Error in getBeneficiaryProfile');
    }
  },

  async createBeneficiaryProfile(req, res) {
    try {
      const userId = toPositiveInt(req.user?.id);
      if (!userId) {
        return res.status(401).json({
          status: 'error',
          message: 'Invalid user context',
        });
      }

      const profileId = await beneficiaryModel.createBeneficiaryProfile(req.body || {}, userId);

      return res.status(201).json({
        status: 'success',
        message: 'Beneficiary profile created successfully',
        data: { id: profileId },
      });
    } catch (error) {
      return handleError(res, error, 'Error in createBeneficiaryProfile');
    }
  },

  async updateBeneficiaryProfile(req, res) {
    try {
      const profileId = toPositiveInt(req.params.id);
      const userId = toPositiveInt(req.user?.id);

      if (!profileId) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid beneficiary profile ID',
        });
      }

      if (!userId) {
        return res.status(401).json({
          status: 'error',
          message: 'Invalid user context',
        });
      }

      const result = await beneficiaryModel.updateBeneficiaryProfile(profileId, req.body || {}, userId);

      if (result.affectedRows > 0) {
        return res.status(200).json({
          status: 'success',
          message: 'Beneficiary profile updated successfully',
        });
      }

      return res.status(404).json({
        status: 'error',
        message: 'Beneficiary profile not found or no changes applied',
      });
    } catch (error) {
      return handleError(res, error, 'Error in updateBeneficiaryProfile');
    }
  },

  async deleteBeneficiaryProfile(req, res) {
    try {
      const profileId = toPositiveInt(req.params.id);
      const userId = toPositiveInt(req.user?.id);

      if (!profileId) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid beneficiary profile ID',
        });
      }

      if (!userId) {
        return res.status(401).json({
          status: 'error',
          message: 'Invalid user context',
        });
      }

      const result = await beneficiaryModel.deleteBeneficiaryProfile(profileId, userId);

      if (result.affectedRows > 0) {
        return res.status(200).json({
          status: 'success',
          message: 'Beneficiary profile deleted successfully',
        });
      }

      return res.status(404).json({
        status: 'error',
        message: 'Beneficiary profile not found',
      });
    } catch (error) {
      return handleError(res, error, 'Error in deleteBeneficiaryProfile');
    }
  },
};

export default beneficiaryController;
