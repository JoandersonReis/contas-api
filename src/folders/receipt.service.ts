import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";

@Injectable()
export class ReceiptService {
  private readonly logger = new Logger(ReceiptService.name);

  private reportFailure(error: unknown, stage: string) {
    const code =
      error instanceof Error &&
      "code" in error &&
      typeof error.code === "string" &&
      /^[A-Z0-9_]{1,50}$/.test(error.code)
        ? error.code
        : "UNKNOWN";
    this.logger.warn(`Consulta SEFAZ: etapa=${stage} codigo=${code}`);
  }

  async read(input: unknown): Promise<{ html: string }> {
    try {
      if (typeof input !== "string" || input.length > 4096) throw new Error();
      const url = new URL(input);
      const cookies = new Map<string, string>();
      const first = await this.fetchPage(url, 0, cookies);
      this.logger.log(
        `Consulta SEFAZ: pagina recebida total=${/<[^>]+(?:id|class)=["'][^"']*\blinhaTotal\b/i.test(first.html)} titulo=${/<[^>]+(?:id|class)=["'][^"']*\b(?:u20|txtTopo)\b/i.test(first.html)} captcha=${/captcha|anti.?robo/i.test(first.html)}`,
      );
      if (
        url.hostname.toLowerCase() !== "nfe.sefaz.ba.gov.br" ||
        /<[^>]+(?:id|class)=["'][^"']*\blinhaTotal\b/i.test(first.html)
      )
        return { html: first.html };
      const form = this.tabsForm(first.html, first.url);
      if (!form) return { html: first.html };
      const tabs = await this.fetchPage(form.url, 0, cookies, form.body);
      const issuerForm = this.tabsForm(tabs.html, tabs.url, "btn_aba_emitente");
      if (!issuerForm) return { html: tabs.html };
      try {
        const issuer = await this.fetchPage(
          issuerForm.url,
          0,
          cookies,
          issuerForm.body,
        );
        return {
          html: tabs.html.replace(
            /<\/body\s*>/i,
            `${issuer.html.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1] ?? ""}</body>`,
          ),
        };
      } catch (error) {
        this.reportFailure(error, "emitente");
        return { html: tabs.html };
      }
    } catch (error) {
      this.reportFailure(error, "consulta");
      throw new BadRequestException(
        "Não foi possível consultar a nota fiscal. Abra a nota e preencha os dados manualmente.",
      );
    }
  }

  private tabsForm(
    html: string,
    base: URL,
    buttonName?: string,
  ): { url: URL; body: string } | undefined {
    const decode = (value: string) =>
      value.replace(
        /&(?:amp|quot|apos|lt|gt|#(?:x[0-9a-f]+|[0-9]+));/gi,
        (entity) => {
          const values: Record<string, string> = {
            "&amp;": "&",
            "&quot;": '"',
            "&apos;": "'",
            "&lt;": "<",
            "&gt;": ">",
          };
          if (values[entity.toLowerCase()]) return values[entity.toLowerCase()];
          const num = entity.slice(2, -1);
          const code =
            num[0].toLowerCase() === "x"
              ? parseInt(num.slice(1), 16)
              : parseInt(num, 10);
          return Number.isFinite(code) && code <= 0x10ffff
            ? String.fromCodePoint(code)
            : entity;
        },
      );
    const attrs = (tag: string) => {
      const result: Record<string, string> = {};
      for (const match of tag.matchAll(
        /([^\s=<>/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g,
      ))
        result[match[1].toLowerCase()] = decode(
          match[2] ?? match[3] ?? match[4] ?? "",
        );
      return result;
    };
    for (const match of html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form\s*>/gi)) {
      const formHtml = match[0];
      const inputs = [...formHtml.matchAll(/<input\b[^>]*>/gi)].map((item) =>
        attrs(item[0]),
      );
      const button = inputs.find((item) =>
        buttonName
          ? item.name === buttonName
          : /visualizar\s+em\s+abas/i.test(item.value ?? "") && !!item.name,
      );
      if (!button) continue;
      const formAttrs = attrs(formHtml.match(/^<form\b[^>]*>/i)![0]);
      const url = new URL(formAttrs.action || base.href, base);
      if (
        url.origin !== base.origin ||
        (formAttrs.method || "get").toLowerCase() !== "post"
      )
        return undefined;
      const body = new URLSearchParams();
      for (const input of inputs)
        if (input.name && (input.type || "").toLowerCase() === "hidden")
          body.append(input.name, input.value ?? "");
      body.append(button.name, button.value ?? "");
      return { url, body: body.toString() };
    }
    return undefined;
  }

  private async fetchPage(
    url: URL,
    redirects: number,
    cookies: Map<string, string>,
    body?: string,
  ): Promise<{ html: string; url: URL }> {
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
      throw Object.assign(new Error(), { code: "INVALID_URL_OR_REDIRECT" });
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
    if (!address)
      throw Object.assign(new Error(), { code: "NO_PUBLIC_ADDRESS" });
    const result = await new Promise<{
      body?: Buffer;
      contentType?: string;
      location?: string;
      cookies?: string[];
    }>((resolve, reject) => {
      const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(
        url,
        {
          family: 4,
          lookup: (_host, _options, callback) =>
            callback(null, address.address, 4),
          method: body === undefined ? "GET" : "POST",
          headers: {
            ...(body === undefined
              ? {}
              : {
                  "content-type": "application/x-www-form-urlencoded",
                  "content-length": Buffer.byteLength(body),
                }),
            ...(cookies.size
              ? {
                  cookie: [...cookies]
                    .map(([key, value]) => `${key}=${value}`)
                    .join("; "),
                }
              : {}),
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
            resolve({
              location: response.headers.location,
              cookies: response.headers["set-cookie"],
            });
            return;
          }
          const contentType = response.headers["content-type"] ?? "";
          if (
            response.statusCode !== 200 ||
            !/^text\/html\b/i.test(contentType)
          ) {
            response.resume();
            reject(
              Object.assign(new Error(), {
                code:
                  response.statusCode !== 200
                    ? `HTTP_${response.statusCode ?? 0}`
                    : "INVALID_CONTENT_TYPE",
              }),
            );
            return;
          }
          const chunks: Buffer[] = [];
          let size = 0;
          response.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > 2_000_000) {
              request.destroy();
              reject(
                Object.assign(new Error(), { code: "RESPONSE_TOO_LARGE" }),
              );
            } else chunks.push(chunk);
          });
          response.on("end", () =>
            resolve({
              body: Buffer.concat(chunks),
              contentType,
              cookies: response.headers["set-cookie"],
            }),
          );
          response.on("error", reject);
        },
      );
      request.on("timeout", () =>
        request.destroy(Object.assign(new Error(), { code: "TIMEOUT" })),
      );
      request.on("error", reject);
      request.end(body);
    });
    for (const cookie of result.cookies ?? []) {
      const pair = cookie.split(";", 1)[0];
      const index = pair.indexOf("=");
      if (index > 0) cookies.set(pair.slice(0, index), pair.slice(index + 1));
    }
    if (result.location) {
      const next = new URL(result.location, url);
      if (next.hostname !== url.hostname) cookies.clear();
      return this.fetchPage(next, redirects + 1, cookies);
    }
    const charset =
      result.contentType?.match(/charset\s*=\s*["']?([^;\s"']+)/i)?.[1] ??
      "utf-8";
    try {
      return { html: new TextDecoder(charset).decode(result.body), url };
    } catch {
      return { html: new TextDecoder().decode(result.body), url };
    }
  }
}
