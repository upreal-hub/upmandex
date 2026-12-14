import {redirect} from "next/navigation";
import {requireAdmin} from "@/lib/authorization";
import AdminShell from "@/app/admin/AdminShell";
import Catalogue from "./Catalogue";
export default async function GarticdleAdmin() {
 const authorization=await requireAdmin();
 if(!authorization.ok)redirect("/");
 return <AdminShell twitchLogin={authorization.user.twitchLogin}><header className="admin-heading"><h1>Garticdle</h1></header><Catalogue/></AdminShell>;
}
