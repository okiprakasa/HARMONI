/** Alamat panjang boleh terpotong sebelum tanda @, supaya muat di layar sempit. */
export function Surel({ a }: { a: string }) {
  const i = a.lastIndexOf("@");
  return <>{a.slice(0, i)}<wbr />{a.slice(i)}</>;
}
