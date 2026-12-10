// src/salut.ts - primul program TypeScript (lucrarea 1)
interface Masurare {
  cod: string;
  valoare: number;
}

function descrie(m: Masurare): string {
  return `${m.cod} = ${m.valoare}`;
}

console.log(descrie({ cod: 'HR', valoare: 72 }));
// console.log(descrie({ cod: 'HR', valoare: '72' })); // eroare de tip, semnalata de editor
