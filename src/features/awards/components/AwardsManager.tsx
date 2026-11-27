import React, { useState } from 'react';
import type { Category, Nominee } from '../types';
import { supabase } from '@/features/auth/lib/supabase';

const CATEGORY_LABELS = {
  title: 'Título',
  description: 'Descripción',
  icon: 'Icono',
  color: 'Color',
  tvBackground: 'Fondo de la TV',
} as const;

const NOMINEE_LABELS = {
  name: 'Nombre',
  creator: 'Creador',
  image: 'Imagen (URL)',
  description: 'Descripción',
} as const;

interface AwardsManagerProps {
  initialCategories: Category[];
}

async function adminFetch(action: string, payload: Record<string, any>) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/api/admin/awards', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session?.access_token ?? ''}`,
    },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

export const AwardsManager: React.FC<AwardsManagerProps> = ({ initialCategories }) => {
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [openCatId, setOpenCatId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3000); };

  const saveCategory = async (cat: Category) => {
    setSaving(true);
    const res = await adminFetch('upsert_category', {
      id: cat.id,
      icon: cat.icon,
      title: cat.title,
      description: cat.description,
      color: cat.color,
      tv_background: cat.tvBackground,
      display_order: initialCategories.findIndex(c => c.id === cat.id),
    });
    setSaving(false);
    if (res.ok) flash('✓ Categoría guardada');
    else flash(`✗ ${res.error}`);
  };

  const saveNominee = async (catId: string, nom: Nominee & { id?: string }, order: number) => {
    setSaving(true);
    const res = await adminFetch('upsert_nominee', {
      ...(nom.id ? { id: nom.id } : {}),
      category_id: catId,
      name: nom.name,
      creator: nom.creator ?? null,
      image: nom.image,
      description: nom.description,
      display_order: order,
    });
    setSaving(false);
    if (res.ok) flash('✓ Nominado guardado');
    else flash(`✗ ${res.error}`);
  };

  const deleteNominee = async (id: string, catId: string, nomName: string) => {
    if (!confirm(`¿Borrar nominado "${nomName}"?`)) return;
    setSaving(true);
    const res = await adminFetch('delete_nominee', { id });
    setSaving(false);
    if (res.ok) {
      setCategories(prev => prev.map(c =>
        c.id === catId ? { ...c, nominees: c.nominees.filter((n: any) => n.id !== id) } : c
      ));
      flash('✓ Nominado eliminado');
    } else flash(`✗ ${res.error}`);
  };

  return (
    <div className="flex flex-col gap-2">
      {msg && (
        <div
          role="status"
          className={`fixed right-6 top-6 z-50 rounded-lg border border-[#1f1f23] bg-[#111113] px-4 py-2 text-[13px] font-semibold ${msg.startsWith('✓') ? 'text-[#ececef]' : 'text-[#f87171]'}`}
        >
          {msg}
        </div>
      )}

      {saving && (
        <div className="fixed left-1/2 top-6 z-50 -translate-x-1/2 rounded-lg border border-[#1f1f23] bg-[#111113] px-4 py-2 text-[13px] text-[#a3a3ad]">
          Guardando…
        </div>
      )}

      {categories.map((cat) => {
        const open = openCatId === cat.id;
        return (
        <div key={cat.id} className="adm-card p-0">
          <button
            type="button"
            onClick={() => setOpenCatId(open ? null : cat.id)}
            aria-expanded={open}
            className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg bg-transparent px-[14px] py-3 text-left hover:bg-white/[0.03]"
          >
            <span className="flex min-w-0 items-baseline gap-3">
              <span className="truncate font-semibold text-[#ececef]">{cat.title}</span>
              <span className="adm-mono flex-none text-[#6e6e78]">{cat.id}</span>
            </span>
            <span className="flex-none text-xs text-[#a3a3ad]">{open ? 'Cerrar' : 'Editar'}</span>
          </button>

          {open && (
            <div className="flex flex-col gap-5 border-t border-[#1f1f23] px-[14px] py-4">
              {/* Editar campos de categoría */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {(['title', 'description', 'icon', 'color', 'tvBackground'] as const).map(field => (
                  <label key={field} className="flex flex-col gap-1">
                    <span className="adm-label">{CATEGORY_LABELS[field]}</span>
                    <input
                      className="adm-input"
                      defaultValue={(cat as any)[field] ?? ''}
                      onBlur={e => {
                        const updated = { ...cat, [field]: e.target.value };
                        setCategories(prev => prev.map(c => c.id === cat.id ? updated : c));
                      }}
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={() => saveCategory(cat)}
                className="adm-btn self-start"
              >
                Guardar categoría
              </button>

              {/* Nominados */}
              <div className="flex flex-col gap-2">
                <h3 className="text-[13px]">Nominados ({cat.nominees.length})</h3>
                {cat.nominees.map((nom: any, idx) => (
                  <div key={nom.id ?? nom.name} className="flex flex-col gap-2 rounded-lg border border-[#1f1f23] bg-[#0d0d0e] p-3">
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
                      {(['name', 'creator', 'image', 'description'] as const).map(f => (
                        <label key={f} className="flex flex-col gap-1">
                          <span className="adm-label">{NOMINEE_LABELS[f]}</span>
                          <input
                            className="adm-input"
                            defaultValue={(nom as any)[f] ?? ''}
                            onBlur={e => {
                              const updated = { ...nom, [f]: e.target.value };
                              setCategories(prev => prev.map(c =>
                                c.id === cat.id
                                  ? { ...c, nominees: c.nominees.map((n: any, i) => i === idx ? updated : n) }
                                  : c
                              ));
                            }}
                          />
                        </label>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => saveNominee(cat.id, nom, idx)}
                        className="adm-btn-ghost"
                      >
                        Guardar
                      </button>
                      {nom.id && (
                        <button
                          type="button"
                          onClick={() => deleteNominee(nom.id, cat.id, nom.name)}
                          className="adm-btn-danger"
                        >
                          Eliminar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        );
      })}
    </div>
  );
};
