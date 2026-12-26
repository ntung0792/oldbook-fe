/** Shop settings. Change them here or in the environment, not in the pages. */
export const site = {
  name: "Tiệm Sách Cũ",
  tagline: "Sách cũ chọn lọc, kể bạn nghe cuốn nào hợp.",
  /** While true, every page says that books are samples and nothing is for sale. */
  demo: process.env.DEMO_MODE !== "false",
};
