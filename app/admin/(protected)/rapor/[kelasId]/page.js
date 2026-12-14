"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Card, Badge } from "@/components/ui";
import { CP, DIMENSI, SEMUA_SUB, LINGKUP_BY_ID, subTerisi } from "@/lib/rapor-cp";
import TombolUnduhPdf, { namaFileRapor } from "@/components/rapor/TombolUnduhPdf";
import { KERTAS, kertasKelas } from "@/lib/rapor-client";

function tgl(isoTgl) {
  return isoTgl ? new Date(`${isoTgl}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }) : "";
}

// Detail kelas untuk kepala sekolah/admin: kelengkapan bukti CP per anak, jurnal terbaru, dan pratinjau narasi.
export default function DetailKelasRaporPage({ params }) {
  const { kelasId } = use(params);
  const [kelas, setKelas] = useState(null);
  const [galat, setGalat] = useState("");
  const [buka, setBuka] = useState(null);
  const [semPilih, setSemPilih] = useState(null);
  const [guruSekolah, setGuruSekolah] = useState([]);
  const [guruBaru, setGuruBaru] = useState("");
  const [infoGanti, setInfoGanti] = useState("");
  const [sibukGanti, setSibukGanti] = useState(false);
  const [anakPdf, setAnakPdf] = useState("");
  const [kertasPdf, setKertasPdf] = useState("");

  useEffect(() => {
    fetch(`/api/admin/rapor/kelas/${kelasId}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || `Gagal (${r.status})`);
        setKelas(j.kelas);
        setGuruSekolah(j.guruSekolah || []);
      })
      .catch((e) => setGalat(e.message));
  }, [kelasId]);

  async function gantiGuru() {
    const g = guruSekolah.find((x) => x.id === guruBaru);
    if (!g) return;
    const ok = window.confirm(
      `Serahkan kelas ${kelas.nama_kelas} dari ${kelas.guru || "guru lama"} ke ${g.nama}?\n\n` +
        `Yang berubah HANYA guru kelas (nama di rapor & akun pengirim). Data murid, catatan, nilai, dan rapor tetap.\n` +
        `Setelah ini, ${g.nama} membuka Rapor → tab Kelas → "Ambil data dari server" dengan PIN-nya sendiri.`,
    );
    if (!ok) return;
    setSibukGanti(true);
    setInfoGanti("");
    try {
      const r = await fetch(`/api/admin/rapor/kelas/${kelasId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guruId: g.id }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `Gagal (${r.status})`);
      setKelas((k) => ({ ...k, teacher_id: g.id, guru: j.guru, data: { ...k.data, kelas: { ...k.data?.kelas, guruId: g.id, guru: j.guru } } }));
      setGuruBaru("");
      setInfoGanti(`✓ Kelas sekarang atas nama ${j.guru}.`);
    } catch (e) {
      setInfoGanti(e.message);
    } finally {
      setSibukGanti(false);
    }
  }

  if (galat) return <Card className="p-4 text-sm text-danger">{galat}</Card>;
  if (!kelas) return <p className="text-sm text-muted">Memuat…</p>;

  const semester = semPilih || kelas.semester;
  const S = kelas.data?.sem?.[semester] || {};
  const murid = kelas.data?.murid || [];
  const jurnal = [...(S.jurnal || [])].sort((a, b) => (b.tanggal || "").localeCompare(a.tanggal || "")).slice(0, 30);
  const kertas = kertasPdf || kertasKelas(kelas.data?.kelas);
  const kelasData = { ...(kelas.data?.kelas || {}), semester, ta: kelas.data?.kelas?.ta || kelas.ta, kertas };
  const labelFile = `Sem${semester}-${String(kelasData.ta || "").replace("/", "-")}`;
  const siapPdf = murid.filter((m) => CP.some((e) => (S.rapor?.[m.id]?.[e.id] || "").trim()));
  const isiPdf = (ids) =>
    ids
      .map((id) => murid.find((m) => m.id === id))
      .filter(Boolean)
      .map((m) => ({
        anak: m,
        kelas: kelasData,
        rapor: S.rapor?.[m.id] || {},
        nilai: S.nilai?.[m.id] || {},
        koku: { ...(S.koku || {}), ...(S.kokuAnak?.[m.id] || {}) },
      }));
  const nama = (id) => {
    const m = murid.find((x) => x.id === id);
    return m ? m.panggilan || m.nama.split(" ")[0] : "?";
  };

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/rapor" className="text-sm font-semibold text-primary">
        ← Pantauan Rapor
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">
            Kelas {kelas.nama_kelas} · {kelas.kelompok}
          </h1>
          <p className="text-sm text-muted">
            {kelas.guru} · TA {kelas.ta} · terakhir dikirim{" "}
            {new Date(kelas.uploaded_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })}
          </p>
        </div>
        <div className="flex gap-1">
          {["1", "2"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSemPilih(s)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${semester === s ? "bg-primary text-primary-foreground" : "border border-border"}`}
            >
              Semester {s}
            </button>
          ))}
        </div>
      </div>

      <Card className="flex flex-col gap-3 p-4 text-sm">
        <p className="font-semibold">⬇️ Unduh rapor (PDF) · Semester {semester}</p>
        {siapPdf.length === 0 ? (
          <p className="text-xs text-muted">Belum ada rapor yang narasinya sudah disusun guru di semester ini.</p>
        ) : (
          <>
            <p className="text-xs text-muted">
              Sesuai data terakhir yang dikirim guru ({siapPdf.length}/{murid.length} anak sudah ada narasi rapornya).
            </p>
            <label className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold">Ukuran kertas:</span>
              <select
                value={kertas}
                onChange={(e) => setKertasPdf(e.target.value)}
                className="rounded-lg border border-border bg-background px-2 py-1.5 text-sm"
              >
                {Object.entries(KERTAS).map(([id, k]) => (
                  <option key={id} value={id}>
                    {k.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <select
                value={anakPdf}
                onChange={(e) => setAnakPdf(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2"
                aria-label="Pilih murid untuk diunduh rapornya"
              >
                <option value="">— Pilih murid —</option>
                {siapPdf.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nama}
                  </option>
                ))}
              </select>
              <TombolUnduhPdf
                key={anakPdf}
                label="⬇️ Unduh rapor murid ini"
                disabled={!anakPdf}
                ambilDaftar={() => isiPdf([anakPdf])}
                namaFile={namaFileRapor(`Rapor ${murid.find((m) => m.id === anakPdf)?.nama || ""} ${labelFile}`)}
              />
            </div>
            <TombolUnduhPdf
              variant="outline"
              label={`⬇️ Unduh semua rapor kelas ini (${siapPdf.length} anak, 1 file)`}
              ambilDaftar={() => isiPdf(siapPdf.map((m) => m.id))}
              namaFile={namaFileRapor(`Rapor ${kelasData.sekolahNama || ""} ${kelas.nama_kelas} ${labelFile}`)}
            />
          </>
        )}
      </Card>

      <Card className="flex flex-col gap-2 p-4 text-sm">
        <p className="font-semibold">Ganti guru kelas (serah terima / mutasi guru)</p>
        <p className="text-xs text-muted">
          Guru kelas saat ini: <b>{kelas.guru || "—"}</b>
          {kelas.data?.kelas?.guru && kelas.data.kelas.guru !== kelas.guru ? ` (tercetak di rapor: ${kelas.data.kelas.guru})` : ""}. Hanya
          guru yang tercatat di sekolah ini yang muncul — guru pindahan diperbarui dulu di menu Data Guru. Data murid & rapor tidak berubah.
        </p>
        <div className="flex flex-wrap gap-2">
          <select
            value={guruBaru}
            onChange={(e) => setGuruBaru(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2"
            aria-label="Guru pengganti"
          >
            <option value="">— Pilih guru pengganti —</option>
            {guruSekolah
              .filter((g) => g.id !== kelas.teacher_id)
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nama}
                </option>
              ))}
          </select>
          <button
            type="button"
            onClick={gantiGuru}
            disabled={!guruBaru || sibukGanti}
            className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50"
          >
            {sibukGanti ? "Menyimpan…" : "Serahkan kelas"}
          </button>
        </div>
        {infoGanti && <p className="text-xs font-semibold">{infoGanti}</p>}
      </Card>

      <Card className="overflow-x-auto">
        <p className="border-b border-border px-4 py-3 font-semibold">Murid & kelengkapan bukti CP</p>
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="px-4 py-2">Nama</th>
              {CP.map((e) => (
                <th key={e.id} className="px-2 py-2 text-center">
                  Elemen {e.no}
                </th>
              ))}
              <th className="px-2 py-2 text-center">Total</th>
              <th className="px-2 py-2 text-center">Catatan</th>
              <th className="px-2 py-2">Narasi</th>
            </tr>
          </thead>
          <tbody>
            {murid.map((m) => {
              const nilai = S.nilai?.[m.id];
              const total = SEMUA_SUB.filter((s) => subTerisi(s, nilai)).length;
              const r = S.rapor?.[m.id];
              const nCat = (S.jurnal || []).filter((j) => j.anakIds?.includes(m.id)).length;
              return (
                <tr key={m.id} className="border-t border-border align-top">
                  <td className="px-4 py-2 font-semibold">{m.nama}</td>
                  {CP.map((e) => (
                    <td key={e.id} className="px-2 py-2 text-center">
                      {e.sub.filter((s) => subTerisi(s, nilai)).length}/{e.sub.length}
                    </td>
                  ))}
                  <td className="px-2 py-2 text-center font-semibold">{total}/14</td>
                  <td className="px-2 py-2 text-center">{nCat}</td>
                  <td className="px-2 py-2">
                    {r?.agama ? (
                      <button type="button" onClick={() => setBuka(buka === m.id ? null : m.id)} className="text-xs font-semibold text-primary underline">
                        {buka === m.id ? "Tutup" : "Lihat"}
                      </button>
                    ) : (
                      <Badge tone="warning">belum</Badge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {buka && S.rapor?.[buka] && (
        <Card className="flex flex-col gap-3 p-4 text-sm">
          <p className="font-semibold">Pratinjau narasi: {murid.find((m) => m.id === buka)?.nama}</p>
          {[...CP.map((e) => [e.id, `${e.no}. ${e.nama}`]), ["kokurikuler", "Kokurikuler"], ["saran", "Refleksi guru"]].map(
            ([f, judul]) =>
              S.rapor[buka][f] ? (
                <div key={f}>
                  <p className="text-xs font-semibold text-muted">{judul}</p>
                  <p className="whitespace-pre-line leading-relaxed">{S.rapor[buka][f]}</p>
                </div>
              ) : null,
          )}
        </Card>
      )}

      <MingguanKelas S={S} murid={murid} />

      <Card>
        <p className="border-b border-border px-4 py-3 font-semibold">Catatan harian terbaru</p>
        {jurnal.length === 0 ? (
          <p className="p-4 text-sm text-muted">Belum ada catatan yang dikirim.</p>
        ) : (
          <ul className="divide-y divide-border">
            {jurnal.map((j) => (
              <li key={j.id} className="flex flex-col gap-1 px-4 py-3 text-sm">
                <p className="text-xs font-semibold text-muted">
                  {tgl(j.tanggal)} · {(j.anakIds || []).map(nama).join(", ") || "kelas"}
                </p>
                <p>{j.isi}</p>
                {j.media?.some((m) => m.driveId) && (
                  <div className="flex flex-wrap gap-2">
                    {j.media
                      .filter((m) => m.driveId)
                      .map((m) =>
                        m.jenis === "foto" ? (
                          <a key={m.id} href={`/api/admin/rapor/media?kelas=${kelasId}&file=${m.driveId}`} target="_blank" rel="noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element -- foto dari Drive lewat proxy admin */}
                            <img
                              src={`/api/admin/rapor/media?kelas=${kelasId}&file=${m.driveId}`}
                              alt="Foto kegiatan"
                              className="h-20 w-20 rounded-lg border border-border object-cover"
                              loading="lazy"
                            />
                          </a>
                        ) : (
                          <a
                            key={m.id}
                            href={`https://drive.google.com/file/d/${m.driveId}/view`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex h-20 w-20 items-center justify-center rounded-lg border border-border text-xs font-semibold text-primary"
                          >
                            ▶ Video
                          </a>
                        ),
                      )}
                  </div>
                )}
                {j.label?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {j.label.map((l, i) => {
                      const lk = LINGKUP_BY_ID[l.lingkup_id];
                      return lk ? (
                        <span key={i} title={lk.tp[l.level - 1]} className="rounded-md bg-primary-soft px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                          {lk.sub} {lk.nama} · TP{l.level}
                        </span>
                      ) : null;
                    })}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

// Rencana PPM per minggu, kesesuaian harian, dan laporan aktivitas mingguan.
function MingguanKelas({ S, murid }) {
  const minggu = Object.keys({ ...(S.minggu || {}), ...(S.laporan || {}) }).sort().reverse();
  const [pilih, setPilih] = useState(null);
  const senin = pilih || minggu[0];
  if (!senin) return null;
  const r = S.minggu?.[senin] || {};
  const lap = S.laporan?.[senin];
  const hari = Object.entries(S.evaluasi || {})
    .filter(([t]) => t >= senin && t <= tambah(senin, 6))
    .sort(([a], [b]) => a.localeCompare(b));
  return (
    <Card className="flex flex-col gap-3 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">PPM & laporan mingguan</p>
        <select value={senin} onChange={(e) => setPilih(e.target.value)} className="rounded-lg border border-border bg-surface px-2 py-1 text-sm">
          {minggu.map((m) => (
            <option key={m} value={m}>
              Minggu {tgl(m)} – {tgl(tambah(m, 4))}
            </option>
          ))}
        </select>
      </div>
      {r.tp?.length || r.kegiatan?.length ? (
        <div className="rounded-xl border border-border p-3">
          <p className="font-semibold">
            Rencana: {[r.tema, r.subTema].filter(Boolean).join(" · ") || "-"}
          </p>
          {r.dpl?.length > 0 && <p className="text-xs text-muted">DPL: {r.dpl.map((i) => DIMENSI[i]).join(", ")}</p>}
          <div className="mt-1 flex flex-wrap gap-1">
            {(r.tp || []).map((t, i) => {
              const lk = LINGKUP_BY_ID[t.lingkup_id];
              return lk ? (
                <span key={i} title={lk.tp[t.level - 1]} className="rounded-md bg-primary-soft px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                  {lk.sub} {lk.nama} · TP{t.level}
                </span>
              ) : null;
            })}
          </div>
          {r.kegiatan?.length > 0 && <p className="mt-1 text-xs text-muted">{r.kegiatan.length} kegiatan · {r.pemantik?.length || 0} pertanyaan pemantik</p>}
        </div>
      ) : (
        <p className="text-danger">Belum ada PPM untuk minggu ini.</p>
      )}
      {hari.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {hari.map(([t, e]) => (
            <span key={t} title={e.ringkasan} className={`rounded-lg px-2 py-1 text-xs font-semibold ${e.skor >= 75 ? "bg-primary-soft text-primary" : e.skor >= 50 ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger"}`}>
              {tgl(t)}: {e.skor}%
            </span>
          ))}
        </div>
      )}
      {lap ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
          <p className="font-semibold">
            Laporan Aktivitas Mingguan · kesesuaian {lap.kesesuaian}%
          </p>
          <p>{lap.ringkasan}</p>
          {lap.saran?.length > 0 && (
            <ul className="list-disc pl-5 text-xs">
              {lap.saran.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          )}
          <p className="rounded-lg bg-primary-soft p-2 text-xs">
            <b>Asesmen awal untuk minggu berikutnya:</b> {lap.asesmen_awal}
          </p>
          <p className="text-xs text-muted">{murid.length} murid di kelas.</p>
        </div>
      ) : (
        <p className="text-xs text-muted">Laporan mingguan belum disusun guru.</p>
      )}
    </Card>
  );
}

function tambah(isoTgl, n) {
  const d = new Date(`${isoTgl}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
