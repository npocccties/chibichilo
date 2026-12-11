import type { FastifyInstance } from "fastify";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import helmet from "@fastify/helmet";
import cors from "@fastify/cors";
import session from "@fastify/session";
import type { SessionStore } from "@fastify/session";
import cookie from "@fastify/cookie";
import auth from "@fastify/auth";
import formbody from "@fastify/formbody";
import multipart from "@fastify/multipart";
import pkg from "$server/package.json";
import { buildValidatorCompiler } from "./validations";
import routes from "./routes";

export type Options = {
  basePath: string;
  allowOrigin: string[];
  sessionSecret: string;
  sessionStore: SessionStore;
};

async function app(fastify: FastifyInstance, options: Options) {
  const { basePath, allowOrigin, sessionSecret, sessionStore } = options;

  await fastify.register(swagger, {
    openapi: {
      info: {
        title: pkg.name,
        version: pkg.version,
      },
    },
  });
  await fastify.register(swaggerUi, {
    routePrefix: `${basePath}/swagger`,
  });

  await fastify.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", "data:"],
        // swagger の画面は外部ファイルのスクリプト・スタイルだけを使うので 'self' で足りる
        // （@fastify/swagger-ui は staticCSP が既定で無効なので、CSP はこの helmet の設定で決まる）
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
      },
    },
    frameguard: false,
  });

  await Promise.all([
    fastify.register(cors, {
      origin: allowOrigin,
      credentials: true,
      // デフォルトは GET,HEAD,POST のみのため PUT/DELETE 等を明示する
      methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
    fastify.register(cookie),
    fastify.register(session, {
      secret: sessionSecret,
      store: sessionStore,
      cookie: {
        // NOTE: secure: true では HTTP をサポートできないため。
        //       HTTPS のサポートのみであれば取り除いて。
        secure: "auto",
        // NOTE: SameSite=Lax では iframe に埋め込み時 Cookie が送信されないため。
        sameSite: "none",
      },
    }),
    fastify.register(auth),
    fastify.register(formbody),
    fastify.register(multipart),
  ]);

  const validatorCompiler = buildValidatorCompiler();
  fastify.setValidatorCompiler(validatorCompiler);
  await fastify.register(routes, { prefix: basePath });
}

export default app;
