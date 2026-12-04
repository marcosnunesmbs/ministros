import { logoPng } from "@/lib/og";

// /favicon.ico para navegadores e crawlers antigos: ICO com PNGs de 16, 32 e 48 px embutidos.
export const dynamic = "force-static";

export async function GET() {
  const sizes = [16, 32, 48];
  const pngs = await Promise.all(sizes.map(async (s) => Buffer.from(await logoPng(s).arrayBuffer())));

  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reservado
  header.writeUInt16LE(1, 2); // tipo: ícone
  header.writeUInt16LE(sizes.length, 4);

  let offset = 6 + 16 * sizes.length;
  const entries = sizes.map((s, i) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(s, 0); // largura
    e.writeUInt8(s, 1); // altura
    e.writeUInt8(0, 2); // paleta
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4); // planos
    e.writeUInt16LE(32, 6); // bits por pixel
    e.writeUInt32LE(pngs[i].length, 8);
    e.writeUInt32LE(offset, 12);
    offset += pngs[i].length;
    return e;
  });

  return new Response(new Uint8Array(Buffer.concat([header, ...entries, ...pngs])), {
    headers: { "Content-Type": "image/x-icon", "Cache-Control": "public, max-age=86400" },
  });
}
