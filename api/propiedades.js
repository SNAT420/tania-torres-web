// Lista de propiedades para la página pública, ligera y en caché.
// Las fotos que el panel guardó dentro de Firestore (base64) se cambian por una liga a /api/foto,
// así el celular baja unos KB de datos y las fotos se cargan una por una (y quedan en caché),
// en vez de bajar varios MB antes de mostrar cualquier casa.

const admin = require("firebase-admin");
const crypto = require("crypto");

function db() {
  if (!admin.apps.length) {
    const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
    admin.initializeApp({ credential: admin.credential.cert(sa) });
  }
  return admin.firestore();
}

const version = s => crypto.createHash("sha1").update(s).digest("hex").slice(0, 10);

module.exports = async (req, res) => {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return res.status(500).json({ error: "Falta FIREBASE_SERVICE_ACCOUNT" });
  try {
    const snap = await db().collection("properties").orderBy("date", "desc").get();
    const props = snap.docs.map(d => {
      const p = { id: d.id, ...d.data() };
      p.images = (p.images || []).map((src, i) =>
        typeof src === "string" && src.startsWith("data:")
          ? `/api/foto?id=${encodeURIComponent(d.id)}&i=${i}&v=${version(src)}`
          : src
      );
      return p;
    });
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=600");
    res.status(200).json(props);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "No se pudieron leer las propiedades" });
  }
};
