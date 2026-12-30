import {AuthShell} from '../../auth-ui'
import ResetForm from '../reset-form'
export const dynamic='force-dynamic'
export const metadata={robots:{index:false,follow:false},referrer:'no-referrer' as const}
export default function CodeRecovery(){return <AuthShell><ResetForm codeMode/></AuthShell>}
