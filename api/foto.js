// Sirve como imagen normal una foto que el panel guardó en Firestore (base64).
// /api/foto?id=<propiedad>&i=<número de foto>&v=<versión>
// La "v" cambia cuando cambia la foto, por eso se puede guardar en caché mucho tiempo.

const admin = require("firebase-admin");

function db() {
  if (!admin.apps.length) {
    const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
    admin.initializeApp({ credential: admin.credential.cert(sa) });
  }
  return admin.firestore();
}

module.exports = async (req, res) => {
  const id = String(req.query.id || "");
  const i = parseInt(req.query.i, 10);
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || !(i >= 0 && i < 50)) return res.status(400).send("Foto no válida");
  try {
    const snap = await db().collection("properties").doc(id).get();
    const src = snap.exists ? (snap.data().images || [])[i] : null;
    const m = typeof src === "string" && src.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
    if (!m) return res.status(404).send("Foto no encontrada");
    res.setHeader("Content-Type", m[1]);
    res.setHeader("Cache-Control", "public, max-age=604800, s-maxage=31536000, immutable");
    res.status(200).send(Buffer.from(m[2], "base64"));
  } catch (e) {
    console.error(e);
    res.status(500).send("Error al leer la foto");
  }
};
