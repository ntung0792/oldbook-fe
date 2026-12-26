import { connection } from "next/server";
import { api } from "@/lib/api";
import { site } from "@/lib/site";

export default async function Home() {
  await connection();
  await api("/actuator/health");
  return <h1>{site.tagline}</h1>;
}
