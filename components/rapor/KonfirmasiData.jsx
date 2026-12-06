"use client";

import { Card, Button } from "@/components/ui";
import { kunciKonfirmasi, sudahDikonfirmasi } from "@/lib/rapor-client";
import { Judul } from "./bagian";

const waktu = (iso) =>
  iso ? new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

// Kartu "Cek data aktual": guru memastikan sekolah, kelas, guru, kepala sekolah, dan murid sudah sesuai
// kondisi di lapangan. Bila belum, tombol menuju form yang bisa diedit. Hanya menyimpan tanda konfirmasi,
// tidak mengubah data murid/rapor.
export default function KonfirmasiData({ data, ubah, onEditKelas, onEditMurid, guruBedaSekolah }) {
  const k = data.kelas;
  const ok = sudahDikonfirmasi(data);
  const baris = [
    ["Sekolah", k.sekolahNama || "—"],
    ["Kelas", k.namaKelas ? `${k.namaKelas} (${k.kelompok || "-"})` : "—"],
    ["Guru kelas (di rapor)", k.guru || "—"],
    ["Guru pendamping", k.pendamping || "—"],
    ["Kepala sekolah", k.kepsek || "—"],
    ["Semester / TA", `${k.semester} · ${k.ta}`],
    ["Jumlah murid", `${data.murid.length} anak`],
  ];
  return (
    <Card className={ok ? "border-primary" : "border-accent"}>
      <Judul>{ok ? "✅ Data sudah sesuai kondisi aktual" : "⚠️ Cek data aktual"}</Judul>
      <div className="flex flex-col gap-3 p-4 text-sm">
        <p className="text-muted">
          Apakah <b>nama guru, kelas, kepala sekolah, dan murid</b> di bawah ini sudah sesuai kondisi di lapangan? Data ini yang
          tercetak di rapor.
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-background p-3">
          {baris.map(([a, b]) => (
            <div key={a} className="contents">
              <dt className="text-muted">{a}</dt>
              <dd className="font-semibold">{b}</dd>
            </div>
          ))}
        </dl>
        {guruBedaSekolah && (
          <p className="rounded-xl bg-accent-soft p-3 text-xs text-accent">
            Guru yang dipilih tercatat di sekolah lain ({guruBedaSekolah}). Bila guru sudah pindah, minta admin yayasan memperbarui{" "}
            <b>Data Guru</b> supaya pengiriman & dashboard memakai sekolah yang benar.
          </p>
        )}
        {ok ? (
          <p className="text-xs text-primary">Dikonfirmasi {waktu(k.konfirmasi.waktu)}. Bila ada yang berubah, konfirmasi akan diminta lagi.</p>
        ) : (
          k.konfirmasi && <p className="text-xs text-accent">Ada perubahan sejak konfirmasi terakhir — mohon cek ulang.</p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" className="px-2" onClick={onEditKelas}>
            ✏️ Edit guru/kelas
          </Button>
          <Button type="button" variant="outline" className="px-2" onClick={onEditMurid}>
            ✏️ Edit murid
          </Button>
        </div>
        {!ok && (
          <Button
            type="button"
            onClick={() => ubah((d) => ({ ...d, kelas: { ...d.kelas, konfirmasi: { kunci: kunciKonfirmasi(d), waktu: new Date().toISOString() } } }))}
            disabled={!k.sekolahId || !k.namaKelas || !k.guru}
          >
            ✅ Ya, semua sudah sesuai
          </Button>
        )}
      </div>
    </Card>
  );
}
