import { useState } from 'react';
import { supabase } from '@/features/auth/lib/supabase';
import { Toggle } from '@/shared/ui/admin/Toggle';
import { optimisticToggle } from '@/shared/ui/admin/optimisticToggle';
import type { Vip, VipLink, VipLinkPlatform } from '../types';

async function authHeader(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token
    ? { 'Authorization': `Bearer ${session.access_token}` }
    : {};
}

const PLATFORMS: VipLinkPlatform[] = [
  'youtube', 'twitch', 'steam', 'instagram', 'tiktok',
  'twitter', 'kick', 'spotify', 'discord', 'custom',
];

const EMPTY_VIP: Omit<Vip, 'id' | 'links'> = {
  slug: '', name: '', aliases: [], role: '', origin: null, bio: null,
  favorite_games: [], music: null, color: '#dc2626', color_name: null,
  avatar: null, youtube_channel_id: null, user_id: null, discord_id: null,
  display_order: 99,
};

function TagInput({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  const [input, setInput] = useState('');

  const add = () => {
    const trimmed = input.trim();
    if (trimmed && !value.includes(trimmed)) {
      onChange([...value, trimmed]);
      setInput('');
    }
  };

  return (
    <div>
      <label className="adm-label mb-1 block">{label}</label>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {value.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 rounded-lg border border-[#1f1f23] bg-[#0a0a0b] px-2 py-0.5 text-xs text-[#ececef]">
            {tag}
            <button onClick={() => onChange(value.filter((t) => t !== tag))} className="cursor-pointer text-[#6e6e78] hover:text-[#ececef]" aria-label={`Quitar ${tag}`}>×</button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder="Escribí y Enter"
          className="adm-input flex-1"
        />
        <button onClick={add} className="adm-btn-ghost" aria-label="Agregar">+</button>
      </div>
    </div>
  );
}

function LinksEditor({
  vipId,
  links,
  onChange,
}: {
  vipId: string | undefined;
  links: VipLink[];
  onChange: (links: VipLink[]) => void;
}) {
  const addLink = () => {
    const newLink: VipLink = {
      id: crypto.randomUUID(),
      platform: 'youtube',
      url: '',
      label: null,
      display_order: links.length,
    };
    onChange([...links, newLink]);
  };

  const updateLink = (id: string, patch: Partial<VipLink>) => {
    onChange(links.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const removeLink = (id: string) => {
    onChange(links.filter((l) => l.id !== id));
  };

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between mb-3">
        <label className="adm-label">Links sociales</label>
        <button
          onClick={addLink}
          className="adm-btn-ghost"
        >
          + Agregar link
        </button>
      </div>

      {links.length === 0 && (
        <p className="adm-empty">Sin links aún.</p>
      )}

      <div className="space-y-3">
        {links.map((link, idx) => (
          <div key={link.id} className="adm-card flex flex-col gap-2">
            <div className="flex gap-2 items-center">
              <select
                value={link.platform}
                onChange={(e) => updateLink(link.id, { platform: e.target.value as VipLinkPlatform })}
                className="adm-input w-auto"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <input
                type="number"
                value={link.display_order}
                onChange={(e) => updateLink(link.id, { display_order: Number(e.target.value) })}
                className="adm-input w-16"
                title="Orden"
              />
              <button
                onClick={() => removeLink(link.id)}
                className="adm-btn-danger ml-auto" aria-label="Quitar link"
              >
                ✕
              </button>
            </div>
            <input
              type="url"
              value={link.url}
              onChange={(e) => updateLink(link.id, { url: e.target.value })}
              placeholder="https://..."
              className="adm-input"
            />
            <input
              type="text"
              value={link.label ?? ''}
              onChange={(e) => updateLink(link.id, { label: e.target.value || null })}
              placeholder="Etiqueta visible (opcional)"
              className="adm-input"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function VipsManager({ initialVips }: { initialVips: Vip[] }) {
  const [vips, setVips] = useState<Vip[]>(initialVips);
  const [editing, setEditing] = useState<Partial<Vip> | null>(null);
  const [editLinks, setEditLinks] = useState<VipLink[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [togglingSlugs, setTogglingSlugs] = useState<Set<string>>(new Set());

  function openNew() {
    setEditing({ ...EMPTY_VIP, links: [] } as any);
    setEditLinks([]);
    setMsg('');
  }

  function openEdit(vip: Vip) {
    setEditing({ ...vip });
    setEditLinks([...(vip.links ?? [])]);
    setMsg('');
  }

  async function save() {
    if (!editing) return;
    setSaving(true);
    setMsg('');
    try {
      const headers = await authHeader();

      // 1. Guardar el VIP
      const vipPayload = { ...editing };
      delete (vipPayload as any).links;
      delete (vipPayload as any).vip_links;

      const res = await fetch('/api/admin/vips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(vipPayload),
      });
      const data = await res.json();
      if (!res.ok) { setMsg('Error: ' + (data.error || 'desconocido')); return; }

      const savedVip: Vip = { ...data, links: [] };

      // 2. Sincronizar vip_links
      const vipId = savedVip.id;
      const savedLinks: VipLink[] = [];

      for (const link of editLinks) {
        const linkRes = await fetch('/api/admin/vips/links', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ ...link, vip_id: vipId }),
        });
        if (linkRes.ok) {
          const linkData = await linkRes.json();
          savedLinks.push(linkData);
        }
      }

      // 3. Eliminar links que ya no están
      const prevLinks = vips.find((v) => v.slug === data.slug)?.links ?? [];
      const editLinkIds = new Set(editLinks.map((l) => l.id));
      for (const prev of prevLinks) {
        if (!editLinkIds.has(prev.id)) {
          await fetch('/api/admin/vips/links', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify({ id: prev.id }),
          });
        }
      }

      savedVip.links = savedLinks.sort((a, b) => a.display_order - b.display_order);

      setVips((prev) => {
        const idx = prev.findIndex((v) => v.slug === savedVip.slug);
        if (idx >= 0) { const next = [...prev]; next[idx] = savedVip; return next; }
        return [...prev, savedVip];
      });
      setEditing(null);
      setEditLinks([]);
      setMsg('✓ Guardado');
    } catch { setMsg('Error de red.'); }
    finally { setSaving(false); }
  }

  async function toggleActive(vip: Vip, next: boolean) {
    const slug = vip.slug;
    setRowErrors((prev) => { const n = { ...prev }; delete n[slug]; return n; });
    setTogglingSlugs((prev) => new Set(prev).add(slug));
    const setActive = (v: boolean) =>
      setVips((prev) => prev.map((x) => (x.slug === slug ? ({ ...x, is_active: v } as Vip) : x)));
    const result = await optimisticToggle(
      (vip as any).is_active !== false,
      next,
      async () => {
        const payload = { ...vip, is_active: next };
        delete (payload as any).links;
        delete (payload as any).vip_links;
        const headers = await authHeader();
        const res = await fetch('/api/admin/vips', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          throw new Error(data?.error || 'No se pudo guardar');
        }
      },
      setActive,
    );
    if (!result.ok) setRowErrors((prev) => ({ ...prev, [slug]: result.error }));
    setTogglingSlugs((prev) => { const n = new Set(prev); n.delete(slug); return n; });
  }

  const field = (key: keyof typeof EMPTY_VIP, label: string, type: string = 'text', placeholder = '') => (
    <div key={key}>
      <label className="adm-label mb-1 block">{label}</label>
      <input
        type={type}
        value={(editing as any)?.[key] ?? ''}
        onChange={(e) => setEditing((prev) => ({ ...prev, [key]: e.target.value || null }))}
        placeholder={placeholder}
        className="adm-input"
      />
    </div>
  );

  return (
    <div>
      {/* List */}
      {!editing && (
        <>
          <div className="flex justify-between items-center mb-6">
            <p className="adm-label">{vips.length === 1 ? '1 VIP' : `${vips.length} VIPs`}</p>
            <button onClick={openNew} className="adm-btn">
              + Añadir VIP
            </button>
          </div>
          {msg && <p className="adm-desc mb-4" role="status">{msg}</p>}
          <div className="adm-card py-0">
            {vips.map((vip) => (
              <div key={vip.slug} className="adm-row flex-wrap">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#1f1f23] bg-[#0a0a0b] text-sm font-semibold"
                  style={{ color: vip.color }}
                >
                  {vip.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="flex items-center gap-2 font-semibold">
                    {vip.name}
                    {vip.user_id && <span className="adm-label">· verificado</span>}
                  </p>
                  <p className="adm-mono">{vip.slug} · {vip.role} · {(vip.links ?? []).length} links</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="adm-label">
                    {(vip as any).is_active !== false ? 'Activo' : 'Inactivo'}
                  </span>
                  <Toggle
                    checked={(vip as any).is_active !== false}
                    onChange={(v) => void toggleActive(vip, v)}
                    label={`${vip.name} activo`}
                    disabled={togglingSlugs.has(vip.slug)}
                  />
                  <button onClick={() => openEdit(vip)} className="adm-btn-ghost">
                    Editar
                  </button>
                </div>
                {rowErrors[vip.slug] && <p className="adm-error w-full" role="alert">{rowErrors[vip.slug]}</p>}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Edit form */}
      {editing && (
        <div>
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-base">
              {(editing as Vip).id ? `Editar: ${(editing as Vip).name}` : 'Nuevo VIP'}
            </h3>
            <button onClick={() => { setEditing(null); setEditLinks([]); }} className="adm-btn-ghost">← Cancelar</button>
          </div>

          {/* Read-only: cuenta vinculada */}
          {(editing as Vip).user_id && (
            <div className="adm-card adm-desc mb-4">
              ✓ Cuenta vinculada (user_id: {(editing as Vip).user_id})
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            {field('name', 'Nombre', 'text', 'LAG')}
            {field('slug', 'Slug (URL)', 'text', 'lag')}
            {field('role', 'Rol', 'text', 'Líder del TeamLAG')}
            {field('origin', 'Origen', 'text', 'Neuquén, Argentina')}
            <div>
              <label className="adm-label mb-1 block">Color (hex)</label>
              <div className="flex gap-2 items-center">
                <input
                  type="color"
                  value={(editing as any).color ?? '#dc2626'}
                  onChange={(e) => setEditing((prev) => ({ ...prev, color: e.target.value }))}
                  className="h-9 w-10 cursor-pointer rounded-lg border-0 bg-transparent p-0"
                />
                <input
                  type="text"
                  value={(editing as any).color ?? ''}
                  onChange={(e) => setEditing((prev) => ({ ...prev, color: e.target.value }))}
                  className="adm-input flex-1 adm-mono"
                />
              </div>
            </div>
            {field('color_name', 'Nombre del color', 'text', 'rojo')}
            {field('avatar', 'Avatar URL', 'url', 'https://...')}
            {field('youtube_channel_id', 'YouTube Channel ID', 'text', 'UCxxxx')}
            {field('discord_id', 'Discord ID', 'text', '123456789012345678')}
            <div>
              <label className="adm-label mb-1 block">Orden de display</label>
              <input
                type="number"
                value={(editing as any).display_order ?? 99}
                onChange={(e) => setEditing((prev) => ({ ...prev, display_order: Number(e.target.value) }))}
                className="adm-input"
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="adm-label mb-1 block">Bio</label>
            <textarea
              rows={6}
              value={(editing as any).bio ?? ''}
              onChange={(e) => setEditing((prev) => ({ ...prev, bio: e.target.value || null }))}
              placeholder="Biografía completa..."
              className="adm-input resize-y"
            />
          </div>

          <div className="mb-4">
            <label className="adm-label mb-1 block">Música</label>
            <textarea
              rows={2}
              value={(editing as any).music ?? ''}
              onChange={(e) => setEditing((prev) => ({ ...prev, music: e.target.value || null }))}
              placeholder="Gustos musicales..."
              className="adm-input"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <TagInput
              label="Aliases"
              value={(editing as any).aliases ?? []}
              onChange={(v) => setEditing((prev) => ({ ...prev, aliases: v }))}
            />
            <TagInput
              label="Juegos favoritos"
              value={(editing as any).favorite_games ?? []}
              onChange={(v) => setEditing((prev) => ({ ...prev, favorite_games: v }))}
            />
          </div>

          <LinksEditor
            vipId={(editing as Vip).id}
            links={editLinks}
            onChange={setEditLinks}
          />

          {msg && (
            <p className={`my-4 ${msg.startsWith('Error') ? 'adm-error' : 'adm-desc'}`} role={msg.startsWith('Error') ? 'alert' : 'status'}>{msg}</p>
          )}

          <button
            onClick={save}
            disabled={saving}
            className="adm-btn mt-6 w-full"
          >
            {saving ? 'Guardando…' : 'Guardar VIP'}
          </button>
        </div>
      )}
    </div>
  );
}
