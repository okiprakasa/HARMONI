import { subscribe } from "node:diagnostics_channel";
import type { Server } from "node:http";

let server: Server | undefined;
/** Next tidak memberikan servernya, jadi diambil dari permintaan pertama yang masuk. */
export const kenaliServer = () => subscribe("http.server.request.start", (m) => { server = (m as { server: Server }).server; });
/** Berhenti menerima permintaan baru, lalu menunggu yang sedang berjalan, misalnya unggahan. */
export const tutupServer = (maks: number) => new Promise<void>((selesai) => {
  if (!server) return selesai();
  server.close(() => selesai());
  setTimeout(selesai, maks).unref();
});
