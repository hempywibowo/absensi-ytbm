import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getCurrentAdmin } from "@/lib/admin-auth";

// Data guru (untuk mutasi/perpindahan guru antar sekolah). Hanya admin yayasan.
// Hanya mengubah tabel `teachers` (nama & sekolah). Riwayat absensi menyimpan nama/sekolah
// saat itu, jadi tidak ikut berubah; data murid & rapor tidak disentuh sama sekali.

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Hanya admin yayasan." }, { status: 403 });
  }
  const supabase = getSupabaseAdmin();
  const [t, s] = await Promise.all([
    supabase.from("teachers").select("id, name, school_id, free_location").order("name"),
    supabase.from("schools").select("id, name").order("name"),
  ]);
  if (t.error || s.error) return NextResponse.json({ error: (t.error || s.error).message }, { status: 500 });
  return NextResponse.json({
    guru: t.data.map((g) => ({ id: g.id, nama: g.name, sekolahId: g.school_id, bebasLokasi: g.free_location })),
    sekolah: s.data,
  });
}

export async function PATCH(req) {
  const admin = await getCurrentAdmin();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Hanya admin yayasan." }, { status: 403 });
  }
  const { id, nama, sekolahId } = await req.json();
  const supabase = getSupabaseAdmin();

  const { data: guru } = await supabase.from("teachers").select("id").eq("id", String(id || "")).maybeSingle();
  if (!guru) return NextResponse.json({ error: "Guru tidak ditemukan." }, { status: 404 });

  const ubah = {};
  if (nama !== undefined) {
    const n = String(nama).trim();
    if (n.length < 2 || n.length > 120) return NextResponse.json({ error: "Nama guru tidak valid." }, { status: 400 });
    ubah.name = n;
  }
  if (sekolahId !== undefined) {
    const { data: sk } = await supabase.from("schools").select("id").eq("id", String(sekolahId)).maybeSingle();
    if (!sk) return NextResponse.json({ error: "Sekolah tidak ditemukan." }, { status: 400 });
    ubah.school_id = sk.id;
  }
  if (!Object.keys(ubah).length) return NextResponse.json({ error: "Tidak ada yang diubah." }, { status: 400 });

  const { error } = await supabase.from("teachers").update(ubah).eq("id", guru.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
