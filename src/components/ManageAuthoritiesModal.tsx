import React, { useState, useEffect } from 'react';
import {
  X,
  UserCog,
  Plus,
  Pencil,
  Trash2,
  Check,
  Building2,
  ShieldCheck,
} from 'lucide-react';
import { AuthorityEntry } from '../types';

type AuthoritiesTab = 'crsc' | 'oficial';

interface ManageAuthoritiesModalProps {
  isOpen: boolean;
  onClose: () => void;
  crscList: AuthorityEntry[];
  oficialList: AuthorityEntry[];
  onSaveLists: (nextCrsc: AuthorityEntry[], nextOficial: AuthorityEntry[]) => void;
}

export const ManageAuthoritiesModal: React.FC<ManageAuthoritiesModalProps> = ({
  isOpen,
  onClose,
  crscList,
  oficialList,
  onSaveLists,
}) => {
  const [activeTab, setActiveTab] = useState<AuthoritiesTab>('crsc');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setEditingId(null);
    setNewName('');
    setNewRole('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentList = activeTab === 'crsc' ? crscList : oficialList;

  const commitListUpdate = (updated: AuthorityEntry[]) => {
    if (activeTab === 'crsc') {
      onSaveLists(updated, oficialList);
    } else {
      onSaveLists(crscList, updated);
    }
  };

  const handleAddAuthority = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    const cleanRole = newRole.trim();

    if (!cleanRole && !cleanName) {
      setFormError('Informe pelo menos o Cargo / Instituição ou o Nome da autoridade.');
      return;
    }

    const newItem: AuthorityEntry = {
      id: `${activeTab}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName || '[Nome a preencher]',
      role: cleanRole || 'Autoridade / Convidado',
    };

    commitListUpdate([...currentList, newItem]);
    setNewName('');
    setNewRole('');
    setFormError(null);
  };

  const handleStartEdit = (item: AuthorityEntry) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditRole(item.role);
    setFormError(null);
  };

  const handleSaveEdit = (id: string) => {
    const cleanName = editName.trim();
    const cleanRole = editRole.trim();
    if (!cleanName && !cleanRole) {
      setFormError('Nome e Cargo não podem ficar ambos vazios.');
      return;
    }

    const updated = currentList.map((item) =>
      item.id === id
        ? {
            ...item,
            name: cleanName || '[Nome a preencher]',
            role: cleanRole || 'Autoridade / Convidado',
          }
        : item
    );
    commitListUpdate(updated);
    setEditingId(null);
    setFormError(null);
  };

  const handleRemoveItem = (id: string) => {
    if (editingId === id) {
      setEditingId(null);
    }
    commitListUpdate(currentList.filter((item) => item.id !== id));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-[#E7E5E4] w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manage-authorities-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E7E5E4] flex items-center justify-between gap-3 bg-[#F8F7F6]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#4C1D24]/10 text-[#4C1D24] flex items-center justify-center shrink-0">
              <UserCog className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h3
                id="manage-authorities-modal-title"
                className="text-sm font-semibold text-[#1C1917] truncate"
              >
                Gerenciar Quadro de Autoridades
              </h3>
              <p className="text-[11px] text-[#57534E] truncate">
                Adicione, edite ou remova autoridades para inserção rápida nos roteiros de cerimonial.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-white border border-transparent hover:border-[#E7E5E4] cursor-pointer"
            aria-label="Fechar modal"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 border-b border-[#E7E5E4] bg-[#F8F7F6]/60 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('crsc');
              setEditingId(null);
              setFormError(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs border-b-2 transition-colors cursor-pointer rounded-t-md ${
              activeTab === 'crsc'
                ? 'border-[#4C1D24] bg-white text-[#4C1D24] font-semibold'
                : 'border-transparent text-[#57534E] hover:text-[#1C1917] font-medium'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span>Quadro CRSC</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F8F7F6] border border-[#E7E5E4] text-[#57534E]">
              {crscList.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('oficial');
              setEditingId(null);
              setFormError(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs border-b-2 transition-colors cursor-pointer rounded-t-md ${
              activeTab === 'oficial'
                ? 'border-[#4C1D24] bg-white text-[#4C1D24] font-semibold'
                : 'border-transparent text-[#57534E] hover:text-[#1C1917] font-medium'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span>Relação Oficial</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F8F7F6] border border-[#E7E5E4] text-[#57534E]">
              {oficialList.length}
            </span>
          </button>
        </div>

        {/* Add Form */}
        <form
          onSubmit={handleAddAuthority}
          className="px-5 py-3.5 border-b border-[#E7E5E4] bg-white space-y-2.5"
        >
          <div className="text-xs font-semibold text-[#1C1917]">
            {activeTab === 'crsc'
              ? 'Adicionar ao Quadro de Autoridades da CRSC'
              : 'Adicionar à Relação Oficial de Autoridades'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nome completo (opcional)"
              className="sm:col-span-5 px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6] border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            />
            <input
              type="text"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              placeholder="Cargo / Instituição (ex: Diretor Técnico)"
              className="sm:col-span-5 px-3 py-2 text-xs text-[#1C1917] bg-[#F8F7F6] border border-[#E7E5E4] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#854D0E]"
            />
            <button
              type="submit"
              className="sm:col-span-2 px-3 py-2 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              <span>Adicionar</span>
            </button>
          </div>
          {formError && <p className="text-[11px] font-medium text-[#991B1B]">{formError}</p>}
        </form>

        {/* Authority List */}
        <div className="flex-1 overflow-y-auto p-5 bg-[#F8F7F6]/40 space-y-2">
          {currentList.length === 0 ? (
            <div className="p-6 text-center rounded-lg border border-dashed border-[#E7E5E4] bg-white text-xs text-[#57534E]">
              Nenhuma autoridade cadastrada nesta lista. Utilize o formulário acima para incluir.
            </div>
          ) : (
            currentList.map((item) => {
              const isEditing = editingId === item.id;
              const isPlaceholderName =
                !item.name.trim() || item.name.trim().startsWith('[Nome');

              return (
                <div
                  key={item.id}
                  className="p-3 rounded-lg border border-[#E7E5E4] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  {isEditing ? (
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Nome completo"
                        className="px-2.5 py-1.5 text-xs text-[#1C1917] bg-[#F8F7F6] border border-[#854D0E] rounded-md focus:outline-none"
                      />
                      <input
                        type="text"
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                        placeholder="Cargo / Instituição"
                        className="px-2.5 py-1.5 text-xs text-[#1C1917] bg-[#F8F7F6] border border-[#854D0E] rounded-md focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-xs font-semibold truncate ${
                          isPlaceholderName ? 'text-[#854D0E]' : 'text-[#1C1917]'
                        }`}
                      >
                        {item.name || '[Nome a preencher]'}
                      </div>
                      <div className="text-[11px] text-[#57534E] truncate mt-0.5">
                        {item.role}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(item.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white cursor-pointer"
                        >
                          <Check className="w-3 h-3" strokeWidth={2.25} />
                          <span>Salvar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-white hover:bg-[#F8F7F6] text-[#57534E] border border-[#E7E5E4] cursor-pointer"
                        >
                          <span>Cancelar</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(item)}
                          className="p-1.5 rounded-md text-[#57534E] hover:text-[#4C1D24] hover:bg-[#F8F7F6] border border-transparent hover:border-[#E7E5E4] cursor-pointer"
                          title="Editar autoridade"
                          aria-label={`Editar ${item.role}`}
                        >
                          <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="p-1.5 rounded-md text-[#57534E] hover:text-[#991B1B] hover:bg-red-50 border border-transparent hover:border-red-200 cursor-pointer"
                          title="Remover autoridade"
                          aria-label={`Remover ${item.role}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#E7E5E4] bg-white flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-[#57534E]">
            Salvo automaticamente no cache local e na aba Configuracoes do Google Sheets.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#4C1D24] hover:bg-[#632630] text-white cursor-pointer"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
