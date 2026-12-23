import pool from '../config/db.js';
import { createAuditLog } from '../models/audit.model.js';
import {
  createBudgetRecord,
  findBudgetById,
  findDuplicateBudget,
  getActualRecordedExpenses,
  getBudgetsWithActuals,
  listBudgets,
  updateBudgetRecord,
} from '../models/budget.model.js';
import { findCategoryById } from '../models/expense.model.js';
import { ApiError } from '../utils/ApiError.js';
import { invalidateCacheByPrefix } from '../utils/memoryCache.js';

function calculateUtilizationMetrics(allocatedAmount, actualRecordedExpenses) {
  const allocated = Number(Number(allocatedAmount).toFixed(2));
  const actual = Number(Number(actualRecordedExpenses).toFixed(2));
  const remainingBudget = Number((allocated - actual).toFixed(2));
  const utilizationPercentage =
    allocated > 0 ? Number(((actual / allocated) * 100).toFixed(2)) : 0;

  return {
    allocatedAmount: allocated,
    actualRecordedExpenses: actual,
    remainingBudget,
    utilizationPercentage,
  };
}

function formatBudget(row) {
  return {
    id: row.id,
    financialYear: row.financial_year,
    categoryId: row.category_id,
    categoryName: row.category_name,
    isAnnualBudget: row.category_id === null,
    allocatedAmount: Number(row.allocated_amount),
    createdBy: row.created_by,
    createdByName: row.created_by_name,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createBudget(payload, actor) {
  const financialYear = payload.financialYear.trim();
  const categoryId = payload.categoryId ? Number(payload.categoryId) : null;
  const allocatedAmount = Number(Number(payload.allocatedAmount).toFixed(2));
  const notes = payload.notes ? payload.notes.trim() : null;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    if (categoryId !== null) {
      const category = await findCategoryById(categoryId, connection);
      if (!category || !category.is_active) {
        throw new ApiError(404, 'Expense category not found or inactive');
      }
    }

    const duplicate = await findDuplicateBudget(financialYear, categoryId, null, connection);
    if (duplicate) {
      const label = categoryId === null ? 'Annual overall budget' : `Category ${categoryId} budget`;
      throw new ApiError(409, `${label} for financial year ${financialYear} already exists`);
    }

    const id = await createBudgetRecord(
      { financialYear, categoryId, allocatedAmount, createdBy: actor.id, notes },
      connection
    );

    await createAuditLog(
      {
        userId: actor.id,
        action: 'BUDGET_CREATED',
        entityType: 'budgets',
        entityId: id,
        newValues: { financialYear, categoryId, allocatedAmount },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    invalidateCacheByPrefix('dashboard:');
    const created = await findBudgetById(id);
    return formatBudget(created);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function getBudgets(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;
  const categoryId = query.categoryId ? Number(query.categoryId) : null;

  const { rows, total } = await listBudgets({ page, limit, financialYear, categoryId });

  return {
    budgets: rows.map(formatBudget),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getBudgetById(id) {
  const budget = await findBudgetById(id);
  if (!budget) {
    throw new ApiError(404, 'Budget not found');
  }
  return formatBudget(budget);
}

export async function updateBudget(id, payload, actor) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const existing = await findBudgetById(id, connection, true);
    if (!existing) {
      throw new ApiError(404, 'Budget not found');
    }

    const nextAllocated =
      payload.allocatedAmount !== undefined
        ? Number(Number(payload.allocatedAmount).toFixed(2))
        : Number(existing.allocated_amount);
    const nextNotes =
      payload.notes !== undefined
        ? (payload.notes ? payload.notes.trim() : null)
        : existing.notes;

    await updateBudgetRecord(id, { allocatedAmount: nextAllocated, notes: nextNotes }, connection);

    await createAuditLog(
      {
        userId: actor.id,
        action: 'BUDGET_UPDATED',
        entityType: 'budgets',
        entityId: id,
        oldValues: { allocatedAmount: Number(existing.allocated_amount), notes: existing.notes },
        newValues: { allocatedAmount: nextAllocated, notes: nextNotes },
        ipAddress: actor.ipAddress,
      },
      connection
    );

    await connection.commit();
    invalidateCacheByPrefix('dashboard:');
    const updated = await findBudgetById(id);
    return formatBudget(updated);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function getBudgetUtilization(id) {
  const budget = await findBudgetById(id);
  if (!budget) {
    throw new ApiError(404, 'Budget not found');
  }

  const actualSpent = await getActualRecordedExpenses(budget.financial_year, budget.category_id);
  const metrics = calculateUtilizationMetrics(budget.allocated_amount, actualSpent);

  return {
    budget: formatBudget(budget),
    ...metrics,
  };
}

export async function getBudgetSummary(query) {
  const financialYear =
    typeof query.financialYear === 'string' && query.financialYear.trim() !== ''
      ? query.financialYear.trim()
      : null;

  const rows = await getBudgetsWithActuals(financialYear);

  const annualBudgets = [];
  const categoryBudgets = [];

  for (const row of rows) {
    const metrics = calculateUtilizationMetrics(row.allocated_amount, row.actual_recorded_expenses);
    const entry = {
      id: row.id,
      financialYear: row.financial_year,
      categoryId: row.category_id,
      categoryName: row.category_name,
      notes: row.notes,
      ...metrics,
    };

    if (row.category_id === null) {
      annualBudgets.push(entry);
    } else {
      categoryBudgets.push(entry);
    }
  }

  const totalCategoryAllocated = categoryBudgets.reduce((sum, b) => sum + b.allocatedAmount, 0);
  const totalCategorySpent = categoryBudgets.reduce((sum, b) => sum + b.actualRecordedExpenses, 0);

  return {
    filters: { financialYear },
    annualBudgets,
    categoryBudgets,
    categoryTotals: calculateUtilizationMetrics(totalCategoryAllocated, totalCategorySpent),
  };
}
