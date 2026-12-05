import { ExpenseCategory } from '@/models/ExpenseModel'

export const expenseCategoryChip: Record<ExpenseCategory, { label: string; color: string }> = {
  [ExpenseCategory.MAINTENANCE]: { label: 'Mantenimiento', color: '#F59E0B' },
  [ExpenseCategory.UTILITIES]: { label: 'Servicios', color: '#3B82F6' },
  [ExpenseCategory.CLEANING]: { label: 'Limpieza', color: '#10B981' },
  [ExpenseCategory.TAXES]: { label: 'Impuestos', color: '#EF4444' },
  [ExpenseCategory.SUPPLIES]: { label: 'Suministros', color: '#8B5CF6' },
  [ExpenseCategory.OTHER]: { label: 'Otros', color: '#6B7280' },
}
