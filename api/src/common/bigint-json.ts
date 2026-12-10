// JSON nu stie sa serializeze BigInt (coloanele bigint din PostgreSQL, de exemplu
// masuratori.id). Adaugam tipului BigInt o metoda toJSON, care il transforma in numar.
// Fisierul se importa o singura data, la pornire (main.ts si testele).
(BigInt.prototype as unknown as { toJSON: () => number }).toJSON = function (
  this: bigint,
) {
  return Number(this);
};
