const series = [
  { label: "Günlük kullanıcı artışı", values: [42, 55, 38, 61, 48, 70, 52] },
  { label: "Tamamlanan bakım hizmeti", values: [120, 132, 118, 140, 151, 139, 160] },
  { label: "Veteriner bağlantıları", values: [30, 28, 34, 40, 36, 44, 41] },
  { label: "Aşı kayıtları", values: [210, 198, 230, 245, 260, 240, 275] },
];

const cities = [
  { city: "İstanbul", share: 38 },
  { city: "Ankara", share: 14 },
  { city: "İzmir", share: 12 },
  { city: "Bursa", share: 7 },
  { city: "Antalya", share: 6 },
];

export function ConsoleReportsCharts() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {series.map((s) => {
        const max = Math.max(...s.values, 1);
        return (
          <section
            key={s.label}
            className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 ring-1 ring-white/5"
          >
            <h2 className="font-meta text-sm font-semibold text-white">{s.label}</h2>
            <p className="mt-1 text-xs text-slate-500">Son 7 örnek periyot (demo)</p>
            <div className="mt-4 flex h-40 items-end gap-2">
              {s.values.map((v, i) => (
                <div key={i} className="flex flex-1 flex-col items-center gap-2">
                  <div
                    className="w-full rounded-t-md bg-indigo-500/70"
                    style={{ height: `${(v / max) * 100}%`, minHeight: "8%" }}
                    title={`${v}`}
                  />
                  <span className="font-mono text-[10px] text-slate-500">{i + 1}</span>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      <section className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 ring-1 ring-white/5 lg:col-span-2">
        <h2 className="font-meta text-sm font-semibold text-white">En aktif şehirler</h2>
        <ul className="mt-4 space-y-3">
          {cities.map((c) => (
            <li key={c.city} className="flex items-center gap-3">
              <span className="w-28 shrink-0 text-xs text-slate-300">{c.city}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full bg-cyan-500/70" style={{ width: `${c.share}%` }} />
              </div>
              <span className="w-10 shrink-0 text-right font-mono text-xs text-slate-400">{c.share}%</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 ring-1 ring-white/5 lg:col-span-2">
        <h2 className="font-meta text-sm font-semibold text-white">Güvenlik metrikleri (özet)</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          {[
            { k: "Başarısız giriş (24s)", v: "1.240" },
            { k: "Şüpheli mesaj", v: "86" },
            { k: "Raporlanan profil", v: "34" },
            { k: "Olağan dışı aşı girişi", v: "12" },
          ].map((x) => (
            <div key={x.k} className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
              <p className="text-[11px] text-slate-500">{x.k}</p>
              <p className="mt-1 font-mono text-lg text-white">{x.v}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
