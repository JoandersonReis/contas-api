import { BadRequestException, Injectable } from "@nestjs/common";
import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";

@Injectable()
export class ReceiptService {
  async read(input: unknown): Promise<{ html: string }> {
    let url: URL;
    try {
      if (typeof input !== "string" || input.length > 4096) throw new Error();
      url = new URL(input);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port || !/(^|\.)(sefaz|fazenda|nfce|nfe)[a-z0-9-]*\.[a-z0-9.-]*gov\.br$/i.test(url.hostname)) throw new Error();
    } catch {
      throw new BadRequestException("Link de nota fiscal inválido.");
    }
    try {
      const addresses = await lookup(url.hostname, { all: true, family: 4 });
      const address = addresses.find(({ address }) => {
        const p = address.split(".").map(Number);
        return isIP(address) === 4 && p[0] !== 0 && p[0] !== 10 && p[0] !== 127 && p[0] < 224 && !(p[0] === 169 && p[1] === 254) && !(p[0] === 172 && p[1] >= 16 && p[1] <= 31) && !(p[0] === 192 && p[1] === 168) && !(p[0] === 100 && p[1] >= 64 && p[1] <= 127);
      });
      if (!address) throw new Error();
      const html = await new Promise<string>((resolve, reject) => {
        const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(url, {
          lookup: (_host, _options, callback) => callback(null, address.address, 4),
          headers: { accept: "text/html" },
          timeout: 12000,
        }, (response) => {
          if (response.statusCode !== 200 || !/^text\/html\b/i.test(response.headers["content-type"] ?? "")) { response.resume(); reject(new Error()); return; }
          const chunks: Buffer[] = [];
          let size = 0;
          response.on("data", (chunk: Buffer) => { size += chunk.length; if (size > 2_000_000) { request.destroy(); reject(new Error()); } else chunks.push(chunk); });
          response.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
          response.on("error", reject);
        });
        request.on("timeout", () => request.destroy());
        request.on("error", reject);
        request.end();
      });
      return { html };
    } catch {
      throw new BadRequestException("Não foi possível consultar a nota fiscal. Abra a nota e preencha os dados manualmente.");
    }
  }
}
