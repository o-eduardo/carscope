import { useState } from 'react';
import { Plus, Pencil, Trash2, Check, X, Info } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency } from '../utils/formatters';
import { calcDespesasFixasTotais } from '../utils/calculations';

const CATEGORIES = [
  'Aluguel',
  'Internet',
  'Alimentação',
  'Academia',
  'Streaming',
  'Cartão de Crédito',
  'Transporte',
  'Saúde',
  'Educação',
  'Outros',
];

const EMPTY_FORM = { nome: '', categoria: CATEGORIES[0], valor: '' };

export default function ExpenseManager() {
  const { expenses, addExpense, updateExpense, removeExpense } = useApp();
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);

  const legacyInvestimentos = expenses.filter((e) => e.categoria === 'Investimentos');
  const legacyTotal = legacyInvestimentos.reduce((sum, e) => sum + (Number(e.valor) || 0), 0);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!form.nome.trim() || !form.valor) return;
    addExpense({ ...form, valor: Number(form.valor) });
    setForm(EMPTY_FORM);
  };

  const startEdit = (expense) => {
    setEditingId(expense.id);
    setEditForm({ nome: expense.nome, categoria: expense.categoria, valor: expense.valor });
  };

  const confirmEdit = (id) => {
    updateExpense(id, { ...editForm, valor: Number(editForm.valor) });
    setEditingId(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const total = calcDespesasFixasTotais(expenses);

  return (
    <div className="card">
      <h2 className="text-lg font-semibold mb-4 text-zinc-900 dark:text-zinc-50">
        Despesas Fixas Mensais
      </h2>

      {legacyInvestimentos.length > 0 && (
        <div className="mb-4 p-3 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-800/30 rounded-lg flex gap-2 text-sm text-violet-800 dark:text-violet-300">
          <Info size={16} className="shrink-0 mt-0.5" />
          <p>
            Você tem {legacyInvestimentos.length} despesa(s) na categoria &quot;Investimentos&quot; ({formatCurrency(legacyTotal)}).
            {' '}Mova esse valor para o campo <strong>Aporte de Investimento</strong> acima e remova ou recategorize essas despesas.
          </p>
        </div>
      )}

      {/* Add form */}
      <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-[minmax(220px,2fr)_minmax(150px,1fr)_minmax(130px,1fr)_auto] gap-3 mb-4 items-end">
        <div>
          <label className="input-label">Nome da despesa</label>
          <input
            type="text"
            className="input-field"
            placeholder="Ex: Aluguel, internet, academia"
            value={form.nome}
            onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
          />
        </div>
        <div>
          <label className="input-label">Categoria</label>
          <select
            className="select-field"
            value={form.categoria}
            onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value }))}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="input-label">Valor (R$)</label>
          <input
            type="number"
            className="input-field"
            placeholder="0,00"
            value={form.valor}
            onChange={(e) => setForm((f) => ({ ...f, valor: e.target.value }))}
            min="0"
            step="0.01"
          />
        </div>
        <button type="submit" className="btn-primary flex items-center justify-center gap-1.5 md:self-end" disabled={!form.nome.trim() || !form.valor}>
          <Plus size={16} />
          <span>Adicionar</span>
        </button>
      </form>

      {/* Expense list */}
      {expenses.length === 0 ? (
        <div className="text-center py-8 text-zinc-400 dark:text-zinc-600 text-sm">
          Nenhuma despesa cadastrada. Adicione suas despesas fixas acima.
        </div>
      ) : (
        <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-zinc-50 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-2.5 font-medium">Nome da despesa</th>
                <th className="text-left px-4 py-2.5 font-medium">Categoria</th>
                <th className="text-right px-4 py-2.5 font-medium">Valor</th>
                <th className="text-right px-4 py-2.5 font-medium w-24">Ações</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((exp) => (
                <tr
                  key={exp.id}
                  className="border-t border-zinc-100 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
                >
                  {editingId === exp.id ? (
                    <>
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          className="input-field"
                          value={editForm.nome}
                          onChange={(e) => setEditForm((f) => ({ ...f, nome: e.target.value }))}
                        />
                      </td>
                      <td className="px-4 py-2">
                        <select
                          className="select-field"
                          value={editForm.categoria}
                          onChange={(e) => setEditForm((f) => ({ ...f, categoria: e.target.value }))}
                        >
                          {[...CATEGORIES, ...(editForm.categoria === 'Investimentos' ? ['Investimentos'] : [])].map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="number"
                          className="input-field text-right"
                          value={editForm.valor}
                          onChange={(e) => setEditForm((f) => ({ ...f, valor: e.target.value }))}
                          min="0"
                          step="0.01"
                        />
                      </td>
                      <td className="px-4 py-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => confirmEdit(exp.id)} className="btn-icon text-emerald-500" title="Confirmar">
                            <Check size={16} />
                          </button>
                          <button onClick={cancelEdit} className="btn-icon text-zinc-400" title="Cancelar">
                            <X size={16} />
                          </button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-2.5 text-zinc-900 dark:text-zinc-100 font-medium">{exp.nome}</td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-xs ${
                          exp.categoria === 'Investimentos'
                            ? 'bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                        }`}>
                          {exp.categoria}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-zinc-700 dark:text-zinc-300">
                        {formatCurrency(exp.valor)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => startEdit(exp)} className="btn-icon" title="Editar">
                            <Pencil size={14} />
                          </button>
                          <button onClick={() => removeExpense(exp.id)} className="btn-icon text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20" title="Remover">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {/* Footer total */}
          <div className="flex items-center justify-between px-4 py-3 bg-zinc-50 dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Total ({expenses.length} despesas)
            </span>
            <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
              {formatCurrency(total)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
