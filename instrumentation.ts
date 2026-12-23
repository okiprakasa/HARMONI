export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { mulaiPekerjaan } = await import("./lib/pekerjaan");
    void mulaiPekerjaan();
  }
}
