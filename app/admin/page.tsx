"use client";

import { useRouter } from "next/navigation";

export default function AdminPage() {
  const router = useRouter();

  async function logout() {
    await fetch("/api/admin/logout", {
      method: "POST",
      credentials: "include",
    });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-white text-black">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">Admin</h1>
            <p className="text-sm text-neutral-600 mt-1">
              Panel kontrol (hitam–putih, simpel).
            </p>
          </div>

          <button
            onClick={logout}
            className="border border-neutral-300 rounded-lg px-3 py-2 text-sm hover:bg-neutral-100 transition"
          >
            Logout
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mt-6">
<Card
  title="Offers"
  desc="Kelola preset opsi region/operator/price untuk user."
  href="/admin/offers"
/>
          <Card
            title="Members"
            desc="Kelola user: role, status, balance (credit)."
            href="/admin/members"
            primary
          />
          <Card
            title="Logs"
            desc="Audit log perubahan admin (role/status/balance)."
            href="/admin/logs"
          />
          <Card
            title="Orders"
            desc="(Next) Kelola order: list, cancel, sms."
            href="/admin/orders"
            disabled
          />
        </div>

        <div className="mt-6 border border-neutral-200 rounded-xl p-4">
          <div className="text-sm font-medium">Status</div>
          <div className="text-sm text-neutral-600 mt-1">
            Kamu sudah bisa atur user & credit di <b>Members</b>. Selanjutnya
            kita bikin <b>Orders admin</b> biar admin bisa full kontrol order +
            cancel + sms.
          </div>
        </div>
      </div>
    </div>
  );
}

function Card({
  title,
  desc,
  href,
  primary,
  disabled,
}: {
  title: string;
  desc: string;
  href: string;
  primary?: boolean;
  disabled?: boolean;
}) {
  const base =
    "border border-neutral-200 rounded-xl p-4 shadow-sm flex flex-col justify-between";
  const button = primary
    ? "rounded-lg bg-black text-white px-3 py-2 text-sm hover:bg-neutral-800 transition"
    : "rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100 transition";

  return (
    <div className={base}>
      <div>
        <div className="text-base font-semibold">{title}</div>
        <div className="text-sm text-neutral-600 mt-1">{desc}</div>
      </div>

      {disabled ? (
        <button
          disabled
          className="mt-3 rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-400 cursor-not-allowed"
        >
          Coming soon
        </button>
      ) : (
        <a
          className={`mt-3 inline-flex items-center justify-center ${button}`}
          href={href}
        >
          Open
        </a>
      )}
    </div>
  );
}
