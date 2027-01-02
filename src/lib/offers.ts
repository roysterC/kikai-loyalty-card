/** The ways an offer can reach someone. Each needs its own yes. */
export type Channel = "email" | "google";

/** What someone agrees to. Stored with their answer, word for word, so a change here only affects new answers. */
export const offersWording = (business: string) => `Email me offers from ${business}. I can stop at any time.`;
export const googleWording = (business: string) => `Alert me to offers from ${business} in Google Wallet too. I can stop at any time.`;

/** Whether a customer has said yes and not changed their mind, for a query. Both are SQL, so never pass what someone typed. */
export const agreed = (customerId: string, channel: string) => `exists (select from consents where customer_id = ${customerId} and channel = ${channel} and withdrawn_at is null)`;
