// Zabezpieczenia logowania przez Discorda (server/routes/auth.js).

import crypto from "crypto";

const DEFAULT_RETURN_TO = "/public";

// Sluzy tylko do rozbioru sciezki. Domena .invalid nigdy nie istnieje.
const PARSE_BASE = "http://strona.invalid";

/**
 * Sciezka, na ktora wolno wrocic po logowaniu - zawsze na wlasnej stronie.
 *
 * Adres powrotu jest DOKLEJANY do adresu strony, wiec "@obca.pl" albo
 * ".obca.pl" zmienialo domene i prawdziwe logowanie konczylo sie na cudzej.
 */
export function safeReturnTo(value) {
  if (typeof value !== "string" || !value.startsWith("/")) {
    return DEFAULT_RETURN_TO;
  }

  try {
    const url = new URL(value, PARSE_BASE);

    if (url.origin !== PARSE_BASE) return DEFAULT_RETURN_TO;

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return DEFAULT_RETURN_TO;
  }
}

export function newOAuthState() {
  return crypto.randomBytes(32).toString("hex");
}

/** Czy powrot z Discorda nalezy do logowania zaczetego w tej przegladarce. */
export function isExpectedState(expected, received) {
  if (typeof expected !== "string" || typeof received !== "string") return false;

  const a = Buffer.from(expected);
  const b = Buffer.from(received);

  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Sekret podpisujacy ciasteczka sesji.
 *
 * Bez SESSION_SECRET losujemy go przy starcie, zamiast brac staly z kodu,
 * ktory zna kazdy, kto widzial repozytorium. Strona dziala dalej, a jedyna
 * strata to wylogowanie wszystkich przy kazdym restarcie.
 */
export function resolveSessionSecret(env = process.env, warn = console.error) {
  if (env.SESSION_SECRET) return env.SESSION_SECRET;

  warn(
    "[AUTH] Brak SESSION_SECRET - uzywam losowego. " +
      "Kazdy restart API wyloguje wszystkich. Ustaw go w server/.env.",
  );

  return crypto.randomBytes(32).toString("hex");
}
