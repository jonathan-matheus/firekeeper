// Gera os ícones do app a partir da chama da marca. Rode quando a marca mudar:
//   docker compose exec app npm run icones
// O sharp vem com o Next, que o usa para tratar imagens.

import { writeFile } from "node:fs/promises";

import sharp from "sharp";

// A mesma chama de src/components/marca.tsx e as cores de src/app/globals.css.
const CHAMA = "M12 2c4 4 6 7 6 11a6 6 0 0 1-12 0c0-4 2-7 6-11Z";
const [DESTAQUE, ESCURO] = ["#f07a2e", "#14110e"];

type Opcoes = {
  tamanho: number;
  /** Quanto da altura do ícone a chama ocupa. */
  chama: number;
  /** Sem os cantos, o próprio aparelho recorta o ícone. */
  cantos: boolean;
};

function desenhar({ tamanho, chama, cantos }: Opcoes) {
  // No desenho original, a chama vai de 2 a 19 e tem o meio em 12 por 10,5.
  const escala = (chama * 100) / 17;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <rect width="100" height="100" rx="${cantos ? 22 : 0}" fill="${ESCURO}"/>
    <path transform="translate(50 50) scale(${escala}) translate(-12 -10.5)" fill="${DESTAQUE}" d="${CHAMA}"/>
  </svg>`;
  // A densidade faz o SVG ser desenhado já no tamanho final, sem borrar.
  return sharp(Buffer.from(svg), { density: (72 * tamanho) / 100 })
    .resize(tamanho, tamanho)
    .png()
    .toBuffer();
}

/** Um .ico com um PNG por tamanho. */
async function montarIco(tamanhos: number[]) {
  const imagens = await Promise.all(
    // Na aba do navegador, a chama precisa ser maior para dar para ver.
    tamanhos.map((tamanho) => desenhar({ tamanho, chama: 0.72, cantos: true })),
  );
  const cabecalho = Buffer.alloc(6 + 16 * imagens.length);
  cabecalho.writeUInt16LE(1, 2);
  cabecalho.writeUInt16LE(imagens.length, 4);
  let posicao = cabecalho.length;
  imagens.forEach((imagem, i) => {
    const entrada = 6 + 16 * i;
    cabecalho.writeUInt8(tamanhos[i], entrada);
    cabecalho.writeUInt8(tamanhos[i], entrada + 1);
    cabecalho.writeUInt16LE(1, entrada + 4);
    cabecalho.writeUInt16LE(32, entrada + 6);
    cabecalho.writeUInt32LE(imagem.length, entrada + 8);
    cabecalho.writeUInt32LE(posicao, entrada + 12);
    posicao += imagem.length;
  });
  return Buffer.concat([cabecalho, ...imagens]);
}

const ARQUIVOS = {
  "src/app/favicon.ico": montarIco([16, 32, 48]),
  // O iPhone arredonda os cantos e não aceita transparência.
  "src/app/apple-icon.png": desenhar({ tamanho: 180, chama: 0.54, cantos: false }),
  "public/icones/icone-192.png": desenhar({ tamanho: 192, chama: 0.58, cantos: true }),
  "public/icones/icone-512.png": desenhar({ tamanho: 512, chama: 0.58, cantos: true }),
  // O Android recorta este no formato dele: só o círculo do meio, com 80% da
  // largura, aparece sempre.
  "public/icones/icone-recortavel-512.png": desenhar({ tamanho: 512, chama: 0.46, cantos: false }),
};

for (const [arquivo, imagem] of Object.entries(ARQUIVOS)) {
  await writeFile(arquivo, await imagem);
  console.log(arquivo);
}
