"use client";

import { useEffect, useMemo, useState } from "react";

type User = {
  id: string;
  email: string;
  role: "USER" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
  wallet?: { userId: string; balance: number; reserved: number } | null;
};

export default function AdminMembersPage() {
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selected = useMemo(
    () => users.find((u) => u.id === selectedId) ?? null,
    [users, selectedId]
  );

  async function load(nextQ = q) {
    setLoading(true);
    setErr(null);

    const r = await fetch(`/api/admin/users?q=${encodeURIComponent(nextQ)}`, {
      credentials: "include",
    });
    const data = await r.json().catch(() => ({}));

    setLoading(false);
    if (!r.ok || !data.ok) {
      setErr(data?.error ?? "Gagal load users");
      return;
    }

    setUsers(data.users);
    // keep selection if still exists
    if (selectedId && !data.users.some((u: User) => u.id === selectedId)) {
      setSelectedId(null);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function patchUser(id: string, body: any) {
    setSaving(true);
    setErr(null);

    const r = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "include",
    });

    const data = await r.json().catch(() => ({}));
    setSaving(false);

    if (!r.ok || !data.ok) {
      setErr(data?.error ?? "Gagal update user");
      return;
    }

    // reload list so UI always consistent
    await load();
    setSelectedId(id);
  }

  async function adjustBalance(id: string, delta: number, reason: string) {
    setSaving(true);
    setErr(null);

    const r = await fetch(`/api/admin/users/${id}/adjust-balance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ delta, reason }),
      credentials: "include",
    });

    const data = await r.json().catch(() => ({}));
    setSaving(false);

    if (!r.ok || !data.ok) {
      setErr(data?.error ?? "Gagal adjust balance");
      return;
    }

    await load();
    setSelectedId(id);
  }

  const count = users.length;

  return (
    <div className="min-h-screen bg-white text-black">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">Members</h1>
            <p className="text-sm text-neutral-600 mt-1">
              Kelola user: role, status, wallet balance. ({count})
            </p>
          </div>

          <div className="flex gap-2">
            <input
              className="w-64 rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black"
              placeholder="Search email…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button
              onClick={() => load(q)}
              className="rounded-lg bg-black text-white px-3 py-2 text-sm hover:bg-neutral-800 transition"
            >
              Search
            </button>

            <a
              href="/admin"
              className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100 transition"
            >
              Home
            </a>

            <a
              href="/admin/logs"
              className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100 transition"
            >
              Logs
            </a>
          </div>
        </div>

        {err && (
          <div className="mt-4 border border-neutral-300 rounded-lg p-3 text-sm">
            {err}
          </div>
        )}

        <div className="mt-6 grid lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 border border-neutral-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-200 text-sm font-medium">
              User List
            </div>

            {loading ? (
              <div className="p-4 text-sm text-neutral-600">Loading…</div>
            ) : (
              <div className="divide-y">
                {users.map((u) => {
                  const active = u.id === selectedId;
                  return (
                    <button
                      key={u.id}
                      onClick={() => setSelectedId(u.id)}
                      className={[
                        "w-full text-left px-4 py-3 transition",
                        active ? "bg-neutral-50" : "hover:bg-neutral-50",
                      ].join(" ")}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="font-medium">{u.email}</div>
                          <div className="text-xs text-neutral-600">
                            {u.role} • {u.status}
                          </div>
                        </div>
                        <div className="text-sm">
                          Balance:{" "}
                          <span className="font-semibold">
                            {u.wallet?.balance ?? 0}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}

                {users.length === 0 && (
                  <div className="p-4 text-sm text-neutral-600">No users.</div>
                )}
              </div>
            )}
          </div>

          <div className="border border-neutral-200 rounded-xl p-4">
            <div className="text-sm font-medium">Edit User</div>
            <div className="text-xs text-neutral-600 mt-1">
              Pilih user dari list untuk edit.
            </div>

            {!selected ? (
              <div className="mt-4 text-sm text-neutral-600">No selection.</div>
            ) : (
              <Editor
                key={selected.id}
                user={selected}
                saving={saving}
                onPatch={(body) => patchUser(selected.id, body)}
                onAdjust={(delta, reason) =>
                  adjustBalance(selected.id, delta, reason)
                }
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Editor({
  user,
  saving,
  onPatch,
  onAdjust,
}: {
  user: User;
  saving: boolean;
  onPatch: (body: any) => void;
  onAdjust: (delta: number, reason: string) => void;
}) {
  const [role, setRole] = useState<User["role"]>(user.role);
  const [status, setStatus] = useState<User["status"]>(user.status);
  const [delta, setDelta] = useState("1");
  const [reason, setReason] = useState("ADMIN_ADJUST");

  return (
    <div className="mt-4 space-y-4">
      <div>
        <div className="font-medium">{user.email}</div>
        <div className="text-xs text-neutral-600 break-all">{user.id}</div>
      </div>

      <div className="border border-neutral-200 rounded-lg p-3">
        <div className="text-xs text-neutral-600">Wallet</div>
        <div className="text-sm mt-1">
          Balance:{" "}
          <span className="font-semibold">{user.wallet?.balance ?? 0}</span>{" "}
          • Reserved:{" "}
          <span className="font-semibold">{user.wallet?.reserved ?? 0}</span>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium mb-1">Role</label>
        <select
          className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black"
          value={role}
          onChange={(e) => setRole(e.target.value as any)}
        >
          <option value="USER">USER</option>
          <option value="ADMIN">ADMIN</option>
        </select>
        <button
          disabled={saving}
          onClick={() => onPatch({ role })}
          className="mt-2 w-full rounded-lg border border-black px-3 py-2 text-sm hover:bg-black hover:text-white transition disabled:opacity-60"
        >
          Save Role
        </button>
      </div>

      <div>
        <label className="block text-xs font-medium mb-1">Status</label>
        <select
          className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black"
          value={status}
          onChange={(e) => setStatus(e.target.value as any)}
        >
          <option value="ACTIVE">ACTIVE</option>
          <option value="SUSPENDED">SUSPENDED</option>
        </select>
        <button
          disabled={saving}
          onClick={() => onPatch({ status })}
          className="mt-2 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100 transition disabled:opacity-60"
        >
          Save Status
        </button>
      </div>

      <div>
        <div className="text-xs font-medium mb-1">Adjust Balance (+/-)</div>
        <div className="grid grid-cols-2 gap-2">
          <input
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black"
            value={delta}
            onChange={(e) => setDelta(e.target.value)}
            placeholder="e.g. 5 atau -2"
          />
          <input
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="reason"
          />
        </div>
        <button
          disabled={saving}
          onClick={() => onAdjust(Number(delta), reason)}
          className="mt-2 w-full rounded-lg bg-black text-white px-3 py-2 text-sm hover:bg-neutral-800 transition disabled:opacity-60"
        >
          Apply
        </button>
        <div className="text-xs text-neutral-500 mt-1">
          Otomatis masuk Ledger + AdminLog.
        </div>
      </div>
    </div>
  );
}
