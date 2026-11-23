import { redirect } from "next/navigation";

export default function Home() {
  redirect("/login"); // auth gate lands with M0; Home (S03) with M2
}
