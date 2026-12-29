const secure = process.env.NODE_ENV === "production";

/** One for each shop, so a phone can hold cards from several. */
export const cardCookie = (joinCode: string) => `${secure ? "__Host-" : ""}card-${joinCode}`;
export const cookieOptions = { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 400 * 86_400 } as const;
