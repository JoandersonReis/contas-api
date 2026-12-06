import { BadRequestException, Injectable } from "@nestjs/common";
import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";

@Injectable()
export class ReceiptService {
  async read(input: unknown): Promise<{ html: string }> {
    try {
      if (typeof input !== "string" || input.length > 4096) throw new Error();
      return { html: await this.fetchPage(new URL(input), 0) };
    } catch {
      throw new BadRequestException(
        "Não foi possível consultar a nota fiscal. Abra a nota e preencha os dados manualmente.",
      );
    }
  }

  private async fetchPage(url: URL, redirects: number): Promise<string> {
    if (
      redirects > 3 ||
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.port ||
      !/(^|\.)(sefaz|fazenda|nfce|nfe)[a-z0-9-]*\.[a-z0-9.-]*gov\.br$/i.test(
        url.hostname,
      )
    )
      throw new Error();
    const addresses = await lookup(url.hostname, { all: true, family: 4 });
    const address = addresses.find(({ address }) => {
      const p = address.split(".").map(Number);
      return (
        isIP(address) === 4 &&
        p[0] !== 0 &&
        p[0] !== 10 &&
        p[0] !== 127 &&
        p[0] < 224 &&
        !(p[0] === 169 && p[1] === 254) &&
        !(p[0] === 172 && p[1] >= 16 && p[1] <= 31) &&
        !(p[0] === 192 && p[1] === 168) &&
        !(p[0] === 100 && p[1] >= 64 && p[1] <= 127)
      );
    });
    if (!address) throw new Error();
    const result = await new Promise<{
      body?: Buffer;
      contentType?: string;
      location?: string;
    }>((resolve, reject) => {
      const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(
        url,
        {
          lookup: (_host, _options, callback) =>
            callback(null, address.address, 4),
          headers: {
            accept: "text/html",
            "user-agent": "Mozilla/5.0 (compatible; Contas/1.0)",
          },
          timeout: 12000,
        },
        (response) => {
          if (
            [301, 302, 303, 307, 308].includes(response.statusCode ?? 0) &&
            response.headers.location
          ) {
            response.resume();
            resolve({ location: response.headers.location });
            return;
          }
          const contentType = response.headers["content-type"] ?? "";
          if (
            response.statusCode !== 200 ||
            !/^text\/html\b/i.test(contentType)
          ) {
            response.resume();
            reject(new Error());
            return;
          }
          const chunks: Buffer[] = [];
          let size = 0;
          response.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > 2_000_000) {
              request.destroy();
              reject(new Error());
            } else chunks.push(chunk);
          });
          response.on("end", () =>
            resolve({ body: Buffer.concat(chunks), contentType }),
          );
          response.on("error", reject);
        },
      );
      request.on("timeout", () => request.destroy());
      request.on("error", reject);
      request.end();
    });
    if (result.location)
      return this.fetchPage(new URL(result.location, url), redirects + 1);
    const charset =
      result.contentType?.match(/charset\s*=\s*["']?([^;\s"']+)/i)?.[1] ??
      "utf-8";
    try {
      return new TextDecoder(charset).decode(result.body);
    } catch {
      return new TextDecoder().decode(result.body);
    }
  }
}
