"use client";

import { useEffect, useState } from "react";
import { Card, Button, Badge } from "@/components/ui";

// Data Guru: ganti sekolah (mutasi) atau perbaiki nama guru. Hanya admin yayasan.
function BarisGuru({ guru, sekolah, onSaved }) {
  const [nama, setNama] = useState(guru.nama);
  const [sekolahId, setSekolahId] = useState(guru.sekolahId);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");
  const berubah = nama.trim() !== guru.nama || sekolahId !== guru.sekolahId;
  const namaSekolah = (id) => sekolah.find((s) => s.id === id)?.name || id;

  async function simpan() {
    const teks = [
      nama.trim() !== guru.nama && `Nama: "${guru.nama}" → "${nama.trim()}"`,
      sekolahId !== guru.sekolahId && `Sekolah: ${namaSekolah(guru.sekolahId)} → ${namaSekolah(sekolahId)}`,
    ]
      .filter(Boolean)
      .join("\n");
    if (
      !confirm(
        `Simpan perubahan untuk ${guru.nama}?\n\n${teks}\n\nHanya data guru yang berubah. Data murid, rapor, dan riwayat absensi tidak berubah.`,
      )
    )
      return;
    setSibuk(true);
    setPesan("");
    const res = await fetch("/api/admin/guru", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: guru.id, nama: nama.trim(), sekolahId }),
    });
    const j = await res.json();
    setSibuk(false);
    if (!res.ok) {
      setPesan(j.error || "Gagal menyimpan.");
      return;
    }
    setPesan("Tersimpan ✓");
    onSaved();
  }

  return (
    <tr className="border-t border-border align-top">
      <td className="px-4 py-2">
        <input
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          className="w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm"
        />
        {guru.bebasLokasi && <span className="mt-1 inline-block"><Badge>bebas lokasi</Badge></span>}
      </td>
      <td className="px-2 py-2">
        <select
          value={sekolahId}
          onChange={(e) => setSekolahId(e.target.value)}
          className="w-full rounded-lg border border-border bg-surface px-2 py-1.5 text-sm"
        >
          {sekolah.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        {sekolahId !== guru.sekolahId && (
          <p className="mt-1 text-xs text-accent">Pindah dari {namaSekolah(guru.sekolahId)}</p>
        )}
      </td>
      <td className="px-2 py-2">
        <Button type="button" className="px-3 py-1.5" onClick={simpan} disabled={!berubah || sibuk}>
          {sibuk ? "Menyimpan…" : "Simpan"}
        </Button>
        {pesan && <p className={`mt-1 text-xs ${pesan.includes("✓") ? "text-primary" : "text-danger"}`}>{pesan}</p>}
      </td>
    </tr>
  );
}

export default function DataGuruPage() {
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState("");
  const [muat, setMuat] = useState(0);

  useEffect(() => {
    fetch("/api/admin/guru")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || `Gagal (${r.status})`);
        setData(j);
      })
      .catch((e) => setGalat(e.message));
  }, [muat]);

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-xl font-bold">Data Guru</h1>
      <Card className="p-4 text-sm">
        <p>
          Untuk <b>mutasi guru</b> (pindah sekolah) atau memperbaiki nama. Yang berubah <b>hanya data guru</b>: daftar guru per
          sekolah, absensi berikutnya memakai lokasi sekolah baru, dan pilihan guru di aplikasi Rapor. Riwayat absensi lama, data
          murid, dan rapor <b>tidak berubah</b>.
        </p>
        <p className="mt-2 text-muted">
          Setelah guru dipindah: kelas di sekolah barunya bisa diserahterimakan lewat <b>Rapor → detail kelas → Ganti guru kelas</b>,
          lalu guru mengecek tab Kelas di aplikasi Rapor (kartu &quot;Cek data aktual&quot;).
        </p>
      </Card>
      {galat && <Card className="p-4 text-sm text-danger">{galat}</Card>}
      {!data && !galat && <p className="text-sm text-muted">Memuat…</p>}
      {data && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="px-4 py-2">Nama guru</th>
                <th className="px-2 py-2">Sekolah</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {data.guru.map((g) => (
                <BarisGuru key={`${g.id}-${g.sekolahId}-${g.nama}`} guru={g} sekolah={data.sekolah} onSaved={() => setMuat((x) => x + 1)} />
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
