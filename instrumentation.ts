export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { masalahServer } = await import("./lib/periksa-siap");
    const masalah = process.env.NODE_ENV === "production" ? masalahServer(process.env) : [];
    if (masalah.length) {
      console.error(`HARMONI tidak dijalankan. Perbaiki dulu:\n- ${masalah.join("\n- ")}`);
      process.exit(1);
    }
    const { mulaiPekerjaan } = await import("./lib/pekerjaan");
    (await import("./lib/henti")).kenaliServer();
    void mulaiPekerjaan();
  }
}
