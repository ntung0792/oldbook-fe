import "server-only";

const env = process.env;

/** Shop settings. Change them in the environment (see README), not in the pages. */
export const site = {
  name: "Tiệm Sách Cũ",
  tagline: "Sách cũ chọn lọc, kể bạn nghe cuốn nào hợp.",
  /** While true, every page says that books are samples and nothing is for sale. */
  demo: env.DEMO_MODE !== "false",
  /** Who runs the site, shown on the About page when set. */
  owner: env.SITE_OWNER,
};

/** The contact channels that are set up. A message is filled in where the channel allows it. */
export function contacts(message?: string) {
  const text = message ? encodeURIComponent(message) : "";
  const digits = (value: string) => value.replace(/[^\d+]/g, "");
  return [
    env.CONTACT_PHONE && { name: `Gọi ${env.CONTACT_PHONE}`, href: `tel:${digits(env.CONTACT_PHONE)}` },
    env.CONTACT_ZALO && { name: "Nhắn Zalo", href: `https://zalo.me/${digits(env.CONTACT_ZALO)}` },
    env.CONTACT_MESSENGER && {
      name: "Nhắn Messenger",
      href: `https://m.me/${encodeURIComponent(env.CONTACT_MESSENGER)}${text && `?text=${text}`}`,
    },
    env.CONTACT_EMAIL && {
      name: "Gửi email",
      href: `mailto:${env.CONTACT_EMAIL}${text && `?subject=${text}`}`,
    },
  ].filter((channel) => !!channel);
}
