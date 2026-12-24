// Di Windows, npm dan npx berupa berkas .cmd yang hanya bisa dijalankan lewat shell. Di Mac dan Linux tidak ada yang berubah.
const kutip = (a) => (/^[\w./:=@\\-]+$/.test(a) ? a : `"${a.replaceAll('"', '""')}"`);
/** Isian untuk spawn atau execFileSync: `spawn(...perintah("npx", ["playwright", "test"], { env }))`. */
export function perintah(nama, arg, opsi = {}, sistem = process.platform) {
  if (sistem !== "win32" || !/^(npm|npx)$/.test(nama)) return [nama, arg, opsi];
  return [[nama, ...arg.map(kutip)].join(" "), [], { ...opsi, shell: true }];
}
