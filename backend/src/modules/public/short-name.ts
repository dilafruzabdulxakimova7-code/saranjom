/** "Dilnoza Karimova" becomes "Dilnoza K.". A "(demo)" label is kept so sample people are never taken for real ones. */
export function shortName(fullName: string): string {
  const demo = /\(demo\)/i.test(fullName);
  const [first = '', second] = fullName.replace(/\(demo\)/i, '').trim().split(/\s+/);
  const name = second ? `${first} ${second[0]!.toUpperCase()}.` : first;
  return demo ? `${name} (demo)` : name;
}
