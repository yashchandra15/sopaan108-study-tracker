import './globals.css'
import './habits.css'
import './theme.css'
import './brand.css'
import './study.css'
import './exam.css'
import './auth.css'
import './focus.css'
import './community.css'
import './companion.css'
import { Appearance } from './appearance'
export const metadata={title:"Sopaan108 | Study Tracker",description:"Sopaan108 · Every Step Counts. Plan your goals, study sessions, exam preparation, coding practice, placements and revision.",icons:{icon:'/sopaan108.svg'}}
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><body><Appearance>{children}</Appearance></body></html>}
