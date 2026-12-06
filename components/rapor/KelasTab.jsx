"use client";

import { useEffect, useRef, useState } from "react";
import { Card, Button } from "@/components/ui";
import { KELOMPOK, dataKosong, rapikanData, unduhCadangan, ambilKode, simpanKode } from "@/lib/rapor-client";
import { Ruas, kelasInput, Pesan, Judul } from "./bagian";
import AmbilServer from "./AmbilServer";
import KonfirmasiData from "./KonfirmasiData";

export default function KelasTab({ data, ubah, keTab, tema, setTema }) {
  const k = data.kelas;
  const [sekolah, setSekolah] = useState(null);
  const [galatSekolah, setGalatSekolah] = useState("");
  const [kode, setKode] = useState(ambilKode);
  const [info, setInfo] = useState("");
  const fileRef = useRef(null);

  useEffect(() => {
    fetch("/api/rapor/sekolah")
      .then(async (r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((j) => setSekolah(j.sekolah || []))
      .catch(() => setGalatSekolah("Daftar sekolah gagal dimuat. Periksa koneksi lalu buka ulang halaman."));
  }, []);

  const set = (field, value) => ubah((d) => ({ ...d, kelas: { ...d.kelas, [field]: value } }));

  function pilihSekolah(id) {
    const s = sekolah?.find((x) => x.id === id);
    ubah((d) => ({
      ...d,
      kelas: { ...d.kelas, sekolahId: id, sekolahNama: s?.nama || "", sekolahAlamat: s?.alamat || "" },
    }));
  }

  const guruSekolah = sekolah?.find((s) => s.id === k.sekolahId)?.guru || [];
  // Semua guru yayasan (untuk guru pindahan yang belum diperbarui sekolahnya oleh admin).
  const guruLain = (sekolah || [])
    .filter((s) => s.id !== k.sekolahId)
    .flatMap((s) => s.guru.map((g) => ({ ...g, sekolahNama: s.nama })));
  const guruDipilihLain = guruLain.find((g) => g.id === k.guruId);
  const formRef = useRef(null);

  async function pulihkan(file) {
    if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      if (!d || !d.kelas || !Array.isArray(d.murid)) throw new Error();
      if (!confirm("Data rapor di perangkat ini akan DIGANTI dengan isi file cadangan. Lanjutkan?")) return;
      ubah(() => rapikanData(d));
      setInfo("Cadangan berhasil dipulihkan.");
    } catch {
      setInfo("File cadangan tidak valid.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function mulaiBaru() {
    if (!confirm("Hapus SEMUA data rapor di perangkat ini (murid, catatan, narasi)? Unduh cadangan dulu bila perlu.")) return;
    ubah(() => dataKosong());
    setInfo("Data rapor dikosongkan.");
  }

  const lengkap = k.sekolahId && k.namaKelas && k.kelompok;

  return (
    <>
      {k.sekolahId && (data.murid.length > 0 || k.guru) && (
        <KonfirmasiData
          data={data}
          ubah={ubah}
          guruBedaSekolah={guruDipilihLain?.sekolahNama}
          onEditKelas={() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
          onEditMurid={() => keTab("murid")}
        />
      )}

      <div ref={formRef} className="scroll-mt-40">
      <Card>
        <Judul>Data Kelas</Judul>
        <div className="flex flex-col gap-4 p-4">
          {!data.murid.length && (
            <Pesan>
              Pernah mengisi rapor di HP/laptop lain? Pakai <b>Pindah Perangkat</b> di bawah untuk mengambil data kelas Anda,
              daripada mengisi ulang.
            </Pesan>
          )}
          <Ruas label="Sekolah">
            {sekolah ? (
              <select className={kelasInput} value={k.sekolahId} onChange={(e) => pilihSekolah(e.target.value)}>
                <option value="">— Pilih sekolah —</option>
                {sekolah.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-sm text-muted">{galatSekolah || "Memuat daftar sekolah…"}</p>
            )}
          </Ruas>

          <div className="grid grid-cols-2 gap-3">
            <Ruas label="Nama kelas" bantu="Contoh: Melati, Mawar, A1">
              <input className={kelasInput} value={k.namaKelas} onChange={(e) => set("namaKelas", e.target.value)} />
            </Ruas>
            <Ruas label="Kelompok usia">
              <select className={kelasInput} value={k.kelompok} onChange={(e) => set("kelompok", e.target.value)}>
                <option value="">— Pilih —</option>
                {KELOMPOK.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </Ruas>
          </div>

          <Ruas label="NPSN sekolah (opsional)">
            <input className={kelasInput} inputMode="numeric" value={k.npsn} onChange={(e) => set("npsn", e.target.value)} />
          </Ruas>

          <Ruas label="Guru kelas (akun untuk kirim ke server)" bantu="Nama dari data guru yayasan. PIN dibuat oleh kepala sekolah/admin.">
            <select
              className={kelasInput}
              value={k.guruId}
              onChange={(e) => {
                const g = [...guruSekolah, ...guruLain].find((x) => x.id === e.target.value);
                ubah((d) => ({ ...d, kelas: { ...d.kelas, guruId: e.target.value, guru: g?.nama || d.kelas.guru } }));
              }}
            >
              <option value="">— Pilih guru —</option>
              <optgroup label={`Guru ${k.sekolahNama || "sekolah ini"}`}>
                {guruSekolah.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nama}
                  </option>
                ))}
              </optgroup>
              {guruLain.length > 0 && (
                <optgroup label="Guru sekolah lain (pindahan)">
                  {guruLain.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nama} — {g.sekolahNama}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </Ruas>

          <Ruas label="Nama guru di rapor (bisa disesuaikan, mis. dengan gelar)">
            <input className={kelasInput} value={k.guru} onChange={(e) => set("guru", e.target.value)} />
            <datalist id="daftar-guru-rapor">
              {guruSekolah.map((g) => (
                <option key={g.id} value={g.nama} />
              ))}
            </datalist>
          </Ruas>

          <div className="grid grid-cols-2 gap-3">
            <Ruas label="NIP/NUPTK guru (opsional)">
              <input className={kelasInput} value={k.nipGuru} onChange={(e) => set("nipGuru", e.target.value)} />
            </Ruas>
            <Ruas label="Guru pendamping (opsional)">
              <input className={kelasInput} list="daftar-guru-rapor" value={k.pendamping} onChange={(e) => set("pendamping", e.target.value)} />
            </Ruas>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Ruas label="Kepala sekolah">
              <input className={kelasInput} value={k.kepsek} onChange={(e) => set("kepsek", e.target.value)} />
            </Ruas>
            <Ruas label="NIP/NUPTK kepsek (opsional)">
              <input className={kelasInput} value={k.nipKepsek} onChange={(e) => set("nipKepsek", e.target.value)} />
            </Ruas>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Ruas label="Tahun ajaran">
              <input className={kelasInput} value={k.ta} onChange={(e) => set("ta", e.target.value)} />
            </Ruas>
            <Ruas label="Semester">
              <select className={kelasInput} value={k.semester} onChange={(e) => set("semester", e.target.value)}>
                <option value="1">1 (Ganjil)</option>
                <option value="2">2 (Genap)</option>
              </select>
            </Ruas>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Ruas label="Tempat tanda tangan">
              <input className={kelasInput} value={k.tempat} onChange={(e) => set("tempat", e.target.value)} />
            </Ruas>
            <Ruas label="Tanggal rapor">
              <input
                type="date"
                className={kelasInput}
                value={k.tanggalRapor}
                onChange={(e) => set("tanggalRapor", e.target.value)}
              />
            </Ruas>
          </div>

          {lengkap && (
            <Button type="button" onClick={() => keTab("murid")}>
              Lanjut isi data murid →
            </Button>
          )}
        </div>
      </Card>

      </div>

      <Card>
        <Judul>🎨 Tema tampilan</Judul>
        <div className="grid grid-cols-4 gap-2 p-4">
          {[
            ["pelangi", "🌈 Pelangi", "linear-gradient(115deg,#ff6f91,#9b5de5,#00a8e8)"],
            ["laut", "🌊 Laut", "linear-gradient(115deg,#48cae4,#0096c7,#3a0ca3)"],
            ["bunga", "🌸 Bunga", "linear-gradient(115deg,#ffb703,#fb6f92,#c8326e)"],
            ["hutan", "🌳 Hutan", "linear-gradient(115deg,#f9c74f,#52b788,#1b7a4a)"],
          ].map(([id, label, warna]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTema?.(id)}
              className={`flex flex-col items-center gap-1 rounded-xl border-2 p-2 text-xs font-bold ${tema === id ? "border-primary" : "border-transparent"}`}
            >
              <span className="h-9 w-full rounded-lg" style={{ background: warna }} />
              {label}
            </button>
          ))}
        </div>
      </Card>

      <AmbilServer sekolah={sekolah} data={data} ubah={ubah} />

      <Card>
        <Judul>Kode Akses</Judul>
        <div className="flex flex-col gap-2 p-4">
          <p className="text-sm text-muted">
            Isi bila admin yayasan memberikan kode akses untuk fitur baca foto &amp; narasi otomatis.
          </p>
          <div className="flex gap-2">
            <input
              className={kelasInput}
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              placeholder="Kode akses"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                simpanKode(kode.trim());
                setInfo("Kode akses disimpan.");
              }}
            >
              Simpan
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <Judul>Cadangan Data</Judul>
        <div className="flex flex-col gap-3 p-4">
          <p className="text-sm text-muted">
            Data rapor hanya tersimpan di HP/laptop ini. Unduh cadangan supaya aman, dan pakai file cadangan untuk
            pindah perangkat.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" onClick={() => unduhCadangan(data)}>
              ⬇️ Unduh Cadangan
            </Button>
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
              ⬆️ Pulihkan
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => pulihkan(e.target.files?.[0])}
          />
          <Button type="button" variant="ghost" className="text-danger" onClick={mulaiBaru}>
            Mulai kelas baru (kosongkan data)
          </Button>
        </div>
      </Card>

      {info && <Pesan>{info}</Pesan>}
    </>
  );
}
