import { distanceInMeters, CLOCK_IN_RADIUS_METERS } from "@/lib/geo";

// Cek apakah guru boleh absen di posisi (lat, lng) sekarang.
// Guru boleh absen di SEKOLAH MANA PUN dalam yayasan (mis. jadi guru pengganti),
// jadi yang dicek: ada nggak satu sekolah berkoordinat yang jaraknya <= radius.
// Guru free_location lolos tanpa cek jarak.
//
// Return:
//   { ok: true, distance, locationSchool }          -> lolos (free_location: distance & locationSchool null)
//   { ok: false, status, error, distance? }         -> ditolak, siap dikirim sebagai NextResponse
export async function resolveWorkLocation(supabase, teacher, lat, lng) {
  if (teacher.free_location) {
    return { ok: true, distance: null, locationSchool: null };
  }

  const { data: schools, error } = await supabase.from("schools").select("id, name, lat, lng");
  if (error) {
    return { ok: false, status: 500, error: error.message };
  }

  const located = (schools ?? []).filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
  if (located.length === 0) {
    return {
      ok: false,
      status: 409,
      error: "Lokasi sekolah belum diatur admin. Hubungi admin yayasan dulu.",
    };
  }

  let nearest = null;
  let nearestDistance = Infinity;
  for (const s of located) {
    const d = distanceInMeters(lat, lng, s.lat, s.lng);
    if (d < nearestDistance) {
      nearest = s;
      nearestDistance = d;
    }
  }

  const distance = Math.round(nearestDistance);
  if (nearestDistance > CLOCK_IN_RADIUS_METERS) {
    return {
      ok: false,
      status: 422,
      error: `Anda berada ${distance}m dari ${nearest.name} (sekolah terdekat), di luar radius ${CLOCK_IN_RADIUS_METERS}m yang diizinkan.`,
      distance,
    };
  }

  return { ok: true, distance, locationSchool: { id: nearest.id, name: nearest.name } };
}
