/** Galat yang pesannya aman dan berguna bagi pengguna. */
export class Galat extends Error {
  constructor(pesan: string, readonly kode = 400, readonly kolom?: string) {
    super(pesan);
  }
}
