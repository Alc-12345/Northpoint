import { canUseFinance } from '../utils/financeAccess';
import RequireAuth from './RequireAuth';

export default function FinanceAccess({ children }) {
  return (
    <RequireAuth>
      {canUseFinance() ? (
        children
      ) : (
        <div className="p-8 text-gray-800 dark:text-white" role="alert"><h1 className="text-xl font-semibold">Access denied</h1><p className="mt-2">Finance is available only to administrators.</p></div>
      )}
    </RequireAuth>
  );
}
