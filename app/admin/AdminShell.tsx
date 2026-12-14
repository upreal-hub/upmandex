import {AdminFrame} from "./AdminNavigation";
export default function AdminShell({children,twitchLogin}:{children:React.ReactNode;twitchLogin:string}) {
 return <AdminFrame twitchLogin={twitchLogin}>{children}</AdminFrame>;
}
