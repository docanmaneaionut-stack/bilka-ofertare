import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import pg from "pg";
import { env } from "../../env.js";

const PgSession = connectPgSimple(session);

const pool = new pg.Pool({ connectionString: env.databaseUrl });

// S34 (BUG-40; FISA-SERVER cap. 10, pct. 28): tabelul sesiunilor e cel din schema pe care lucreaza restul aplicatiei.
// Legatura de mai sus nu tine seama de `?schema=…` din adresa bazei (o intelege doar Prisma): fara numele schemei,
// sesiunile unei instante de test care lucreaza in aceeasi baza, pe alta schema, ajungeau in tabelul schemei
// implicite - la birou, cel al instantei de lucru. Pentru `public` (instanta de lucru, serverul) depozitul se
// construieste exact ca pana acum, fara numele schemei.
export function schemaSesiunilor(databaseUrl: string): string {
  return new URL(databaseUrl).searchParams.get("schema")?.trim() || "public";
}

export function optiuniDepozitSesiuni(databaseUrl: string): { tableName: string; createTableIfMissing: boolean; schemaName?: string } {
  const schema = schemaSesiunilor(databaseUrl);
  return {
    tableName: "session",
    // tabelul e creat prin migrarea Prisma (model SesiuneExpres), nu ad-hoc
    createTableIfMissing: false,
    ...(schema === "public" ? {} : { schemaName: schema }),
  };
}

// S34 (FISA-SERVER P3): in productie cookie-ul de sesiune e si „Secure” - pleaca doar pe HTTPS. Serverul sta
// in spatele unui proxy HTTPS („trust proxy” = 1, in app.ts); o cerere venita pe HTTP simplu nu primeste cookie.
// In modul de lucru (fara NODE_ENV=production) cookie-ul ramane cel de pana acum, fara „Secure”.
export function creeazaSesiune(productie: boolean) {
  return session({
    store: new PgSession({ pool, ...optiuniDepozitSesiuni(env.databaseUrl) }),
    secret: env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 12, // 12 ore
      ...(productie ? { secure: true } : {}),
    },
  });
}

export const sessionMiddleware = creeazaSesiune(false);

// S34 (FISA-SERVER P7): la oprirea curata se inchid si legaturile la baza ale sesiunilor
export async function inchideSesiunile(): Promise<void> {
  await pool.end();
}

declare module "express-session" {
  interface SessionData {
    utilizatorId?: string;
  }
}
