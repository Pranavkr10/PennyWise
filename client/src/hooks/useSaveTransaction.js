import { useCallback } from 'react';
import toast from 'react-hot-toast';
import { transactionsApi } from '../api/transactions.api';
import { budgetWarningText } from '../components/BudgetWarningBanner';

/**
 * Creates or updates a transaction and surfaces the server's budget alert
 * as a long-lived toast. Resolves with the budget warning (or null).
 */
export function useSaveTransaction() {
  return useCallback(async (body, id) => {
    const result = id ? await transactionsApi.update(id, body) : await transactionsApi.create(body);
    toast.success(id ? 'Transaction updated' : 'Transaction added');
    if (result.budgetWarning?.exceeded) {
      toast.error(budgetWarningText(result.budgetWarning), { duration: 7000, id: 'budget-warning' });
    }
    return result.budgetWarning || null;
  }, []);
}
