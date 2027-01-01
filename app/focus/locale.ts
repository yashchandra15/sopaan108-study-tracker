import type {Settings} from './core'
// Stable English keys also provide the fallback for older saved settings.
const words:Record<string,[string,string]>={
 'Focus Timer':['फोकस टाइमर','Temporitzador'],'Deep Work':['गहन अध्ययन','Treball profund'],Stopwatch:['स्टॉपवॉच','Cronòmetre'],
 'Focus Tasks':['अध्ययन कार्य','Tasques'],'Focus Rooms':['अध्ययन कक्ष','Ambients'],'Sound Studio':['ध्वनि स्टूडियो','Estudi de so'],
 Challenges:['चुनौतियाँ','Reptes'],'Focus Analytics':['विश्लेषण','Anàlisi'],'Session History':['सत्र इतिहास','Historial'],Settings:['सेटिंग्स','Configuració'],
 Focus:['अध्ययन','Concentració'],'Short break':['छोटा विराम','Pausa curta'],'Long break':['लंबा विराम','Pausa llarga'],
 Start:['शुरू करें','Inicia'],Pause:['रोकें','Pausa'],Resume:['जारी रखें','Continua'],Paused:['रुका हुआ','En pausa'],
 'Finish & save':['समाप्त करें और सहेजें','Acaba i desa'],'Today’s focus':['आज का अध्ययन','Avui'],'Study plan':['अध्ययन योजना','Pla d’estudi'],
 'Show controls':['कंट्रोल दिखाएँ','Mostra els controls'],'Hide controls':['कंट्रोल छिपाएँ','Amaga els controls'],
 'Change room':['कक्ष बदलें','Canvia d’ambient'],'Play ambience':['ध्वनि चलाएँ','Reprodueix so'],'Mute mix':['म्यूट करें','Silencia'],
 'Daily goal':['दैनिक लक्ष्य','Objectiu diari'],'Timer settings':['टाइमर सेटिंग्स','Configuració del temporitzador'],
 'Save durations':['समय सहेजें','Desa les durades'],'Subject':['विषय','Assignatura'],Topic:['अध्याय','Tema'],Task:['कार्य','Tasca'],
 'All subjects':['सभी विषय','Totes les assignatures'],'Any topic':['कोई भी अध्याय','Qualsevol tema'],'No task':['कोई कार्य नहीं','Cap tasca'],
 'Up next':['अगला कार्य','A continuació'],'Focus tasks':['अध्ययन कार्य','Tasques'],'New task':['नया कार्य','Tasca nova'],
 'Recent sessions':['हाल के सत्र','Sessions recents'],'Session history':['सत्र इतिहास','Historial de sessions'],
 'Manage focus tasks':['कार्य प्रबंधन','Gestiona les tasques'],Analytics:['विश्लेषण','Anàlisi'],'Appearance':['दिखावट','Aparença'],'Your data':['आपका डेटा','Les teves dades'],
 'One small step is enough to begin.':['शुरुआत के लिए एक छोटा कदम काफी है।','Per començar, només cal un petit pas.'],
 'Give this task your next few minutes.':['अगले कुछ मिनट इस काम को दें।','Dedica els propers minuts a aquesta tasca.'],
 'Take a breath. Begin again.':['साँस लें। फिर शुरू करें।','Respira. Torna a començar.']
}
export function translate(p:Settings){
 return (key:string)=>p.language&&p.language!=='en'?words[key]?.[p.language==='hi'?0:1]??key:key
}
